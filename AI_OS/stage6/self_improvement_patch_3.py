from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
tools = root / "tools"
tools.mkdir(exist_ok=True)

helper = r'''"""Small stdlib-only bootstrap helper for UAAEOS projects and tasks."""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path


class BootstrapError(ValueError):
    """Raised when a UAAEOS response is malformed or a command fails."""


def _response(raw: str, field: str, operation: str) -> str:
    try:
        envelope = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise BootstrapError(f"{operation}: response is not valid JSON: {exc.msg}") from exc
    data = envelope.get("data") if isinstance(envelope, dict) else None
    value = data.get(field) if isinstance(data, dict) else None
    if not isinstance(value, str) or not value.strip():
        raise BootstrapError(f"{operation}: expected non-empty data.{field}")
    return value


def project_id_from_response(raw: str) -> str:
    return _response(raw, "project_id", "project registration")


def task_id_from_response(raw: str) -> str:
    return _response(raw, "id", "task submission")


def _run(runtime: Path, args: list[str], payload: str) -> str:
    command = [sys.executable, "-B", "-m", "uaaeos", *args, "--input", "-"]
    result = subprocess.run(command, cwd=runtime, input=payload, text=True,
                            capture_output=True, check=False)
    if result.returncode:
        detail = (result.stderr or result.stdout).strip().replace("\n", " ")
        raise BootstrapError(f"uaaeos {' '.join(args)} failed ({result.returncode}): {detail}")
    return result.stdout


def bootstrap(state_dir: Path, project_root: Path, task_file: Path) -> dict[str, str]:
    runtime = Path(__file__).resolve().parents[1] / "runtime"
    project_raw = _run(runtime, ["project", "register", "--state-dir", str(state_dir),
                                "--root", str(project_root)], "{}")
    project_id = project_id_from_response(project_raw)
    try:
        task_payload = task_file.read_text(encoding="utf-8")
        json.loads(task_payload)
    except (OSError, json.JSONDecodeError) as exc:
        raise BootstrapError(f"task input: expected readable JSON file: {exc}") from exc
    task_raw = _run(runtime, ["task", "save", "--state-dir", str(state_dir),
                             "--project-id", project_id], task_payload)
    return {"project_id": project_id, "task_id": task_id_from_response(task_raw)}


def main() -> int:
    parser = argparse.ArgumentParser(description="Register a UAAEOS project and save a task.")
    parser.add_argument("--state-dir", type=Path, required=True)
    parser.add_argument("--project-root", type=Path, required=True)
    parser.add_argument("--task-file", type=Path, required=True)
    args = parser.parse_args()
    try:
        print(json.dumps(bootstrap(args.state_dir, args.project_root, args.task_file)))
    except BootstrapError as exc:
        parser.error(str(exc))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
'''

tests = r'''import unittest

from task_bootstrap import BootstrapError, project_id_from_response, task_id_from_response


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


if __name__ == "__main__":
    unittest.main()
'''

(tools / "task_bootstrap.py").write_text(helper, encoding="utf-8")
(tools / "test_task_bootstrap.py").write_text(tests, encoding="utf-8")
test = subprocess.run([sys.executable, "-B", "-m", "unittest", "-v", "test_task_bootstrap.py"],
                      cwd=tools, text=True, capture_output=True, check=False)
if test.returncode:
    raise SystemExit(test.stderr or test.stdout)
print(test.stdout)
print(tools / "task_bootstrap.py")
