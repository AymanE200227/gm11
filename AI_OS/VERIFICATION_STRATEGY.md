# UAAEOS — Verification strategy

Version 0.1 · 2026-11-15 · Owner: tester/reviewer. Stage 1 [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md) remains binding. Planned tests below do not mean operational acceptance has passed.

## Evidence gates and completion

| Gate | Required evidence | Common rejection |
| --- | --- | --- |
| 1 Requested | Task/requirement and action specification | Treating a plan as execution |
| 2 Executed | Host receipt, process/session/provider identity | Tool call submitted but not confirmed |
| 3 Exit checked | Actual terminal result or explicit unknown | Ignoring surviving process/nonzero exit |
| 4 Artifact exists | Expected output identified/read | Exit 0 without output |
| 5 Artifact fresh | Input/output hashes, invocation/version binding or proof unchanged | Earlier artifact/log used for later changes |
| 6 Structure valid | Schema/parser/format assertions | File exists but unusable |
| 7 Runtime works | Relevant behavior exercised under declared environment | Build used as runtime proof |
| 8 Acceptance passes | Requirement-specific expected/actual checks, reviewed limitations | A working subset presented as complete |

Each gate stores PASS/FAIL/BLOCKED/NOT TESTED/NOT APPLICABLE plus evidence/rationale. A genuinely irrelevant gate can be N/A; a missing required tool is BLOCKED. Documents need content/link/coverage review, not invented process or gameplay evidence. A subprocess finishing can leave task state running while verification remains.

`Evidence` fields: UUID, task/job/attempt, requirement IDs, scenario/case, gate, expected/actual, result, UTC, method/command, implementation version/hash, input/output hashes, environment/viewport where relevant, sanitized logs/artifacts, reviewer, limitations. Revalidate evidence dependencies after changes. Do not permit completion with stale or missing applicable mandatory gates.

## Planned test inventory

Use `unittest`, `tempfile`, `sqlite3`, controlled subprocesses, fake clocks/providers and fresh processes. No pytest or browser dependency is required for core tests. Unit tests use mocked boundaries; integration tests exercise real local storage/processes. Live provider/browser tests are separate and labeled.

| Suite / proposed file under AI_OS/tests | Cases and oracle | Stage 1 criteria |
| --- | --- | --- |
| `test_discovery_policy.py` | Non-Git root, missing manifest/tool, version observations, current policy vs configured defaults; no mutation on inspect | AC-U, AC-R, AC-S |
| `test_memory.py` | Every knowledge category/state/scope, fresh-process restart, CAS conflict, interrupt atomic write, targeted dependency invalidation | AC-A |
| `test_memory_recovery.py` | Corrupt backup/store, export collision, migration rollback, deletion ledger and forbidden resurrection | AC-A, AC-S, AC-J |
| `test_context.py` | Known-answer corpus, critical-fact completeness, no cross-project leakage, reuse vs changed source, reduced budget, missing source, blind handoff | AC-B, AC-R |
| `test_routing.py` | Exact IDs, unknown metrics, denied/ignored overrides, aliases, unsupported effort, parent/child boundary, bounded escalation | AC-C, AC-I |
| `test_coordination.py` | Eight roles, disjoint/overlapping writes, stale-live lease, failed child, incomplete evidence, serial fallback | AC-D, AC-S |
| `test_skills.py` | Pinned compatible candidate, unclear license, malicious hook/instruction, missing capability/original skill contract, staged upgrade rollback | AC-E, AC-J |
| `test_execution.py` | Normal, quiet, promised-progress stall, timeout/surviving child, nonzero, missing artifact, coordinator crash, duplicate reservation, unknown remote response | AC-G |
| `test_windows_ownership.py` | PID creation mismatch, spawn descendants, containment failure, correct owned cancellation, unrelated sentinel survives | AC-G, AC-S; conditional real Windows adapter |
| `test_verification_metrics.py` | Eight-gate matrix, stale artifact, scope-expanded denominator, missing telemetry, all eight states, heartbeat, faster-but-failing candidate | AC-F, AC-H, AC-I |
| `test_end_to_end.py` | Two dissimilar projects plus missing tool/new tech; first/run/resume/handoff/compaction; complete requirement reconciliation | AC-U, AC-R, AC-X |

Fixtures are synthetic and minimal: a small Node browser-project descriptor with test command and a Python CSV-report project with an output schema, plus a non-Git directory and deliberately unavailable command. They do not import Game11 credentials or launch its production database. A real affected web feature would additionally require its existing browser QA; this utility's document stage does not modify one.

Windows junction tests may require host permission. If fixture creation is denied, report BLOCKED for that platform case, not PASS. Mock process-tree tests do not replace real containment proof. Tests for external provider response ambiguity use stubs; no real deployment/write is needed.

## Test applicability and evidence retention

For each change plan state applicability of unit/integration tests, build, lint, type checking, security, runtime, visual and diff checks. Python syntax/import validation applies; no invented root lint/typecheck command. Gitless work records changed paths and before/after hashes. Visual checks are N/A for a CLI-only change unless a UI is introduced. User-visible state/error text should still be inspected.

Use `AI_OS/output/` or an approved external evidence directory only after implementation begins; fixtures stay disposable. Persist concise test reports with environment and source hashes; omit raw secrets. Failures remain in the final ledger. Device, external-auth and cloud acceptance are never inferred from desktop/local tests.

## Stage 2 gate

Check 14 new document paths, unchanged seven-file Stage 1 hashes, unique 47-row mapping with matching priorities, all 44 Mandatory mappings, valid component/milestone/AC references, local document links and UTF-8. Review architecture coverage against A–J plus U/S/R/X, tradeoffs, risks, budget proposals and source evidence. No need to run Game11 build/test/deployment scripts for documentation-only work.

Stage 2 compatibility probes: Python/SQLite basic disk persistence, rollback, backup/reopen and direct subprocess timeout passed in temporary fixtures. No UAAEOS unit/integration suite exists yet. Package validation results belong in [Stage 3 handoff](HANDOFFS/STAGE_3_IMPLEMENTATION.md), separate from the future AC suite statuses.

## Acceptance threshold

All applicable Mandatory cases must pass before claiming the implemented system meets Stage 1. P01 benchmark definition/results are reported separately; P02/P03 retain original priorities. Missing capability may be handled through an acceptance-permitted fallback with evidence, but a blocker cannot be relabeled optional. Author review is explicitly distinguished from independent review.
