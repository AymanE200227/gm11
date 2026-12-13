import io
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import time
import unittest

from test_execution import approve_fixture, setup_task
from uaaeos.context import brief, save_task
from uaaeos.coordination import prepare_delegation, review_return, save_skill
from uaaeos.core import Problem, digest, hash_file, utc
from uaaeos.execution import capture, reconcile, reserve, run_local
from uaaeos.memory import Store, recover_corrupt
from uaaeos.policy import redact
from uaaeos.verification import GATES, progress, record_evidence, review_evidence, set_state

RUNTIME = Path(__file__).resolve().parents[1] / "runtime"


class SecurityRegressionTests(unittest.TestCase):
    def test_native_and_host_boundaries_enforce_scope(self):
        with TemporaryDirectory() as directory, Store(Path(directory) / "state", initialize=True) as store:
            root = Path(directory) / "project"
            project, task = setup_task(store, root)
            script = root / "write.py"
            script.write_text("from pathlib import Path\nPath('marker').touch()\n")
            scope = dict(operation="run", project_id=project, account=None, target="marker", egress=False)
            spec = dict(adapter="local", target="marker", trusted_local=True, argv=[sys.executable, "write.py"],
                        inputs=["write.py"], authorization_ref="host-fixture", host_allowed=True)
            grant = dict(scope, source="host fixture")
            for change in (dict(revoked=True), dict(expires_at="2000-01-01T00:00:00Z"),
                           dict(expires_at="invalid"), dict(target="other"), dict(account="other"),
                           dict(project_id="other"), dict(egress=0), dict(operation="reserve")):
                with self.subTest(change=change), self.assertRaisesRegex(Problem, "grant"):
                    run_local(store, project, task, dict(spec, grant=dict(grant, **change)))
            with self.assertRaises(Problem):
                run_local(store, project, task, dict(spec, grant=[]))
            with self.assertRaises(Problem):
                run_local(store, project, task, dict(spec, grant=grant, host_allowed=False))
            with self.assertRaises(Problem):
                reserve(store, project, task, dict(spec, adapter="host", grant=grant))
            self.assertFalse((root / "marker").exists())
            self.assertEqual(store.db.execute("SELECT count(*) FROM jobs").fetchone()[0], 0)
            approved = approve_fixture(store, project, task, dict(spec, grant=grant, output_policy="discard"))
            job, created = run_local(store, project, task, approved)
            self.assertTrue(created)
            self.assertEqual(job["exit_code"], 0)
            self.assertEqual(job["log_refs"], {})
            self.assertTrue((root / "marker").exists())

    def test_persistence_export_and_log_redaction(self):
        with TemporaryDirectory() as directory, Store(Path(directory) / "state", initialize=True) as store:
            root = Path(directory) / "project"
            project, _ = setup_task(store, root)
            record = dict(kind="discovery", state="assumption", author="fixture", sources=["fixture"],
                          details=[{"refreshToken": "CANARY1", "X-API-Key": "CANARY2",
                                    "token_count": 42, "credentials_reference": "reference"}])
            item = store.put(project, record)
            self.assertNotIn("CANARY", str(store.export(project)))
            self.assertEqual(item["details"][0]["token_count"], 42)
            self.assertEqual(item["details"][0]["credentials_reference"], "reference")
            out = {}
            capture(io.BytesIO(b'{"clientSecret":"CANARY3","label":"ordinary"}\n'
                               b'Authorization: Basic CANARY4\n'
                               b'-----BEGIN PRIVATE KEY-----\nCANARY5\n-----END PRIVATE KEY-----\nordinary\n'),
                    out, ())
            self.assertNotIn("CANARY", out["text"])
            self.assertIn("ordinary", out["text"])
            self.assertEqual(redact("Status: ordinary"), "Status: ordinary")
            self.assertEqual(redact(redact("password=SYNTHETIC")), redact("password=SYNTHETIC"))

    def test_worker_rejects_direct_launch_outside_reserved_container(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            run = subprocess.run([sys.executable, "-B", str(RUNTIME / "uaaeos" / "execution_worker.py"),
                                  "Local\\UAAEOS-does-not-exist"], input=json.dumps(dict(
                argv=[sys.executable, "-c", "from pathlib import Path; Path('marker').touch()"],
                cwd=str(root))) + "\n", text=True, capture_output=True, timeout=10)
            self.assertEqual(run.returncode, 125)
            self.assertFalse((root / "marker").exists())


class SkillRegressionTests(unittest.TestCase):
    def test_promoted_skill_requires_current_runtime_and_rollback_proofs(self):
        with TemporaryDirectory() as directory, Store(Path(directory) / "state", initialize=True) as store:
            root = Path(directory) / "project"
            project, task = setup_task(store, root)
            refs = []
            for version in ("current", "rollback"):
                task = save_task(store, project, dict(objective=f"Review {version} package", owner="tester",
                                 next_action="verify", acceptance={"A": {"criterion": "Package smoke test"}}))["id"]
                folder = root / version
                folder.mkdir()
                (folder / "SKILL.md").write_text("# Skill fixture\n")
                (folder / "check.py").write_text(
                    "from pathlib import Path\nassert Path(__file__).with_name('SKILL.md').read_text().startswith('# Skill')\n")
                path = version + "/check.py"
                spec = dict(adapter="local", target=version, trusted_local=True, authorization_ref=version,
                            argv=[sys.executable, path], inputs=[path, version + "/SKILL.md"])
                job, _ = run_local(store, project, task, approve_fixture(store, project, task, spec))
                self.assertEqual(job["exit_code"], 0)
                observed = record_evidence(store, project, task, dict(
                    requirement="A", gate="runtime_works", result="PASS", method="observed fixture runtime",
                    expected="exit 0", actual="exit 0", environment="disposable Windows fixture",
                    implementation="fixture-v1", source_ref="test_stage5", job_id=job["id"]))
                review_evidence(store, project, task, observed["id"], "reviewer", "Inspected smoke test and exit", "PASS")
                refs.append(observed["id"])
            skill = root / "current" / "SKILL.md"
            candidate = dict(name="current", version="1", path=str(skill), sha256=hash_file(skill), owner="fixture",
                source="fixture", compatibility="Windows", dependencies=[], permissions=[],
                maintenance_observed_at=utc(), intended_use="smoke test", license_review="first party",
                security_review="reviewed fixture", approval_ref="fixture", installation_scope="fixture",
                execution_trust="first_party")
            revision = 0
            for status in ("listed", "inspected", "approved-for-scoped-install", "staged"):
                saved = save_skill(store, dict(candidate, status=status), revision)
                candidate["id"] = saved["id"]
                revision = saved["revision"]
            candidate.update(status="tested", validation_project_id=project, validation_ref=refs[0],
                             rollback_ref=refs[1], rollback_path=str(root / "rollback" / "SKILL.md"))
            with self.assertRaises(Problem):
                save_skill(store, dict(candidate, rollback_ref="missing"), revision)
            with self.assertRaisesRegex(Problem, "proof ID does not resolve"):
                save_skill(store, dict(candidate, validation_ref="fabricated"), revision)
            with self.assertRaisesRegex(Problem, "complete package"):
                save_skill(store, dict(candidate, rollback_ref=refs[0]), revision)
            tested = save_skill(store, candidate, revision)
            saved = save_skill(store, dict(tested["candidate"], status="operational"), tested["revision"])
            self.assertEqual(store.get(None, saved["id"])["candidate"]["status"], "operational")
            rollback_entry = root / "rollback" / "SKILL.md"
            rollback_entry.write_text("# Changed rollback\n")
            self.assertEqual(store.get(None, saved["id"])["candidate"]["status"], "degraded")
            rollback_entry.write_text("# Skill fixture\n")
            self.assertEqual(store.get(None, saved["id"])["candidate"]["status"], "operational")
            skill.write_text("# Modified entry\n")
            self.assertEqual(store.get(None, saved["id"])["candidate"]["status"], "degraded")
            skill.write_text("# Skill fixture\n")
            (root / "current" / "check.py").write_text("raise RuntimeError('changed')\n")
            self.assertEqual(store.get(None, saved["id"])["candidate"]["status"], "degraded")
            self.assertFalse(store.get(None, saved["id"])["fresh"])


def proof(gate, **options):
    return dict(dict(requirement="A", gate=gate, result="PASS", method="fixture check", expected="valid",
                     actual="valid", environment="local", implementation="fixture", source_ref="test_stage5"), **options)


class EvidenceRegressionTests(unittest.TestCase):
    def test_completion_requires_review_and_current_pass(self):
        skipped = dict.fromkeys(("executed", "exit_checked", "artifact_exists", "artifact_fresh", "runtime_works"), "document")
        with TemporaryDirectory() as directory, Store(Path(directory) / "state", initialize=True) as store:
            project, task = setup_task(store, Path(directory) / "project",
                                      {"A": {"criterion": "Validate document", "not_applicable": skipped}})
            with self.assertRaises(Problem):
                set_state(store, project, task, "completed", "premature")
            for gate in GATES:
                evidence = record_evidence(store, project, task, proof(
                    gate, result="NOT APPLICABLE" if gate in skipped else "PASS"))
                if gate in ("structure_valid", "acceptance_passes"):
                    review_evidence(store, project, task, evidence["id"], "reviewer", "Checked document gates", "PASS")
            reviewed_fact = store.put(project, dict(kind="discovery", author="auditor", sources=["fixture"],
                                                   state="verified_fact", evidence_ids=[evidence["id"]]))
            assignment = prepare_delegation(store, project, task, dict(role="Reviewer", host_available=True,
                authorization_ref="fixture", objective="review scope", requirements=["A"], allowed_tools=["read"],
                inputs=[], deadline_seconds=30, budgets={}))
            self.assertFalse(brief(store, project, task)["resume_ready"])
            result = dict(delegation_id=assignment["delegation_id"], status="passed", summary="fixture",
                changed_paths=[], evidence_ids=[evidence["id"]], unresolved=[], limitations=[], next_action="complete",
                actual_model=None, actual_effort=None, release_requested=True, termination_receipt_ref="fixture")
            with self.assertRaises(Problem):
                review_return(store, project, assignment, result)
            review_return(store, project, assignment, dict(result, integration_approved=True))
            self.assertEqual(set_state(store, project, task, "completed", "review verified")["state"], "completed")
            record_evidence(store, project, task, proof("acceptance_passes", result="FAIL", actual="failed recheck"))
            self.assertFalse(store.get(project, reviewed_fact["id"])["fresh"])
            self.assertEqual(brief(store, project, task)["task"]["state"], progress(store, project, task)["state"])
            with self.assertRaises(Problem):
                set_state(store, project, task, "completed", "stale pass")


class RecoveryRegressionTests(unittest.TestCase):
    def test_corrupt_live_preserved_and_catalog_controls_recovery(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            with Store(root / "state", initialize=True) as store:
                project, task = setup_task(store, root / "project")
                empty_backup = store.backup()
                evidence = record_evidence(store, project, task, proof("acceptance_passes"))
                review_evidence(store, project, task, evidence["id"], "reviewer", "Checked fixture outcome", "PASS")
                fact = store.put(project, dict(kind="discovery", author="auditor", sources=["fixture"],
                                               state="verified_fact", evidence_ids=[evidence["id"]]))
                backup = store.backup()
                foreign = backup.with_name("state-foreign.sqlite")
                shutil.copy2(backup, foreign)
            db_path = root / "state" / "state.sqlite"
            db_path.write_bytes(b"CORRUPT DISPOSABLE LIVE DATABASE")
            corrupt_hash = hash_file(db_path)
            with self.assertRaises(Problem):
                recover_corrupt(root / "state", foreign, root / "rejected")
            self.assertFalse((root / "rejected").exists())
            recover_corrupt(root / "state", backup, root / "candidate")
            self.assertEqual(hash_file(db_path), corrupt_hash)
            with Store(root / "candidate") as candidate:
                self.assertTrue(candidate.get(project, fact["id"])["fresh"])
                self.assertEqual(candidate.db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
                self.assertFalse(candidate.db.execute("PRAGMA foreign_key_check").fetchall())
                trusted_export = candidate.export(project)
                export = dict(trusted_export, evidence=[])
                export["sha256"] = digest({k: v for k, v in export.items() if k != "sha256"})
            recover_corrupt(root / "state", empty_backup, root / "empty-candidate")
            with Store(root / "empty-candidate") as empty_candidate:
                with self.assertRaisesRegex(Problem, "original scoped claim"):
                    empty_candidate.import_records(project, export)
                self.assertEqual(empty_candidate.query(project), [])
                self.assertEqual(empty_candidate.import_records(project, trusted_export), 1)
                self.assertTrue(empty_candidate.get(project, fact["id"])["fresh"])
            good = backup.read_bytes()
            backup.write_bytes(good + b"altered payload")
            with self.assertRaises(Problem):
                recover_corrupt(root / "state", backup, root / "tampered")
            self.assertFalse((root / "tampered").exists())


class JobRegressionTests(unittest.TestCase):
    def test_live_job_cannot_be_abandoned_and_reconciliation_is_idempotent(self):
        with TemporaryDirectory() as directory, Store(Path(directory) / "state", initialize=True) as store:
            root = Path(directory) / "project"
            project, task = setup_task(store, root)
            (root / "wait.py").write_text("from pathlib import Path\nimport time\nPath('started').touch()\ntime.sleep(10)\n")
            spec = dict(adapter="local", target="fixture", trusted_local=True, authorization_ref="fixture",
                        argv=[sys.executable, "wait.py"], timeout_seconds=30)
            approve_fixture(store, project, task, spec)
            command = [sys.executable, "-B", "-m", "uaaeos", "job", "run", "--state-dir", str(store.root),
                       "--project-id", project, "--task-id", task, "--input", "-"]
            with subprocess.Popen(command, cwd=RUNTIME, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL,
                                  stderr=subprocess.DEVNULL, text=True) as child:
                try:
                    child.stdin.write(json.dumps(spec))
                    child.stdin.close()
                    deadline = time.monotonic() + 8
                    while not (root / "started").exists() and child.poll() is None and time.monotonic() < deadline:
                        time.sleep(.05)
                    self.assertTrue((root / "started").exists())
                    job = json.loads(store.db.execute("SELECT payload FROM jobs WHERE task=?", (task,)).fetchone()[0])
                    receipt = dict(source_ref="disposable manual reconciliation", target="fixture", phase="canceled",
                                   account=None, identity=job["identity"], process_survives=False)
                    with self.assertRaisesRegex(Problem, "still active"):
                        reconcile(store, project, job["id"], receipt)
                finally:
                    if child.poll() is None:
                        child.kill()
                    child.wait(timeout=5)
            deadline = time.monotonic() + 5
            while True:
                try:
                    stopped = reconcile(store, project, job["id"], receipt)
                    break
                except Problem as error:
                    if error.code != "local_active" or time.monotonic() >= deadline:
                        raise
                    time.sleep(.05)
            self.assertFalse(stopped["active"])
            self.assertEqual(reconcile(store, project, job["id"], receipt), stopped)
