from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from test_execution import setup_task
from uaaeos.coordination import ROLES, prepare_delegation, review_return
from uaaeos.core import Problem
from uaaeos.memory import Store


class CoordinationTests(unittest.TestCase):
    def test_roles_leases_and_failed_child(self):
        self.assertEqual(len(ROLES), 8)
        with TemporaryDirectory() as directory:
            root = Path(directory)
            with Store(root / "state", initialize=True) as store:
                project, task = setup_task(store, root / "project")
                request = dict(role="Senior Engineer", host_available=True, authorization_ref="fixture",
                               objective="edit fixture", requirements=["A"], allowed_tools=["editor"],
                               inputs=[], deadline_seconds=1, budgets={}, write_paths=["docs"],
                               isolated_or_disjoint=True)
                self.assertEqual(prepare_delegation(store, project, task, dict(request, host_available=False))["dispatch"],
                                 "serial")
                plan = prepare_delegation(store, project, task, request)
                store.db.execute("UPDATE leases SET expires_at='2001-01-01'")
                with self.assertRaisesRegex(Problem, "prior owner"):
                    prepare_delegation(store, project, task, dict(request, write_paths=["docs/nested.txt"]))
                with self.assertRaises(Problem):
                    prepare_delegation(store, project, task, dict(request, role="Reviewer"))
                with self.assertRaises(Problem):
                    review_return(store, project, plan, {})
                result = dict(delegation_id=plan["delegation_id"], status="failed", summary="fixture",
                              changed_paths=[], evidence_ids=[], unresolved=[], limitations=[], next_action="serial",
                              actual_model=None, actual_effort=None, release_requested=True,
                              termination_receipt_ref="fixture-terminal")
                self.assertEqual(review_return(store, project, plan, result)["fallback"], "serial")
                self.assertEqual(prepare_delegation(store, project, task, request)["dispatch"], "host_mediated")
