# Migration rehearsal

The rehearsal created a separate temporary installation with two first-party skill packages, two executed Windows jobs, reviewed evidence, a verified fact, and a checksummed backup. It inventoried the runtime and project files, verified copied hashes and statically inspected imports. The runtime used Python's standard library and its own Windows adapter. A relative configuration resolved the runtime, state and project directories from a new root. A new process queried the relocated SQLite state after removing PYTHONPATH from the child environment.

The disposable candidate's registered project root and skill paths were rebound before validation. The runtime verified SQLite integrity, foreign keys, evidence links, the skill's operational state, and the verified fact. Existing approvals were revoked in the restored copy and unusable for new work. Historical process receipts preserve their original context. Cutover was a temporary pointer only.

The rehearsal intentionally covers one explicitly inventoried project and its pinned packages. Operational custom scripts, machine-specific credentials, external executables and arbitrary absolute paths embedded in notes require an inventory and mapping before an actual transfer. Live settings and project storage were not used. An actual version change beyond SQLite schema v1 still needs its own migration and rollback test.

Run `python -B AI_OS/stage5_1/rehearse_migration.py` from Game11. The script uses a self-created disposable workspace and a controlled child process.

[Rehearsal source](rehearse_migration.py) · [Final result](migration-final.json)
