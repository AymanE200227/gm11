# UAAEOS — Component and requirement registry

Version 0.1 · 2026-11-15 · Owner: architect. All components below are PROPOSED; existing host primitives are reused where indicated. Future file paths are design contracts, not files claimed to exist. Preserve the 47 Stage 1 IDs in [REQUIREMENTS_TRACEABILITY.md](REQUIREMENTS_TRACEABILITY.md).

## Components and ownership

Future Python package root: `AI_OS/runtime/uaaeos/`. Tests: `AI_OS/tests/`. Do not add an HTTP API or copy project code into the package. Modules may share a file while small; logical interfaces below remain stable.

| Component | Proposed files | Responsibility / public contract | Dependencies and owner |
| --- | --- | --- | --- |
| C01 Core/discovery | `__main__.py`, `core.py` | `inspect`, project registration, requirements, versioned JSON envelope, safe capability observations | Standard library; coordinator |
| C02 Memory | `memory.py` | `put(record,expected_revision)`, scoped `query`, dependency invalidation, export/restore/delete | sqlite3, C06; memory owner |
| C03 Context | `context.py` | `brief(task_id,budget)`, known-answer retrieval, handoff, resume reconciliation | C01/C02/C07; coordinator |
| C04 Capabilities/routing | `capabilities.py` | observation merge; `plan_route(task,observations,policy)` returns proposal or blocker, never a fake invocation | C02/C06; capability owner |
| C05 Skills/agents | `coordination.py` | candidate lifecycle, role contracts, exclusive resource leases, delegated task/result validation | C02/C04/C06; coordinator |
| C06 Policy | `policy.py` | `authorize(action,scope,host_policy,evidence)`, canonical path checks, redaction, safe command construction | Host boundary; security reviewer |
| C07 Execution | `execution.py`, `platform_windows.py` if needed | reserve, start, observe, reconcile and terminate owned jobs; host-session adapter and optional local supervisor | C02/C06; operations owner |
| C08 Evidence | `verification.py` | eight gates, requirement reconciliation, artifact/input fingerprints, completion decisions | C02/C07; tester/reviewer |
| C09 Metrics | `metrics.py` | status/progress, bounded timing/call counters, benchmark results, regression decisions | C02/C08; operations owner |
| C10 Project adapters | data-only profile records; adapter functions in `core.py` initially | observed commands, sources, repository status and target references; no universal npm/Gradle assumptions | C01/C06/C08; project owner |

Maintenance is a lifecycle across C01–C10, not another daemon. Every promoted component records contract version, owner, source revision/hash, compatibility test IDs and rollback reference.

## Shared contracts

JSON envelope: `schema_version:1`, `request_id` UUID, `project_id` UUID or null for explicit universal inspection, `status`, `data`, `evidence_ids`, `limitations`, `next_action`. UTC RFC3339 timestamps; monotonic clocks only for local durations. Null means unknown, never zero. Errors have stable `code`, safe message and retryability. Proposed CLI exits: 0 operation succeeded, 2 invalid request, 3 blocked/authorization/capability unavailable, 4 failed verification, 5 timeout, 6 conflict. Task completion is separate from exit 0.

`Record`, `TaskBrief`, `CapabilityObservation`, `RoutePlan`, `Delegation`, `Job`, `Evidence`, and `Metric` payloads are specified in their corresponding design documents. Contract revisions use tested migrations; consumers reject a newer unsupported schema without mutating it.

## Complete traceability

Each row lists primary accountable components, milestone and acceptance family. Design coverage is not runtime PASS. M1–M6 are defined in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md). No Mandatory row is deferred.

| ID | Priority | Components | Milestone | Acceptance |
| --- | --- | --- | --- | --- |
| A01 | Mandatory | C02, C10 | M2 | AC-A |
| A02 | Mandatory | C02, C08 | M2 | AC-A |
| A03 | Mandatory | C02, C03 | M2 | AC-A |
| A04 | Mandatory | C02, C06 | M2 | AC-A, AC-S |
| B01 | Mandatory | C03 | M3 | AC-B |
| B02 | Mandatory | C03, C05 | M3 | AC-B |
| B03 | Mandatory | C02, C03 | M3 | AC-B |
| B04 | Mandatory | C03, C09 | M3 | AC-B |
| C01 | Mandatory | C01, C04 | M3 | AC-C |
| C02 | Mandatory | C04, C09 | M3 | AC-C, AC-I |
| C03 | Mandatory | C04 | M3 | AC-C |
| C04 | Mandatory | C04, C06 | M3 | AC-C |
| D01 | Mandatory | C05, C06 | M5 | AC-D |
| D02 | Mandatory | C05, C06 | M5 | AC-D |
| D03 | Mandatory | C05, C08 | M5 | AC-D |
| E01 | Mandatory | C05, C04 | M5 | AC-E |
| E02 | Mandatory | C05, C06, C08 | M5 | AC-E, AC-S |
| E03 | Mandatory | C05, C08 | M5 | AC-E |
| F01 | Mandatory | C07, C09 | M4 | AC-F |
| F02 | Mandatory | C08, C09 | M4 | AC-F |
| F03 | Mandatory | C07, C09 | M4 | AC-F |
| G01 | Mandatory | C07 | M4 | AC-G |
| G02 | Mandatory | C07, C06 | M4 | AC-G |
| G03 | Mandatory | C07, C02 | M4 | AC-G |
| H01 | Mandatory | C08 | M4 | AC-H |
| H02 | Mandatory | C08, C10 | M4 | AC-H |
| H03 | Mandatory | C08, C02 | M4 | AC-H |
| I01 | Mandatory | C09 | M6 | AC-I |
| I02 | Mandatory | C03, C07, C09 | M6 | AC-I |
| I03 | Mandatory | C08, C09 | M6 | AC-I |
| J01 | Mandatory | C01, C02, C05 | M5 | AC-J |
| J02 | Mandatory | C04, C05 | M5 | AC-J |
| J03 | Mandatory | C05, C08 | M5 | AC-J |
| U01 | Mandatory | C01, C02, C10 | M1, M6 | AC-U |
| U02 | Mandatory | C01, C10 | M1, M6 | AC-U |
| S01 | Mandatory | C06, C02 | M1, M2, M6 | AC-S |
| S02 | Mandatory | C06 | M1, M6 | AC-S |
| S03 | Mandatory | C06, C05 | M1, M5, M6 | AC-S |
| S04 | Mandatory | C06, C07 | M1, M4, M6 | AC-S |
| R01 | Mandatory | C01, C03 | M1, M6 | AC-R |
| R02 | Mandatory | C02, C03, C07 | M3, M6 | AC-R |
| R03 | Mandatory | C01, C03, C04 | M3, M6 | AC-R |
| X01 | Mandatory | C01, C08 | M1, M6 | AC-X |
| X02 | Mandatory | C01, C08 | M1, M6 | AC-X |
| P01 | Important | C09 | M6 | AC-I |
| P02 | Optional | C09 | Outside initial implementation | AC-F if selected |
| P03 | Deferred | C02, C06 | Outside initial implementation | AC-A, AC-S before adoption |

X02's seven-file Stage 1 delivery already has document evidence. Its Stage 1 stop was subsequently advanced by the user's Stage 2 request; Stage 2 now stops at its own approval boundary. Never reinterpret that historical stop as permission to implement Stage 3.

Acceptance evidence is keyed by requirement plus scenario/case. Multi-component rows require all relevant cases, not only the primary owner's unit tests. Final reconciliation must preserve FAIL/BLOCKED/NOT TESTED rows.
