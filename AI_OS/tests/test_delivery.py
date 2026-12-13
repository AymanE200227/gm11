import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from uaaeos.authority import issue_execution_approval
from uaaeos.context import save_task
from uaaeos.core import Problem
from uaaeos.memory import Store
from uaaeos.verification import GATES, progress, record_evidence, review_evidence, set_state


RUNTIME = Path(__file__).resolve().parents[1] / "runtime"
STAGES = ("implemented", "tested", "deployed", "publicly_verified", "physically_tested")


def delivery_rule(name, stage, previous):
    return {
        "criterion": f"Observe {name} for intended build 36.",
        "stage": stage, "depends_on": [previous] if previous else [],
        "next_action": f"Verify {name} for build 36.",
        "not_applicable": {gate: "This fixture validates a reviewed observation file."
                           for gate in ("executed", "exit_checked", "artifact_exists", "artifact_fresh", "structure_valid")},
        "checks": {gate: {"kind": "text_equals", "path": f"{name}.txt", "expected": "build=36"}
                   for gate in ("runtime_works", "acceptance_passes")},
    }


class DeliveryTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        self.root = root / "project"
        self.root.mkdir()
        self.state = root / "state"
        self.store = Store(self.state, initialize=True)
        self.addCleanup(self.store.db.close)
        self.project = self.store.register(self.root)
        self.names = ("code", "regression", "upload", "public", "phone")
        self.rules = {
            name: delivery_rule(name, stage, self.names[i - 1] if i else None)
            for i, (name, stage) in enumerate(zip(self.names, STAGES, strict=True))
        }
        self.task = save_task(self.store, self.project, {
            "objective": "Release build 36 and check it on a phone",
            "owner": "author", "next_action": "Initial plan", "acceptance": self.rules,
        })
        self.task_id = self.task["id"]

    def cli(self, *args, data=None):
        command = [sys.executable, "-B", "-m", "uaaeos", *args,
                   "--state-dir", str(self.state), "--project-id", self.project, "--task-id", self.task_id]
        if data is not None:
            command += ["--input", "-"]
        result = subprocess.run(command, cwd=RUNTIME, input=json.dumps(data) if data is not None else None,
                                capture_output=True, encoding="utf-8", check=True)
        return json.loads(result.stdout)["data"]

    def status(self):
        return progress(self.store, self.project, self.task_id)

    def prove(self, name, gate, result="PASS", inputs=None):
        return record_evidence(self.store, self.project, self.task_id, {
            "requirement": name, "gate": gate, "result": result,
            "method": "Read actual fixture release observation",
            "expected": "build=36", "actual": result,
            "environment": "disposable release fixture",
            "implementation": "build 36", "source_ref": f"{name}.txt",
            "inputs": [f"{name}.txt"] if inputs is None else inputs,
        })

    def finish(self, name):
        (self.root / f"{name}.txt").write_text("build=36", encoding="utf-8")
        for gate in GATES:
            status = "NOT APPLICABLE" if gate in self.rules[name]["not_applicable"] else "PASS"
            self.prove(name, gate, status)

    def test_restart_resumes_first_unfinished_stage_and_reconciles_existing_job(self):
        self.finish("code")
        self.finish("regression")
        brief = self.cli("task", "resume")
        self.assertEqual(brief["next_requirement"], "upload")
        self.assertEqual(brief["next_action"], "Verify upload for build 36.")
        self.assertEqual(brief["requirement_status"]["public"], "blocked")
        initial = self.status()
        self.assertEqual(initial["requirements_passed"], ["code", "regression"])
        self.assertEqual(initial["requirements"]["public"]["blocked_by"], ["upload"])
        self.assertFalse(initial["completion_ready"])

        spec = {"adapter": "host", "target": "fixture production deployment", "authorization_ref": "fixture"}
        issue_execution_approval(self.store, self.project, self.task_id, spec, ttl_seconds=60, reason="Disposable reservation")
        first = self.cli("job", "reserve", data=spec)
        resumed = self.cli("task", "resume")
        self.assertFalse(resumed["resume_ready"])
        self.assertEqual(resumed["active_jobs"][0]["id"], first["job"]["id"])
        self.assertIn("reconcile", resumed["next_action"])
        repeat = self.cli("job", "reserve", data=spec)
        self.assertEqual(repeat["job"]["id"], first["job"]["id"])
        self.assertFalse(repeat["created"])

    def test_old_public_version_and_missing_device_proof_prevent_completion(self):
        for name in self.names[:3]:
            self.finish(name)
        (self.root / "public.txt").write_text("build=35", encoding="utf-8")
        with self.assertRaisesRegex(Problem, "failed the declared semantic check"):
            self.prove("public", "runtime_works")
        self.prove("public", "runtime_works", "FAIL")
        self.assertEqual(self.status()["requirements"]["public"]["status"], "failed")
        self.finish("public")
        (self.root / "phone.txt").write_text("no attached device", encoding="utf-8")
        self.prove("phone", "runtime_works", "BLOCKED")
        self.assertEqual(self.cli("task", "resume")["requirement_status"]["phone"], "blocked")
        self.assertFalse(self.status()["completion_ready"])
        with self.assertRaisesRegex(Problem, "Fresh acceptance evidence"):
            set_state(self.store, self.project, self.task_id, "completed", "only deployed")
        self.finish("phone")
        self.assertTrue(self.status()["completion_ready"])
        set_state(self.store, self.project, self.task_id, "completed", "all observed")
        self.assertIsNone(self.cli("report")["next_action"])

    def test_missing_prerequisites_and_unfingerprinted_release_claim_rejected(self):
        (self.root / "upload.txt").write_text("build=36", encoding="utf-8")
        with self.assertRaises(Problem) as failure:
            self.prove("upload", "runtime_works")
        self.assertEqual(failure.exception.code, "delivery_prerequisite")
        with self.assertRaises(Problem) as failure:
            self.prove("upload", "acceptance_passes", inputs=[])
        self.assertEqual(failure.exception.code, "delivery_evidence")

    def test_coordinator_termination_retains_committed_checkpoint(self):
        self.finish("code")
        self.finish("regression")
        command = """
import os, sys
from uaaeos.memory import Store
from uaaeos.verification import record_evidence
with Store(sys.argv[1]) as store:
    record_evidence(store, sys.argv[2], sys.argv[3], {
        "requirement": "upload", "gate": "requested", "result": "PASS",
        "method": "Committed before coordinator termination", "expected": "recover",
        "actual": "checkpoint saved", "environment": "disposable crash fixture",
        "implementation": "build 36", "source_ref": "fixture operator request",
    })
os._exit(23)
"""
        crashed = subprocess.run([sys.executable, "-B", "-c", command, str(self.state), self.project, self.task_id],
                                 cwd=RUNTIME, capture_output=True, check=False)
        self.assertEqual(crashed.returncode, 23)
        resumed = self.cli("task", "resume")
        self.assertEqual(resumed["next_requirement"], "upload")
        self.assertTrue(resumed["resume_ready"])
        self.assertEqual(self.status()["gates"]["upload"]["requested"], "PASS")
        self.assertEqual(resumed["requirement_status"]["regression"], "completed")

    def test_local_commerce_cannot_complete_blocked_payment_activation(self):
        self.finish("code")
        self.finish("regression")
        (self.root / "upload.txt").write_text("Recipient accounts not verified", encoding="utf-8")
        self.prove("upload", "runtime_works", "BLOCKED")
        report = self.cli("report")
        self.assertEqual(report["requirements"]["upload"]["status"], "blocked")
        self.assertEqual(report["verified_percent"], 40.0)
        self.assertFalse(report["completion_ready"])
        with self.assertRaises(Problem):
            set_state(self.store, self.project, self.task_id, "completed", "local tests passed")

    def test_new_upstream_evidence_invalidates_downstream_observations(self):
        for name in self.names:
            self.finish(name)
        set_state(self.store, self.project, self.task_id, "completed", "all observed")
        self.finish("upload")
        state = self.cli("report")
        self.assertEqual(state["state"], "running")
        self.assertEqual(state["next_requirement"], "public")
        self.assertEqual(state["gates"]["public"]["runtime_works"], "STALE")
        self.assertEqual(state["gates"]["public"]["acceptance_passes"], "STALE")
        self.assertEqual(state["requirements"]["phone"]["blocked_by"], ["public"])
        self.finish("public")
        self.assertEqual(self.cli("task", "resume")["next_requirement"], "phone")
        self.assertFalse(self.status()["completion_ready"])

    def test_manual_review_cannot_pass_a_superseded_prerequisite(self):
        task = dict(self.task, id=None, acceptance={
            "code": self.rules["code"],
            "regression": dict(self.rules["regression"], checks={}),
        })
        self.task_id = save_task(self.store, self.project, task)["id"]
        self.finish("code")
        (self.root / "regression.txt").write_text("build=36", encoding="utf-8")
        claim = self.prove("regression", "runtime_works")
        self.finish("code")
        with self.assertRaisesRegex(Problem, "prerequisite changes"):
            review_evidence(self.store, self.project, self.task_id, claim["id"], "reviewer", "checked", "PASS")

    def test_rejects_cycles_and_silent_removal_of_mandatory_requirements(self):
        replacements = ({}, {"code": self.rules["code"]}, {"legacy": {"criterion": "manual"}})
        for replacement in replacements:
            with self.subTest(replacement=replacement), self.assertRaises(Problem):
                save_task(self.store, self.project, dict(self.task, acceptance=replacement), expected=1)
        with self.assertRaisesRegex(Problem, "original delivery objective"):
            save_task(self.store, self.project, dict(self.task, objective="Only implement"), expected=1)
        with self.assertRaisesRegex(Problem, "acyclic"):
            save_task(self.store, self.project, dict(self.task, id=None, acceptance={
                **self.rules, "code": dict(self.rules["code"], depends_on=["phone"]),
            }))
        self.assertEqual(len(self.status()["requirements"]), len(self.names))
