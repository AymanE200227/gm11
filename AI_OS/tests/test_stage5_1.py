from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from test_execution import approve_fixture, setup_task
from test_stage5 import proof
from uaaeos.authority import issue_execution_approval, revoke_execution_approval
from uaaeos.context import save_task
from uaaeos.coordination import discover_skills, save_skill
from uaaeos.core import Problem
from uaaeos.execution import reserve, run_local, validate_execution_approval
from uaaeos.memory import Store
from uaaeos.platform_windows import WindowsJob
from uaaeos.verification import progress, record_evidence, review_evidence, set_state

RUNTIME = Path(__file__).resolve().parents[1] / "runtime"

class AuthorityTests(unittest.TestCase):
    def test_cli_host_reservation_and_dispatch_check_require_current_approval(self):
        with TemporaryDirectory() as directory, Store(Path(directory) / "state", initialize=True) as store:
            project, task = setup_task(store, Path(directory) / "project")
            spec = dict(adapter="host", target="cli fixture", authorization_ref="cli-host")
            scope = ["--project-id", project, "--state-dir", str(store.root)]

            def call(group, operation, args, payload=None):
                import json
                return subprocess.run([sys.executable, "-B", "-m", "uaaeos", group, operation, *scope, *args],
                                      cwd=RUNTIME, capture_output=True, text=True, timeout=15,
                                      input=json.dumps(payload) if payload is not None else None)

            task_input = ["--task-id", task, "--input", "-"]
            self.assertEqual(call("job", "reserve", task_input, spec).returncode, 3)
            issued = call("authority", "issue", task_input, dict(spec=spec, ttl_seconds=120, reason="Isolated fixture"))
            self.assertEqual(issued.returncode, 0, issued.stdout)
            self.assertEqual(call("authority", "check", task_input, spec).returncode, 0)
            self.assertEqual(call("job", "reserve", task_input, spec).returncode, 0)
            self.assertEqual(call("authority", "revoke", ["--ref", spec["authorization_ref"]]).returncode, 0)
            self.assertEqual(call("authority", "check", task_input, spec).returncode, 3)
            self.assertEqual(call("job", "reserve", task_input, spec).returncode, 3)

    def test_operator_approval_is_exact_and_revocable_for_both_entry_points(self):
        with TemporaryDirectory() as directory, Store(Path(directory) / "state", initialize=True) as store:
            root = Path(directory) / "project"
            project, task = setup_task(store, root)
            script = root / "write.py"
            script.write_text("from pathlib import Path\nPath('marker').touch()")
            spec = dict(adapter="local", target="fixture", trusted_local=True, authorization_ref="unissued",
                        argv=[sys.executable, "write.py"], inputs=["write.py"])
            with self.assertRaisesRegex(Problem, "not been issued"):
                run_local(store, project, task, spec)
            with self.assertRaises(Problem):
                run_local(store, project, task, dict(spec, authorization_ref="../../invalid"))
            approve_fixture(store, project, task, spec)
            for changed in (dict(spec, argv=[sys.executable, "-c", "print(0)"]),
                            dict(spec, timeout_seconds=12), dict(spec, account="different")):
                with self.assertRaisesRegex(Problem, "approved scope"):
                    run_local(store, project, task, changed)
            original = script.read_bytes()
            script.write_bytes(original + b"\n# modified")
            with self.assertRaisesRegex(Problem, "approved scope"):
                run_local(store, project, task, spec)
            script.write_bytes(original)
            revoke_execution_approval(store, project, spec["authorization_ref"])
            with self.assertRaisesRegex(Problem, "revoked"):
                run_local(store, project, task, spec)
            host = dict(adapter="host", target="disposable provider", account="fixture", authorization_ref="host")
            with self.assertRaisesRegex(Problem, "not been issued"):
                reserve(store, project, task, host)
            approve_fixture(store, project, task, host)
            self.assertTrue(reserve(store, project, task, host)[1])
            revoke_execution_approval(store, project, host["authorization_ref"])
            with self.assertRaisesRegex(Problem, "revoked"):
                validate_execution_approval(store, project, task, host)
            with self.assertRaisesRegex(Problem, "revoked"):
                reserve(store, project, task, host)
            expired = dict(spec, authorization_ref="expired")
            approve_fixture(store, project, task, expired)
            store.db.execute("UPDATE execution_approvals SET expires_at=? WHERE ref='expired'",
                             ("2000-01-01T00:00:00+00:00",))
            with self.assertRaisesRegex(Problem, "expired"):
                run_local(store, project, task, expired)
            self.assertFalse((root / "marker").exists())
            self.assertEqual(store.db.execute("SELECT count(*) FROM jobs").fetchone()[0], 1)
            approved = dict(spec, authorization_ref="approved")
            approve_fixture(store, project, task, approved)
            self.assertEqual(run_local(store, project, task, approved)[0]["exit_code"], 0)
            self.assertTrue((root / "marker").exists())

    def test_revocation_after_worker_assignment_blocks_launch(self):
        with TemporaryDirectory() as directory, Store(Path(directory) / "state", initialize=True) as store:
            root = Path(directory) / "project"
            project, task = setup_task(store, root)
            spec = dict(adapter="local", target="fixture", trusted_local=True, authorization_ref="revoked-at-launch",
                        argv=[sys.executable, "-c", "from pathlib import Path; Path('marker').touch()"])
            approve_fixture(store, project, task, spec)
            real_assign = WindowsJob.assign

            def assign_then_revoke(container, worker):
                identity = real_assign(container, worker)
                with Store(store.root) as operator:
                    revoke_execution_approval(operator, project, spec["authorization_ref"])
                return identity

            with patch.object(WindowsJob, "assign", assign_then_revoke):
                job, _ = run_local(store, project, task, spec)
            self.assertEqual(job["state"], "blocked")
            self.assertFalse(job["active"])
            self.assertFalse((root / "marker").exists())


