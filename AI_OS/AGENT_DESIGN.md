# UAAEOS — Specialist responsibilities and communication

Version 0.1 · 2026-11-15 · Owner: coordinator. Eight roles are required responsibilities, not eight concurrent processes. Default implementation is serial in the current host. Delegation requires actual host support and applicable explicit authorization.

## Roles and authority

All model preferences below mean an eligible, authorized, benchmarked configuration; until then inherit the current model. Role names never select a model automatically. Effort labels are preferences only and must pass [MODEL_REGISTRY.md](MODEL_REGISTRY.md).

| Role | Responsibility / return | Allowed decisions | Forbidden decisions | Model/effort preference |
| --- | --- | --- | --- | --- |
| Architect | Requirement mapping, interfaces, alternatives and decisions | Propose architecture within scope | Self-approve material architecture changes or deployment | Strong verified reasoning; high for unresolved high-impact design |
| Senior Engineer | Implement approved contracts, focused tests, changed-file list | Routine implementation choices within assigned files | Rewrite unrelated architecture, change requirements | Verified coding model; medium, escalate with evidence |
| Researcher | Official/local candidate evaluation with provenance/license | Compare and recommend | Install unreviewed code, transmit private data, invent source claims | Suitable research model; low/medium |
| Explorer | Map source/data/control flow and existing constraints | Read scoped resources | Mutate working code or production data | Suitable extraction model; low/inherited |
| Tester | Execute planned fixtures and record actual outcomes | Select concrete cases within criteria | Waive failures, deploy, modify implementation without ownership | Deterministic runner first; medium for diagnosis |
| Reviewer | Assess patch, security, evidence and acceptance | Reject insufficient evidence; propose corrections | Treat own assertion as acceptance or silently waive gates | Independently capable reviewer; medium/high by risk |
| Documentation Writer | Update records/handoff from evidence | Clarify wording without changing contract | Promote assumptions, invent completion, alter product scope | Suitable bounded writing model; low/inherited |
| Operations Monitor | Observe owned jobs, deadlines and status | Apply approved timeout/recovery policy | Kill unrelated processes, retry ambiguous side effects | Script first; inherited model only for anomaly diagnosis |

One coordinator owns integration and the requirement ledger. User/project owner retains approval decisions. High-risk work should receive separate review where available/authorized; serial self-review is explicitly labeled, not called independent certification.

## Delegation v1

Input: `delegation_id`, `task_id`, objective, acceptance IDs, source references/hashes, context brief, allowed tools, exact read/write resources, excluded resources, authorization refs, model/effort request, budgets, deadline/heartbeat, return contract and coordinator identity.

Output: `delegation_id`, actual/unconfirmed model settings, status, summary, changed paths and before/after hashes, evidence IDs/commands/results, unresolved items, limitations, next action and ownership release request. A returned message is a claim awaiting coordinator review. Failed or incomplete child output is retained as evidence, not silently retried or marked complete.

Use bounded prompts rather than forked full history unless dependencies justify it. Do not dispatch the immediate critical-path blocker and then idle or redo the same work. Independent read-only exploration or disjoint implementation can run alongside meaningful coordinator work.

## Write coordination

Resolve canonical paths including junctions and case behavior. Acquire all write leases in one transaction in sorted order; deny overlap with active owners. Use task/agent ID plus lease generation, not PID alone. A lease expiry is reason to reconcile owner status, not permission to overwrite a still-running worker. Renew while owned work is active; block stale generation writes.

Because arbitrary host file tools cannot be intercepted by the Python store, leases are cooperative coordination, not OS enforcement. Default only one writer. For actual parallel edits, require host-supported isolated workspaces and reviewed merge, or disjoint enforced scope. Root Game11 is non-Git: do not invent worktrees or initialize Git; preserve originals and hash-check before applying edits. Shared schemas, architecture docs and dependency files stay coordinator-owned and sequential.

Before integration: verify allowed paths, compare input hashes, inspect changes, run applicable gates, resolve conflicting decisions with owner, then update records and release leases. Unexpected external edits cause CONFLICT and re-review. No auto-merge by newest timestamp.

## Limits and degraded operation

Default zero child agents; up to two when explicit delegation is authorized and useful. A requested different model needs the host's required explicit override authorization. Unavailable tools, failed child or budget exhaustion falls back to serial work if safe; otherwise precise blocker. Do not create user-owned Codex chats as hidden workers, and do not create recurring automations to monitor a single task.

AC-D cases: role authority review, overlapping paths, junction aliases, expired-live lease, failed child, incomplete return, ignored model override and absent delegation tools. AC-S verifies a malicious returned instruction cannot expand coordinator authority. All are planned, not executed by this design stage.
