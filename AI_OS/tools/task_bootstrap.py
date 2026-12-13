"""Small stdlib-only bootstrap helper for UAAEOS projects and tasks."""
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


def _run(runtime: Path, args: list[str]) -> str:
    command = [sys.executable, "-B", "-X", "utf8", "-m", "uaaeos", *args]
    result = subprocess.run(command, cwd=runtime, encoding="utf-8", capture_output=True, check=False)
    if result.returncode:
        detail = (result.stderr or result.stdout).strip().replace("\n", " ")
        raise BootstrapError(f"uaaeos {' '.join(args)} failed ({result.returncode}): {detail}")
    return result.stdout


def bootstrap(state_dir: Path, project_root: Path, task_file: Path) -> dict[str, str]:
    runtime = Path(__file__).resolve().parents[1] / "runtime"
    state_dir, project_root, task_file = (path.resolve() for path in (state_dir, project_root, task_file))
    try:
        payload = json.loads(task_file.read_text(encoding="utf-8-sig"))
    except (OSError, ValueError) as exc:
        raise BootstrapError(f"task input: expected readable JSON file: {exc}") from exc
    if not isinstance(payload, dict):
        raise BootstrapError("task input: expected a JSON object")
    project_raw = _run(runtime, ["project", "register", "--state-dir", str(state_dir),
                                "--root", str(project_root)])
    project_id = project_id_from_response(project_raw)
    task_raw = _run(runtime, ["task", "save", "--state-dir", str(state_dir),
                             "--project-id", project_id, "--input", str(task_file)])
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
