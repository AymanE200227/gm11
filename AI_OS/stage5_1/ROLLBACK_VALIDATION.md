# Rollback validation

1. The disposable staging process restored the backup and exited with code 27 before rebinding or publishing. The active pointer still selected the original. The interrupted destination had no completed configuration marker.
2. A fresh candidate was built from the verified backup and passed path, evidence, skill and database checks before the pointer changed.
3. A deliberately changed supporting script caused the selected skill to report degraded. The workflow restored a separate rollback candidate from the original snapshot, confirmed current evidence and an operational skill, and then switched the temporary pointer to it.
4. The source inventory, including the source database and backup, matched its checksums after the interrupted, migrated and rollback branches. Restored authorization rows stayed revoked.

This rehearsal validates rollback to the previous known-good *installation data and source snapshot* in the supported SQLite schema. It does not migrate an operational store, automatically switch provider settings or reactivate earlier command grants. Rehearse any real cutover in an isolated location with independent checks, then keep the previous slot until the real candidate is accepted.

[Recorded migration and rollback outcomes](migration-final.json)
