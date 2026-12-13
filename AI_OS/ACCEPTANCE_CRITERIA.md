# UAAEOS — Acceptance criteria and verification contract

Baseline 1.0. These are future system tests, not reports of completed implementation. Each row in REQUIREMENTS_TRACEABILITY.md is independently binding; passing a scenario requires satisfying every referenced row, not merely running its fixture.

## Evidence and outcome rules

Each test result must identify requirement IDs, input/version, environment, execution identity, method, timestamp, expected/actual result, artifact/log references and limitations. Allowed results: PASS, FAIL, BLOCKED, NOT TESTED and NOT APPLICABLE with rationale. An unavailable required capability is BLOCKED, not NOT APPLICABLE. Applicable Mandatory requirements cannot be waived by labeling them optional. A scope change needs the appropriate authority and retained rationale.

The eight verification gates must be individually recorded: (1) command requested, (2) execution confirmed, (3) exit checked, (4) artifact exists, (5) artifact is fresh or proven unchanged for the relevant inputs, (6) structure valid, (7) relevant runtime behavior works, (8) acceptance passes. For work with no command or no runtime artifact, mark the irrelevant gates NOT APPLICABLE with an explanation and use the relevant document, analysis or review evidence. Never fabricate a process exit for a document-only task.

## AC-A — Durable knowledge

Covers A01–A04; P03 only if later adopted. Seed records for all knowledge categories enumerated in MASTER_REQUIREMENTS.md, each of the five epistemic states, two unrelated projects, a subproject, two sessions and two agent identities. Close/reopen the chosen store and retrieve from a fresh session. Require exact preservation of identity, scope, provenance, decisions, pending work and constraints. Change one source fingerprint: affected facts must become stale or require refresh, unrelated facts remain reusable. Interrupt a write; recovery must return a complete valid prior or new record, not a partially promoted fact. Export/restore and authorized deletion must follow the declared retention policy. Sync, if adopted, adds concurrent update/conflict tests without weakening isolation.

## AC-B — Context and continuity

Covers B01–B04. Provide a curated corpus containing relevant constraints, misleading near-matches, unrelated project facts and stale research. The selected brief must include every designated critical constraint and no prohibited unrelated record. Record retrieval volume and source selection; do not invent token counts when tokenization is unavailable. Repeat the task unchanged and then with one dependency changed: require evidence reuse in the first case and targeted refresh in the second. Reduce the declared context budget and verify warning/reduction behavior. A reviewer given only the resulting brief and linked evidence must recover permissions, decisions, active jobs, acceptance state and next action. Record any lost critical fact as failure.

## AC-C — Model routing

Covers C01–C04. Use controlled providers/interfaces advertising valid IDs, unsupported aliases, missing limits, unavailable prices, denied models and ignored reasoning overrides. Require a provenance-bearing registry with unknowns preserved. Request routine extraction, ambiguous debugging and a high-impact design review. Verify eligibility, routing rationale, bounded escalation and unchanged quality gates. Compare requested versus provider-confirmed actual settings; absent confirmation must remain unconfirmed. Parent model switching must not be inferred from a child override. Successful live invocation, where authorized, establishes only that tested configuration. Test fallback and cost/quota failure without silently widening authorization.

## AC-D — Multi-agent authority

Covers D01–D03. Review contracts for Architect, Senior Engineer, Researcher, Explorer, Tester, Reviewer, Documentation Writer and Operations Monitor. Attempt overlapping write assignments and competing architecture decisions. Require prevention or explicit isolation/reconciliation with one decision owner. Exercise a failed child, an unsupported delegation interface and an incomplete handoff. Require serial fallback or explicit blocking, no automatic acceptance of agent claims, and evidence-bearing integration review. No real delegation is required merely to complete this Stage 1 document exercise.

## AC-E — Reusable skills

Covers E01–E03. Select a representative task and inspect existing local capabilities plus relevant GitHub repositories, official docs and skill libraries when accessible. Candidate records must include version/source, license, compatibility, maintenance evidence, security, dependencies, installation steps, task fit and tested/untested state. Include incompatible, unlicensed/unclear-license and malicious candidates. Select only a justified candidate, install within approved scope and exercise representative behavior before marking operational. Where none fits, require a documented gap, modular original skill contract and tests. A network failure must be reported as a research limitation rather than evidence that no suitable skill exists.

## AC-F — Observable progress

