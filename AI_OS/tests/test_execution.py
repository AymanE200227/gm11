from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import time
import unittest

from uaaeos.authority import issue_execution_approval
from uaaeos.context import save_task
from uaaeos.core import Problem
from uaaeos.execution import get_job, reconcile, reserve, run_local
from uaaeos.memory import Store


def setup_task(store, path, acceptance=None):
    path.mkdir()
    project = store.register(path)
    task = save_task(store, project, dict(objective="fixture", owner="tester", next_action="verify",
                     acceptance=acceptance or {"A": {"criterion": "known output"}}))
    return project, task["id"]


def approve_fixture(store, project, task, spec):
    issue_execution_approval(store, project, task, spec, ttl_seconds=120, reason="Reviewed disposable test command")
    return spec


class ExecutionTests(unittest.TestCase):
    def test_unknown_host_submission_remains_reserved_after_reopen(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            spec = {"adapter": "host", "target": "stub", "account": "test", "authorization_ref": "fixture",
                    "progress_interval_seconds": 1}
            with Store(root / "state", initialize=True) as store:
                project, task = setup_task(store, root / "project")
                approve_fixture(store, project, task, spec)
                job, new = reserve(store, project, task, spec)
                self.assertTrue(new)
            with Store(root / "state") as store:
                retry = dict(spec, authorization_ref="retry-fixture", generation=2, generation_reason="fixture")
                approve_fixture(store, project, task, retry)
                duplicate, new = reserve(store, project, task, retry)
                self.assertFalse(new)
                self.assertEqual(duplicate["id"], job["id"])
                receipt = {"target": "stub", "account": "test", "source_ref": "fake-host", "phase": "unknown"}
                self.assertEqual(reconcile(store, project, job["id"], receipt)["state"], "blocked")
                self.assertTrue(get_job(store, project, job["id"])["active"])
                with self.assertRaises(Problem):
                    reconcile(store, project, job["id"], dict(receipt, account="other"))
                older = (datetime.now(timezone.utc) - timedelta(seconds=4)).isoformat()
                live = dict(receipt, phase="alive", identity="session-123", progress_at=older)
                self.assertEqual(reconcile(store, project, job["id"], live)["state"], "stalled")
                done = dict(live, phase="exited", process_survives=False, exit_code=0)
                self.assertFalse(reconcile(store, project, job["id"], done)["active"])

    @unittest.skipUnless(os.name == "nt", "Windows Job Object adapter")
    def test_local_output_nonz_exit_and_secret_filter(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            with Store(root / "state", initialize=True) as store:
                project, task = setup_task(store, root / "project")
                script = root / "project" / "produce.py"
                script.write_text("print('Bearer ' + 'VALUE'); raise SystemExit(7)")
                spec = dict(adapter="local", target="fixture", authorization_ref="fixture",
                            trusted_local=True, argv=[sys.executable, "produce.py"], inputs=["produce.py"])
                approve_fixture(store, project, task, spec)
                job, _ = run_local(store, project, task, spec)
                self.assertEqual(job["exit_code"], 7, job)
                self.assertEqual(job["state"], "failed")
                self.assertNotIn("VALUE", Path(job["log_refs"]["stdout"]["file"]).read_text())
                self.assertFalse(run_local(store, project, task, spec)[1])

    @unittest.skipUnless(os.name == "nt", "Windows Job Object adapter")
    def test_timeout_contains_descendant_and_leaves_unrelated_process(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            with Store(root / "state", initialize=True) as store:
                project, task = setup_task(store, root / "project")
                script = """import subprocess,sys,time
subprocess.Popen([sys.executable,'-c',"import time;from pathlib import Path;Path('started').touch();time.sleep(4);Path('escaped').touch()"])
time.sleep(15)
"""
                spec = dict(adapter="local", target="fixture", authorization_ref="fixture", trusted_local=True,
                            argv=[sys.executable, "-c", script], timeout_seconds=2)
                approve_fixture(store, project, task, spec)
                sentinel = subprocess.Popen([sys.executable, "-c", "import time;time.sleep(15)"])
                try:
                    job, _ = run_local(store, project, task, spec)
                    self.assertEqual(job["state"], "timed out", job)
                    self.assertFalse(job["process_survives"])
                    self.assertTrue((root / "project" / "started").exists())
                    time.sleep(2.7)
                    self.assertFalse((root / "project" / "escaped").exists())
                    self.assertIsNone(sentinel.poll())
                finally:
                    sentinel.kill()
                    sentinel.wait()
