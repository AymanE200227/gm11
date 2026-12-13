# Stage 5 remediation compliance

The original Stage 4 classifications remain recorded in the [47-row audit matrix](../audit/REQUIREMENTS_COMPLIANCE.md). This table records the disposition of each Stage 4 finding and the Stage 1 requirements affected by these fixes.

| Stage 5 task / Stage 4 finding | Stage 1 requirements | Status and evidence | Remaining boundary |
| --- | --- | --- | --- |
| 3.1 / F01 | S02, S04 | BLOCKED for full coverage. Q12 and security regressions verify enforcement for explicit grants, denial before job creation, and direct shim rejection | Legacy trusted host requests still use an attested reference. Independent authentication and revocation of those references remain open |
| 3.2 / F02 | S01 | VERIFIED for the original structured-credential defect. Q10 and nested fields, JSON log, PEM, report/export handling in the security regressions | Text redaction covers recognized patterns and supplied canaries. Use output discard where a command may print arbitrary secrets |
| 3.3 / F03 | A02, A03, B02, H03, R02 | VERIFIED. Q03/Q04/Q18 and the superseded PASS regression cover instruction, file and later failure invalidation | The stage does not establish automatic semantic validation of every evidence type |
| 3.4 / F04 | B02, D02, D03, H01, R02 | VERIFIED. Q05/Q19 and accepted reviewer return with scoped current evidence | Role authorization and host termination receipts remain host-mediated |
| 3.5 / F05 | E02, J01, J02 | VERIFIED for the reported source and proof defect. Q08 rejects fake proof. The new positive runtime fixture supersedes Q09's invalid setup and tests entry, script and rollback changes | Actual third-party installation and full upgrade/rollback procedures remain open |
| 3.6 / F06 | A04 | VERIFIED. Q01 and malformed closure regression verify scope, task and evidence links and transaction rollback | Scope exports close record evidence links. Universal operational skill proof can remain tied to a separately exported owning project |
| 3.7 / F07 | A04, R03 | VERIFIED. Q02 plus checked backup/foreign/tampered/restored-evidence regression | New cataloged snapshots support corrupt-source recovery. A legacy snapshot without an independent deletion ledger requires a separately reviewed recovery plan |
| 3.8 / F08 | G02, R03 | VERIFIED. Q14 and active/repeated reconciliation regression | Old reservations lack recorded supervisor and containment identity. They still require manual adjudication |
| Job reuse / F09, F10 | G03, H03 | VERIFIED. Q06/Q07 confirm cross-task dependency response and stale-output rejection | The caller must request a reviewed new generation where appropriate |
| Metric provenance / F11 | I01, I03 | VERIFIED. Q11 blocks missing identity inputs and the previous quality-regression test passes | Provider token and monetary telemetry remain unknown |
| Record input / F12 | R03 | VERIFIED. Q15 returns structured validation error with no records written | Further input-schema testing remains useful across other commands |
| Maintenance / F13 | A04, J01, J03 | BLOCKED for full Stage 1 acceptance | Stage 5 supplies recovery catalog and verified rollback copies. Timed retention, migration and replacement/rollback orchestration remain open |
| End-to-end coverage / F14 | B01, B03, C02, D03, E01, H02, I02, S03, S04, P01 | BLOCKED for full Stage 1 acceptance | Some narrow probes improved. The full relevance, research/model and semantic verification workloads remain open |
| Discovery ergonomics / F15 | E03, X01 | Explicit disposition. Original local discovery Q17 passed. Stage 5 adds a structured run record | Native automatic skill discovery and changes to the operational database were outside the remediation plan |

[Direct evidence for all probes](independent-results.json) · [Regression coverage](REGRESSION_TEST_COVERAGE.md) · [Unresolved requirements](REMAINING_RISKS.md)
