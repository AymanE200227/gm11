# Stage 5 regression test coverage

The original tests and independent audit program are preserved byte for byte. The seven new unittest cases use temporary projects and synthetic values.

| New case in `test_stage5.py` | Behavior observed in the final suite |
| --- | --- |
| `test_native_and_host_boundaries_enforce_scope` | Rejects revoked, expired, malformed, wrong account/project/target/operation and mistyped egress grants. Denials leave zero jobs and no marker. Valid grant creates the marker with discarded output |
| `test_persistence_export_and_log_redaction` | Nested values are redacted before export. JSON fields, Basic auth and PEM body markers are absent from captured output. Labels and token counts survive |
| `test_worker_rejects_direct_launch_outside_reserved_container` | Direct invocation without matching membership exits 125 and creates no marker |
| `test_completion_requires_review_and_current_pass` | Blocks incomplete and outstanding-review completion. Accepts a reviewed successful return. A later failed acceptance invalidates the old fact and completed view |
| `test_promoted_skill_requires_current_runtime_and_rollback_proofs` | Executes the current and rollback runtime checks. Missing rollback proof fails. Entry, supporting script and rollback mutation each degrade the registry view |
| `test_corrupt_live_preserved_and_catalog_controls_recovery` | Corrupt-source hash is preserved, valid linked evidence restores, uncataloged and tampered snapshots fail, and a missing proof rolls back import |
| `test_live_job_cannot_be_abandoned_and_reconciliation_is_idempotent` | A live Windows job rejects reconciliation. Repeated reconciliation after supervisor interruption returns the same terminal observation |

The unchanged Stage 4 Q09 probe errors before exercising a mutation because the old probe assumes a fabricated test reference can create an operational record. The positive skill regression above exercises the requested source-change behavior after real promotion. Q08 tests the rejection directly.

[New regression source](../tests/test_stage5.py) · [Final unittest log](final-suite.log) · [Original program rerun](final-independent.log)
