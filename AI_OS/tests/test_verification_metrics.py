from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from test_execution import setup_task
from uaaeos.core import Problem
from uaaeos.memory import Store
from uaaeos.metrics import compare
from uaaeos.verification import GATES, progress, record_evidence, review_evidence, set_state


def proof(gate, **kwargs):
    return dict({"requirement": "A", "gate": gate, "result": "PASS", "method": "fixture", "expected": "yes",
                 "actual": "yes", "environment": "test", "implementation": "fixture-v1", "source_ref": "fixture"}, **kwargs)


class VerificationTests(unittest.TestCase):
    def test_faster_failing_policy_is_rejected_and_missing_cost_stays_unknown(self):
        baseline = dict(workload="fixture", input_sha256="sha", environment="Windows",
                        gates={"security": "PASS"}, accepted_seconds=2, charge=None)
        bad = dict(baseline, accepted_seconds=1, gates={"security": "FAIL"})
        self.assertEqual(compare(baseline, bad, ["security"])["promotion"], "reject")
        good = dict(baseline, accepted_seconds=1)
        self.assertIsNone(compare(baseline, good, ["security"])["cost_change"])

    def test_eight_gates_freshness_and_progress(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            with Store(root / "state", initialize=True) as store:
                n_a = {gate: "document review does not use this gate" for gate in
                       ("executed", "exit_checked", "artifact_exists", "artifact_fresh", "runtime_works")}
                project, task = setup_task(store, root / "project", {
                    "A": {"criterion": "known input", "not_applicable": n_a}, "B": {"criterion": "other input", "weight": 3},
                })
                target = root / "project" / "document"
                target.write_text("valid")
                with self.assertRaises(Problem):
                    set_state(store, project, task, "completed", "premature")
                with self.assertRaises(Problem):
                    record_evidence(store, project, task, proof("executed"))
                for gate in GATES:
                    recorded = record_evidence(store, project, task, proof(gate, inputs=["document"],
                                    result="NOT APPLICABLE" if gate in n_a else "PASS"))
                    if gate in ("structure_valid", "acceptance_passes"):
                        review_evidence(store, project, task, recorded["id"], "fixture reviewer", "Verified document", "PASS")
                self.assertEqual(progress(store, project, task)["verified_percent"], 25.0)
                target.write_text("changed")
                state = progress(store, project, task)
                self.assertEqual(state["verified_percent"], 0)
                self.assertEqual(state["gates"]["A"]["structure_valid"], "STALE")
                for event in ("running", "waiting", "blocked", "failed", "timed out", "stalled", "awaiting approval"):
                    self.assertEqual(set_state(store, project, task, event, "fixture")["state"], event)