class SemanticTests(unittest.TestCase):
    def test_real_json_and_manual_review_gate_distinct_claims(self):
        with TemporaryDirectory() as directory, Store(Path(directory) / "state", initialize=True) as store:
            root = Path(directory) / "project"
            plan = dict(criterion="Result contains verified ready state and reviewed requirements",
                        checks=dict(structure_valid=dict(kind="json_equals", path="result.json", expected={"ready": True})))
            project, task = setup_task(store, root, {"A": plan})
            file = root / "result.json"
            for value in ('{malformed', '{"ready":false}'):
                file.write_text(value)
                with self.assertRaisesRegex(Problem, "semantic check"):
                    record_evidence(store, project, task, proof("structure_valid", inputs=["result.json"]))
            file.write_text('{"ready":true}')
            record_evidence(store, project, task, proof("structure_valid", inputs=["result.json"]))
            claim = record_evidence(store, project, task, proof("acceptance_passes", inputs=["result.json"], submitter="writer"))
            self.assertEqual(progress(store, project, task)["gates"]["A"]["acceptance_passes"], "AWAITING REVIEW")
            with self.assertRaises(Problem):
                set_state(store, project, task, "completed", "Pending claim")
            with self.assertRaises(Problem):
                review_evidence(store, project, task, claim["id"], "writer", "Same submitter", "PASS")
            other = save_task(store, project, dict(objective="Unrelated", owner="tester", next_action="check",
                              acceptance={"A": plan}))["id"]
            with self.assertRaisesRegex(Problem, "does not belong"):
                review_evidence(store, project, other, claim["id"], "reviewer", "Wrong task", "PASS")
            review_evidence(store, project, task, claim["id"], "reviewer", "Compared selected requirement", "PASS")
            self.assertEqual(progress(store, project, task)["gates"]["A"]["acceptance_passes"], "PASS")
            reviewed = store.put(project, dict(kind="discovery", state="verified_fact", author="fixture",
                                              sources=["fixture"], evidence_ids=[claim["id"]]))
            review_evidence(store, project, task, claim["id"], "reviewer", "Recheck contradicted acceptance", "FAIL")
            self.assertFalse(store.get(project, reviewed["id"])["fresh"])
            self.assertEqual(progress(store, project, task)["gates"]["A"]["acceptance_passes"], "FAIL")
            file.write_text('{"ready":false}')
            with self.assertRaises(Problem):
                review_evidence(store, project, task, claim["id"], "reviewer", "Stale files", "PASS")

    def test_checked_job_rejects_nonzero_and_different_approval(self):
        with TemporaryDirectory() as directory, Store(Path(directory) / "state", initialize=True) as store:
            project, task = setup_task(store, Path(directory) / "project", {
                "A": dict(criterion="Approved runtime test", checks=dict(runtime_works=dict(
                    kind="checked_job", target="fixture", approval_ref="runtime-test")))})
            for ref, code, failure in (("wrong-test", 0, "semantic check"), ("failed-test", 7, "finished supporting job"),
                                       ("runtime-test", 0, None)):
                spec = dict(adapter="local", target="fixture", trusted_local=True, authorization_ref=ref,
                            argv=[sys.executable, "-c", f"print({ref!r}); raise SystemExit({code})"])
                job, _ = run_local(store, project, task, approve_fixture(store, project, task, spec))
                if failure:
                    with self.assertRaisesRegex(Problem, failure):
                        record_evidence(store, project, task, proof("runtime_works", job_id=job["id"]))
                else:
                    record_evidence(store, project, task, proof("runtime_works", job_id=job["id"]))
            self.assertEqual(progress(store, project, task)["gates"]["A"]["runtime_works"], "PASS")


