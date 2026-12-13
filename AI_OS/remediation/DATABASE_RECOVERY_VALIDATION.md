# Stage 5 database recovery validation

The SQLite schema remains v1. The export format now carries a version 2 manifest with a digest over records, evidence, task and terminal job relations. Version 1 imports remain supported if their evidence links can be resolved. Restore checks scope, collisions, linked IDs and foreign keys inside one transaction. A restored task still requires current instruction and file fingerprints before it can supply fresh proof.

Owned backups now have an independent recovery catalog containing snapshot fingerprints and deletion tombstones. Catalog writes use a temporary file, flush, fsync and replacement while the healthy store serializes maintenance. A corrupt-source recovery requires a cataloged fingerprint and checks the snapshot twice, validates SQLite integrity and foreign keys, reapplies tombstones, and validates linked record evidence. It publishes the verified candidate from a staged sibling directory. Recovery preserves the original path and snapshot.

Q01 restored a fact and its linked proof rows. Q02 recovered a valid cataloged backup after deliberate disposable database corruption. The added regression checked source hash preservation, evidence freshness after reopening the candidate, integrity and foreign-key checks, uncataloged and tampered backup rejection and a broken-manifest rollback. Original readable-source backup, rollback and deletion-ledger tests still passed.

Run from AI_OS/runtime with a verified backup and a new local destination:

```powershell
python -B -m uaaeos memory recover --state-dir <state-directory> --snapshot <snapshot-path> --destination <new-candidate-directory>
```

An unregistered legacy snapshot cannot be used for corrupt-source recovery because the independent deletion history cannot be established. Healthy-store legacy recovery retains its previous explicitly selected backup behavior. A catalog checksum detects accidental corruption. Protection from modifications by the same operating system account depends on host filesystem controls. Stage 5 did not restore, migrate, delete or overwrite the operational database.

[Recovery probes](audit-Q01-Q02-Q11-Q15.json) · [Full tests](final-suite.log)
