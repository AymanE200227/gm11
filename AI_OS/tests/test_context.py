from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from test_memory import note
from uaaeos.context import brief, save_task
from uaaeos.core import Problem
from uaaeos.memory import Store


class ContextTests(unittest.TestCase):
    def test_fresh_handoff_and_small_budget(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            for name in ("one", "two"):
                (root / name).mkdir()
            instructions = root / "one" / "AGENTS.md"
            instructions.write_text("keep originals")
            with Store(root / "state", initialize=True) as store:
                project = store.register(root / "one")
                other = store.register(root / "two")
                record = store.put(project, note("decision", summary="custom fixture phrase"))
                store.put(other, note(summary="custom fixture phrase private"))
                task = save_task(store, project, dict(
                    objective="fixture", owner="coordinator", next_action="review", instruction_paths=["AGENTS.md"],
                    decision_ids=[record["id"]], authorization_refs=["user:fixture"],
                    acceptance={"A": {"criterion": "check the fixture"}},
                ))
            with Store(root / "state") as store:
                first = brief(store, project, task["id"], search="fixture phrase")
                self.assertEqual(first["task"]["next_action"], "review")
                self.assertEqual(first["task"]["authorization_refs"], ["user:fixture"])
                self.assertEqual(len(first["retrieved"]), 1)
                self.assertEqual(first["reuse_key"], brief(store, project, task["id"], search="fixture phrase")["reuse_key"])
                with self.assertRaisesRegex(Problem, "budget"):
                    brief(store, project, task["id"], budget=256)
                instructions.write_text("new constraints")
                refreshed = brief(store, project, task["id"])
                self.assertFalse(refreshed["resume_ready"])
                self.assertEqual(refreshed["changed_instructions"], ["AGENTS.md"])