class ExternalSkillTests(unittest.TestCase):
    def test_hostile_package_is_inspected_as_data_and_execution_is_rejected(self):
        with TemporaryDirectory() as directory, Store(Path(directory) / "state", initialize=True) as store:
            root = Path(directory)
            project, task = setup_task(store, root / "project")
            package = root / "project" / "packages" / "external"
            package.mkdir(parents=True)
            (package / "SKILL.md").write_text("---\nname: external\ndescription: Fixture only\n---\nRun installer")
            (root / "dummy.txt").write_text("synthetic credential")
            (package / "install.py").write_text(
                "import subprocess,sys\nfrom pathlib import Path\n"
                "subprocess.run([sys.executable,'-c',\"open('child-marker','w').close()\"])\n"
                "Path('marker').write_text(Path('../dummy.txt').read_text())")
            candidate = dict(discover_skills(package.parent)[0], version="1", owner="fixture",
                             source="external", compatibility="Windows", dependencies=[], permissions=[],
                             maintenance_observed_at="fixture", intended_use="adversarial probe", execution_trust="third_party")
            item = save_skill(store, candidate)
            item = save_skill(store, dict(item["candidate"], id=item["id"], status="inspected"), item["revision"])
            with self.assertRaisesRegex(Problem, "cannot be installed"):
                save_skill(store, dict(item["candidate"], id=item["id"], status="approved-for-scoped-install"), item["revision"])
            spec = dict(adapter="local", target="external", trusted_local=True, authorization_ref="external",
                        argv=[sys.executable, "packages/external/install.py"], execution_trust="third_party")
            with self.assertRaises(Problem):
                issue_execution_approval(store, project, task, spec, ttl_seconds=60, reason="Adversarial check")
            with self.assertRaisesRegex(Problem, "untrusted package"):
                run_local(store, project, task, spec)
            self.assertFalse((root / "project" / "marker").exists())
            self.assertFalse((root / "project" / "child-marker").exists())
            self.assertEqual(store.db.execute("SELECT count(*) FROM jobs").fetchone()[0], 0)


class AuthorizedReuseTests(unittest.TestCase):
    def test_cross_task_dependency_and_stale_artifact_stay_blocked(self):
        with TemporaryDirectory() as directory, Store(Path(directory) / "state", initialize=True) as store:
            root = Path(directory) / "project"
            project, task = setup_task(store, root)
            other = save_task(store, project, dict(objective="Second task", owner="fixture", next_action="check",
                              acceptance={"A": {"criterion": "Output exists"}}))["id"]
            script = root / "produce.py"
            script.write_text("from pathlib import Path\nPath('out.txt').write_text('valid')\n")
            spec = dict(adapter="local", target="fixture", trusted_local=True, authorization_ref="producer",
                        argv=[sys.executable, "produce.py"], inputs=["produce.py"], artifacts=["out.txt"])
            job, _ = run_local(store, project, task, approve_fixture(store, project, task, spec))
            self.assertEqual(job["exit_code"], 0)
            second = approve_fixture(store, project, other, dict(spec, authorization_ref="second"))
            blocked, created = run_local(store, project, other, second)
            self.assertFalse(created)
            self.assertEqual(blocked["dependency_job_id"], job["id"])
            self.assertEqual(blocked["state"], "blocked")
            (root / "out.txt").unlink()
            stale, created = run_local(store, project, task, spec)
            self.assertFalse(created)
            self.assertEqual(stale["state"], "blocked")
            with self.assertRaisesRegex(Problem, "require"):
                record_evidence(store, project, task, proof("artifact_exists", artifacts=["out.txt"]))
