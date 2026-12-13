# UAAEOS — Stage 3 implementation plan

Version 0.1 · 2026-11-15 · Owner: coordinator. All milestones are PENDING APPROVAL / NOT IMPLEMENTED. Estimates are planning ranges for focused engineering effort, not elapsed-time promises or measured productivity. Reuse working host capabilities and preserve Game11.

## Dependency order and ownership

M1 → M2 → M3/M4 → M5 → M6. M3 and M4 can be developed in parallel only with authorized delegation, stable M2 interfaces and disjoint files; otherwise run serially. One coordinator owns schemas, migration/contract versions and shared docs. Independent read-only research/tests can run in parallel; schema changes, migrations, promotions, integration and live external writes remain sequential.

Global implementation boundary: future files only under `AI_OS/runtime/`, `AI_OS/tests/`, scoped `AI_OS/output/`, and explicitly initialized external state. No changes to Game11 source, Android, release files, `.agents/system/`, host settings or global skills without a new task need and authority. Application deployment is not part of this plan.

## M1 — Contracts, discovery and safe entry point

- Requirements: U01/U02, R01, S01–S04 base controls, X01/X02 stage/traceability handling.
- Files/components: C01/C06/C10; `runtime/uaaeos/{__init__,__main__,core,policy}.py`; `tests/test_discovery_policy.py`. Keep implementation small; no dependency manifest unless actually required.
- Dependencies: Stage 3 approval, Python 3.13 compatibility already probed, read-only current instructions/tool metadata refresh.
- Approach: versioned JSON envelope, stable errors, read-only inspect, canonical project identity, explicit state-root proposal, schema validators, action authorization/redaction helpers. No auto-installs or Git initialization.
- Tests: non-Git/missing tool/current policy vs config, path escape and pure authorization cases; help/inspect must not create state or alter project files. Syntax/import checks.
- Risks: confusing configured defaults with effective host settings; accidentally reading secrets or writing during discovery.
- Effort: 0.5–1 engineering day.
- Completion evidence: fresh command results + before/after fixture hashes, test report tied to source; scoped JSON observations with unknowns.
- Rollback: remove only newly created owned implementation fixtures or restore their saved versions; no user settings/state to revert.

## M2 — Durable scoped memory and migration foundation

- Requirements: A01–A04, S01/S04, U01, J01 migration foundation.
- Files/components: C02 with C06; `memory.py`, `test_memory.py`, `test_memory_recovery.py`; first versioned schema embedded in module until more than one migration warrants a directory.
- Dependencies: M1 action/scope contracts; approved state location/retention default.
- Approach: short SQLite transactions, FK/CAS revisions, scoped queries, dependency invalidation, backup/export/import and authorized purge/deletion ledger. Initialize real state only when authorized; tests use temp roots.
- Tests: fresh-process persistence across every category/state/scope, killed transaction, corruption/restore, collision, old schema/new schema refusal, backup deletion/resurrection prevention.
- Risks: accidental cross-project retrieval; retaining deleted sensitive data; migration losing pending work.
- Effort: 1–2 engineering days.
- Completion evidence: AC-A and applicable AC-S case report, validated backup/export round-trip, no fixture data outside disposable roots.
- Rollback: pre-migration backup verified in a separate candidate; preserve failing DB; restore only with schema/reference/deletion validation. No direct edits to Codex memory DB.

## M3 — Context and honest routing

- Requirements: B01–B04, C01–C04, R02/R03, I02 foundation.
- Files/components: C03/C04; `context.py`, `capabilities.py`, `test_context.py`, `test_routing.py`.
- Dependencies: M2 revisioned records; current exposed host metadata; authority from M1.
- Approach: deterministic bounded retrieval, derived briefs, exact-ID registry, route proposals and requested/actual distinction. Host-mediated dispatch stays outside CLI unless a separately tested adapter is authorized.
- Tests: curated relevance/critical-fact oracle, budget overload, changed-source reuse, blind handoff, denied/ignored model override, missing quota/price and safe fallback stubs.
- Risks: token budget mistaken for host capacity; speculative model identity promoted to actual; loss of critical constraints during summary.
- Effort: 1–1.5 engineering days.
- Completion evidence: AC-B/AC-C reports with every critical fact retained and no cross-project records; mocks clearly labeled. Live configuration exercised status remains false until a real authorized invocation.
- Rollback: retain previous brief/registry revisions; policy version rollback; no parent/global model configuration changes.

