import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from uaaeos.verification import GATES


class WorkflowTests(unittest.TestCase):
    @unittest.skipUnless(os.name == "nt" and shutil.which("node"), "Windows and installed Node required")
    def test_two_projects_from_cli_with_real_outputs_and_fresh_process_resumption(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            state = root / "state"

            def call(*args, data=None, expected=0):
                run = subprocess.run([sys.executable, "-B", "-m", "uaaeos", *map(str, args)],
                                     input=json.dumps(data) if data is not None else None,
                                     capture_output=True, encoding="utf-8", timeout=10)
                parsed = json.loads(run.stdout)
                self.assertEqual(run.returncode, expected, parsed)
                return parsed.get("data", parsed)

            call("init", "--state-dir", state)
            samples = [
                ("node", "main.js", "require('node:fs').writeFileSync('result.txt', 'node accepted')",
                 shutil.which("node")),
                ("data", "main.py", "from pathlib import Path\nPath('result.txt').write_text('data accepted')",
                 sys.executable),
            ]
            project_ids = []
            for name, filename, content, program in samples:
                project_root = root / name
                project_root.mkdir()
                (project_root / "AGENTS.md").write_text("Fixture instructions")
                source = project_root / filename
                source.write_text(content)
                project = call("project", "register", "--state-dir", state, "--root", project_root)["project_id"]
                project_ids.append(project)
                scope = ["--state-dir", state, "--project-id", project]
                decision = call("memory", "put", *scope, "--input", "-", data={
                    "kind": "decision", "state": "proposal", "author": "fixture", "sources": [filename],
                    "rationale": f"use {name} fixture output", "approval": "fixture", "alternatives": [],
                    "consequences": [],
                })
                task = call("task", "save", *scope, "--input", "-", data={
                    "objective": name, "owner": "tester", "next_action": "verify output", "decision_ids": [decision["id"]],
                    "instruction_paths": ["AGENTS.md"], "acceptance": {"A": {"criterion": "known output"}},
                })["id"]
                task_scope = [*scope, "--task-id", task]
                spec = dict(adapter="local", target="result", trusted_local=True, authorization_ref="fixture",
                            argv=[program, filename], inputs=[filename], artifacts=["result.txt"])
                spec["authorization_ref"] = f"fixture-{name}"
                call("authority", "issue", *task_scope, "--input", "-",
                     data=dict(spec=spec, reason="Disposable workflow fixture", ttl_seconds=120))
                execution = call("job", "run", *task_scope, "--input", "-", data=spec)
                self.assertTrue(execution["created"])
                self.assertEqual(execution["job"]["exit_code"], 0)
                job = execution["job"]["id"]
                self.assertEqual((project_root / "result.txt").read_text(), f"{name} accepted")
                for gate in GATES:
                    recorded = call("verify", *task_scope, "--input", "-", data={
                        "gate": gate, "requirement": "A", "result": "PASS", "method": "observed fixture output",
                        "expected": f"{name} accepted", "actual": (project_root / "result.txt").read_text(),
                        "environment": "Windows fixture", "implementation": f"{name}-v1",
                        "source_ref": "test_end_to_end", "job_id": job, "artifacts": ["result.txt"],
                    })
                    if gate in ("structure_valid", "runtime_works", "acceptance_passes"):
                        call("review-evidence", *task_scope, "--input", "-", data=dict(
                            evidence_id=recorded["id"], reviewer="fixture reviewer",
                            reason="Checked required output and recorded job", verdict="PASS"))
                self.assertEqual(call("report", *task_scope)["verified_percent"], 100)
                call("task", "state", *task_scope, "--input", "-", data={"state": "completed", "reason": "Verified"})
                self.assertEqual(call("task", "status", *task_scope)["state"], "completed")
                resumed = call("task", "resume", *task_scope)
                self.assertEqual(resumed["decisions"][0]["rationale"], f"use {name} fixture output")
                self.assertTrue(resumed["resume_ready"])
                source.write_text(content + "\n")
                self.assertEqual(call("report", *task_scope)["verified_percent"], 0)
                if len(project_ids) == 2:
                    wrong = call("task", "resume", "--state-dir", state, "--project-id", project_ids[0],
                                 "--task-id", task, expected=3)
                    self.assertEqual(wrong["code"], "unknown_task")
