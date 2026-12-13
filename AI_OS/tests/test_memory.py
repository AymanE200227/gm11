from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from uaaeos.core import Problem, hash_file
from uaaeos.memory import KINDS, STATES, Store


def note(kind="discovery", state="assumption", **kwargs):
    value = {"kind": kind, "state": state, "author": "fixture", "sources": ["test"]}
    if kind == "decision":
        value.update(rationale="test rationale", alternatives=[], consequences=[], approval="proposed")
    return dict(value, **kwargs)


class MemoryTests(unittest.TestCase):
    def test_all_kinds_reopen_and_scope(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            for name in ("a", "b"):
                (root / name).mkdir()
            with Store(root / "state", initialize=True) as store:
                a, b = store.register(root / "a"), store.register(root / "b")
                for kind in KINDS:
                    store.put(a, note(kind, scope={"agent": "one", "session": "s1", "model": "fixture"}))
                for state in STATES - {"verified_fact"}:
                    store.put(b, note(state=state))
                store.put(None, note("universal_practice"))
                with self.assertRaisesRegex(Problem, "evidence"):
                    store.put(a, note(state="verified_fact"))
            with Store(root / "state") as store:
                self.assertEqual({r["kind"] for r in store.query(a, scope={"agent": "one"})}, KINDS)
                self.assertEqual({r["state"] for r in store.query(b, include_stale=True)}, STATES - {"verified_fact"})
                self.assertEqual(len(store.query(None)), 1)
                self.assertEqual(store.query(a, scope={"agent": "other"}), [])

    def test_dependency_revision_and_non_resurrection(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            project = root / "project"
            project.mkdir()
            source = project / "source.txt"
            source.write_text("first")
            with Store(root / "state", initialize=True) as store:
                p = store.register(project)
                a = store.put(p, note("decision", dependencies={"source.txt": hash_file(source)}))
                b = store.put(p, note(dependencies={"record:" + a["id"]: "1"}))
                stable = store.put(p, note())
                source.write_text("changed")
                self.assertFalse(store.get(p, b["id"])["fresh"])
                self.assertTrue(store.get(p, stable["id"])["fresh"])
                with self.assertRaisesRegex(Problem, "current record"):
                    store.put(p, dict(a, rationale="correction"))
                corrected = store.put(p, dict(a, rationale="correction", dependencies={}), expected=1)
                self.assertEqual(corrected["revision"], 2)
                self.assertEqual(store.get(p, a["id"], 1)["rationale"], "test rationale")
                exported = store.export(p)
                preview = store.delete(p, a["id"], 2, "test deletion")
                self.assertFalse(preview["applied"])
                store.delete(p, a["id"], 2, "test deletion", apply=True)
                with self.assertRaises(Problem):
                    store.import_records(p, exported)

    def test_killed_transaction_and_backup(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            with Store(root / "state", initialize=True) as store:
                store.put(None, note("universal_practice"))
                backup = store.backup()
            code = """import os,sys,sqlite3
db=sqlite3.connect(sys.argv[1])
db.execute('BEGIN IMMEDIATE')
db.execute('DELETE FROM record_revisions')
os._exit(8)
"""
            killed = subprocess.run([sys.executable, "-c", code, str(root / "state" / "state.sqlite")])
            self.assertEqual(killed.returncode, 8)
            with Store(root / "state") as store:
                self.assertEqual(len(store.query(None)), 1)
                self.assertTrue(backup.is_file())