## M4 — Execution, progress and eight-gate verification

- Requirements: F01–F03, G01–G03, H01–H03, S02/S04; R02 job reconciliation.
- Files/components: C07/C08/C09; `execution.py`, `verification.py`, initial `metrics.py`; `platform_windows.py` only if local containment needed; execution/ownership/verification test files.
- Dependencies: M2 transaction/reservation contract and M1 authority. M3 can proceed independently against frozen contracts.
- Approach: host-session observations first, on-demand owned supervisor when needed, dedup reservation, bounded logs/polls/retries, distinct task/job states, input-bound evidence and completion policy. Never create a persistent monitoring service.
- Tests: quiet healthy vs true stall, timeout/survivor/nonzero, restarted controller, lost remote response, simultaneous duplicate reservation, reused PID/unrelated sentinel, eight-gate negative matrix, all progress states.
- Risks: highest-risk milestone: crash/submission gap, orphan descendants, incorrect kill target, pipes deadlock, stale output accepted.
- Effort: 1.5–3 engineering days; platform containment findings may require a documented adjustment.
- Completion evidence: AC-F/AC-G/AC-H and process security reports, actual Windows descendant tests if that adapter is promoted. Unavailable containment stays constrained/blocked, not silently passed.
- Rollback: reconcile/stop only owned fixtures, restore previous implementation; retain job reservations/history for unknown outcomes. Never delete evidence to make retries possible.

## M5 — Skills, specialists and maintenance

- Requirements: D01–D03, E01–E03, J01–J03, S03/S04.
- Files/components: C05, capability lifecycle extension; `coordination.py`, `test_coordination.py`, `test_skills.py`.
- Dependencies: M2 records, M3 capabilities, M4 execution/evidence, existing local skill format.
- Approach: role/delegation contracts, cooperative leases, staged skill records, pinned source/license evaluation, tested promotion/rollback. Use a small original synthetic fixture skill to test missing-capability authoring without installing globally; actual useful skill creation still requires a real gap.
- Tests: overlapping/disjoint scopes, expired-live lease, malicious child/skill, unclear license, failed upgrade, serial fallback and verified rollback; isolated smoke case before operational status.
- Risks: treating staged code as trusted; calling roles model identities; hidden concurrent writes; deprecated catalog source.
- Effort: 1–1.5 engineering days.
- Completion evidence: AC-D/AC-E/AC-J case reports, candidate record completeness and retained working version. Real delegation remains separately authorized and tested; fixtures prove contracts only.
- Rollback: restore staged previous version; release only reconciled leases; retain provenance and failed-promotion evidence. No broad uninstall/global settings reset.

## M6 — Integrated workflow, measurement and handoff

- Requirements: I01–I03, P01; full U01/U02, S01–S04, R01–R03, X01/X02 reconciliation; regress all mandatory scenarios.
- Files/components: C01–C10 integration; `test_end_to_end.py`, completed metrics tests, fixture definitions under tests and concise evidence under `AI_OS/output/`; update implementation handoff/status.
- Dependencies: M1–M5 acceptance, two dissimilar fixtures, explicit execution/retention budgets.
- Approach: first run → scoped task → evidence → close process → resume in fresh process/brief → changed input → targeted recheck; compare equivalent baseline/candidate deterministic workloads. No Game11 production launch required.
- Tests: all 14 AC families, unknown telemetry, missing tool/new technology, faster-but-failing policy, five-repeat timing protocol and one 10-minute bounded supervisor fixture with active status reporting.
- Risks: testing only mocks, stale report reused after changes, claiming provider/device/production behavior from local evidence.
- Effort: 1–2 engineering days.
- Completion evidence: every one of 44 Mandatory rows reconciled with actual evidence or explicit blocker, P01 report, remaining optional/deferred items preserved, concise tested commands for future agents.
- Rollback: reject candidate policy on quality/security regression; restore last tested runtime/schema using verified backup; retain acceptance and failure history. No cloud publish step.

## Completion and scope rules

No full-system completion until applicable Mandatory acceptance passes. A fallback allowed by Stage 1 can satisfy a requirement with evidence, but missing mandated functionality remains BLOCKED/NOT TESTED. P02 graphical UI and P03 team sync remain outside initial implementation; no mandatory row is transferred into those categories. Do not keep requesting permission for routine reversible steps once Stage 3 is authorized; ask only for a genuinely new material decision or authority boundary.
