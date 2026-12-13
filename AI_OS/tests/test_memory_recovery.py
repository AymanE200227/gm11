from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from test_memory import note
from uaaeos.core import Problem
from uaaeos.memory import Store


class RecoveryTests(unittest.TestCase):
    def test_verified_recovery_and_exact_owned_backup_purge(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            with Store(root / "state", initialize=True) as store:
                record = store.put(None, note("universal_practice", summary="fixture"))
                backup = store.backup()
                recovered = store.recover_candidate(backup, root / "candidate")
                with Store(recovered) as target:
                    self.assertEqual(target.get(None, record["id"])["summary"], "fixture")
                exported = store.export(None)
                with self.assertRaises(Problem):
                    store.import_records(None, exported)
                preview = store.delete(None, record["id"], 1, "fixture")
                self.assertEqual(preview["owned_backups"], [str(backup)])
                with self.assertRaises(Problem):
                    store.delete(None, record["id"], 1, "fixture", apply=True)
                store.delete(None, record["id"], 1, "fixture", apply=True, purge_backups=True)
                self.assertFalse(backup.exists())
                with self.assertRaisesRegex(Problem, "resurrect"):
                    store.import_records(None, exported)
                # The separate candidate is an external copy in this operation.
                # Restore it through the current store and verify the ledger is applied.
                (store.root / "backups" / "state-old.sqlite").write_bytes((recovered / "state.sqlite").read_bytes())
                candidate = store.recover_candidate("backups/state-old.sqlite", root / "safe-candidate")
                with Store(candidate) as target:
                    self.assertEqual(target.query(None), [])
                    with self.assertRaisesRegex(Problem, "resurrect"):
                        target.import_records(None, exported)