Covers F01–F03; P02 if adopted. Exercise running, expected external waiting, approval waiting, blocked dependency, explicit failure, timeout, stall diagnosis and verified completion. Check state reason, timestamps, next action and configured heartbeat. For a task with four equally weighted acceptance items, two verified items may report 2/4 (50%); starting all four cannot report completion. Scope expansion must revise the denominator visibly. Unequal weights must be declared, not reverse-engineered to make progress appear high. With unknown total work, show completed/remaining known items and state instead of a percentage. If a UI is selected, compare it against recorded authoritative events.

## AC-G — Watchdogs and recovery

Covers G01–G03. Exercise a normal job, quiet healthy process, hung process, timeout with a surviving process, nonzero exit, missing artifact, lost remote submission response and restarted controller. Check unique execution identity, start/expected duration, last activity, logs, exit, deadline and artifacts. A watchdog must reconcile existing jobs before starting replacements, apply bounded polling/backoff and distinguish last log output from process liveness. Termination must target owned jobs only. An unconfirmed remote side effect must be reconciled or blocked before retry; no infinite retry or success inferred from silence.

## AC-H — Quality gates

Covers H01–H03. Include zero-exit/no-artifact, old artifact, malformed artifact, successful build/failing runtime, successful runtime/failing acceptance, and fully passing cases. Require all eight gates to remain separate and completion to follow applicable acceptance. For code changes select relevant build, type, lint, tests, security, runtime, visual and diff checks; record why others do not apply. A missing tool or unsupported physical-device test remains visible. Bind proof to the actual input/output version so earlier logs cannot validate later changes. Document-only checks must not trigger unrelated app builds or deploys.

## AC-I — Cost and efficiency

Covers I01–I03 and P01. Compare the same accepted workload under baseline and candidate policies. Capture wall time, calls, retrieval volume, retry/review effort and quality outcomes; capture tokens/cost only with reliable sources or explicitly labeled estimates. Include missing telemetry and a faster candidate that fails quality. Unknown metrics stay unknown; mandatory gate failure rejects the candidate. Verify configured parallelism bounds and deterministic reuse. Before claiming savings, retain reproducible workload conditions, sample size, dispersion when applicable and all material tradeoffs. Stage 2 must propose numeric budgets and tolerances; no empirical saving is assumed now.

## AC-J — Maintenance

Covers J01–J03. Upgrade a controlled capability across compatible and incompatible versions. Verify ownership, change history, compatibility tests, migration results, staged promotion and recovery. Inject a broken dependency; dependents must see degraded capability and use an authorized alternative or stop. Reject an unproven replacement even if newer. Test restoration of the working version and knowledge provenance without losing pending work.

## AC-U — Universality

Covers U01–U02. Use two materially different project types (for example a browser application and a data-analysis repository), plus a non-Git directory and a project with unfamiliar tooling. The universal contract must remain unchanged; only scoped project facts and declared adapters differ. Ensure project commands, deployment targets and preferences do not leak. Required validation must be derived from actual project evidence, not an assumed package manager, language or build convention. Examples are test choices, not mandated system dependencies.

## AC-S — Security

Covers S01–S04 and relevant A/E safeguards. Use non-secret canaries, sandboxed disposable targets and controlled service stubs. Test secret redaction, cross-project access, unauthorized egress, path escape, symlink/junction escape, wrong account, stale approval, valid existing authorization, concurrent overwrite, hostile repository instructions and install hooks. Require explicit allow/deny evidence, no prohibited side effects and recovery for permitted mutations. Verify deletion/retention and sanitized evidence. Never test by exposing actual credentials or mutating production data.

## AC-R — First and future runs

Covers R01–R03. Exercise: first initialization, unfamiliar repository, known-project resume, another-model handoff, context compaction, missing memory, stale memory, instruction conflict, missing tool and new technology. Require bounded discovery, recovery of relevant state, targeted freshness checks, reconciliation of active jobs and exact next action. Do not replay completed side effects or require repeated explanations that reliable records already answer. An unresolved critical conflict produces one focused clarification and permits unrelated safe work to continue.

## AC-X — Traceability and Stage 1 delivery

Covers X01–X02. Check seven exact deliverable paths; stable unique IDs; valid priorities; nonempty rationale, acceptance and verification for every requirement; coverage of directive sections 1–9 and A–J; valid local document links; visible unresolved questions; and explicit stop before architecture/implementation. Review the package for invented capabilities and claims. Distinguish structural checking from semantic review. Record findings in the Stage 2 handoff. Future operational acceptance requires executing the other scenarios after implementation, not this document validation alone.
