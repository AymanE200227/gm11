import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

from task_bootstrap import BootstrapError, bootstrap, project_id_from_response, task_id_from_response

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "runtime"))
from uaaeos.context import get_task
from uaaeos.memory import Store


class ResponseSchemaTests(unittest.TestCase):
    def test_project_registration_uses_project_id(self):
        self.assertEqual(project_id_from_response('{"data":{"project_id":"p-1"}}'), "p-1")

    def test_task_submission_uses_task_id(self):
        self.assertEqual(task_id_from_response('{"data":{"id":"t-1"}}'), "t-1")

    def test_missing_project_id_is_clear(self):
        with self.assertRaisesRegex(BootstrapError, r"data\.project_id"):
            project_id_from_response('{"data":{"id":"wrong-field"}}')

    def test_missing_task_id_is_clear(self):
        with self.assertRaisesRegex(BootstrapError, r"data\.id"):
            task_id_from_response('{"data":{}}')

    def test_non_json_is_clear(self):
        with self.assertRaisesRegex(BootstrapError, "not valid JSON"):
            task_id_from_response("not-json")


class BootstrapIntegrationTests(unittest.TestCase):
    def test_real_registration_and_submission(self):
        with TemporaryDirectory(dir=Path.cwd()) as directory:
            root = Path(directory)
            with TemporaryDirectory() as state_dir, Store(state_dir, initialize=True) as store:
                plan = root / "task.json"
                task = {"objective": "تجربة", "owner": "test", "next_action": "Verify",
                        "acceptance": {"A": {"criterion": "Check the command first"}}}
                plan.write_text(json.dumps(task, ensure_ascii=False), encoding="utf-8-sig")
                ids = bootstrap(Path(state_dir), root.relative_to(Path.cwd()), plan.relative_to(Path.cwd()))
                actual = get_task(store, ids["project_id"], ids["task_id"])
                self.assertEqual(actual["objective"], task["objective"])

    def test_invalid_input_does_not_register_project(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            with Store(root / "state", initialize=True) as store:
                plan = root / "task.json"
                plan.write_text("[]", encoding="utf-8")
                with self.assertRaisesRegex(BootstrapError, "expected a JSON object"):
                    bootstrap(root / "state", root, plan)
                self.assertEqual(store.db.execute("SELECT count(*) FROM projects").fetchone()[0], 0)


if __name__ == "__main__":
    unittest.main()
