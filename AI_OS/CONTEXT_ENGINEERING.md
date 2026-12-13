# UAAEOS — Context engineering and resumption

Version 0.1 · 2026-11-15 · Owner: coordinator. Proposed deterministic context builder; no automatic host compaction or hidden transcript access.

## Loading order

1. Governing host/user instructions and applicable project instructions. Resolve priority before consulting memory; memory never grants additional authority.
2. Current task brief with requirement IDs, scope, authorization and exact next action.
3. Relevant current project profile, decisions, active jobs, critical issues and acceptance evidence.
4. Only the source excerpts, skill sections or research needed for the next action. Inspect source changes before reusing a fact.

First/unfamiliar run performs bounded read-only discovery: canonical root, nested instructions, Git availability/status if applicable, manifests/scripts, relevant docs and available tools. Do not scan credentials, all drives or full chat histories by default. Record missing commands instead of inventing a stack. Register minimal project knowledge only after authorized initialization.

Known run compares instruction/source fingerprints, reloads the latest brief and reconciles active reservations before starting work. Another model and a compacted session follow exactly the same contract. A missing/corrupt brief is reconstructed from accepted requirement state, decisions, events and evidence; mark reconstruction gaps and do not manufacture the old next step.

## TaskBrief v1

Required fields: `task_id`, `project_id`, `revision`, `objective`, `scope`, `exclusions`, `instruction_refs_and_hashes`, `authorization_refs`, `acceptance_ids_and_statuses`, `decisions_with_rationale_refs`, `affected_resources`, `owners_and_leases`, `active_job_ids_and_observed_states`, `completed_evidence_ids`, `unresolved_questions`, `blockers`, `next_action`, `source_refs`, `generated_at`, `freshness`, `omissions`, `byte_count`, `token_count_or_null`.

The brief is a derived, versioned view over authoritative records, not a second mutable source of truth. Record the revisions used. Critical fields are mandatory even when empty. Handoffs include the minimal command or action context needed to resume and distinguish executed checks from suggested commands.

## Bounded selection and summaries

Default assembled context budget: 48 KiB UTF-8, excluding host instructions the utility cannot measure. Allocate up to 12 KiB brief, 24 KiB retrieved evidence/excerpts and 12 KiB current plan/results. This is an operational proposal, not a model token limit. Record bytes/chars; tokens remain null unless a compatible tokenizer/provider reports them. Warn at 80% of this local budget. With a known host limit, also reserve explicit response/tool headroom; do not estimate a universal chars-to-tokens conversion.

Select critical constraints, authority, pending jobs and next action first. Rank optional material by exact requirement/resource overlap, freshness and relevance. Stable IDs break ties for reproducibility. Emit selected references and omission reasons. If critical content alone exceeds budget, return `context_budget_exceeded` and a targeted expansion request; do not silently discard it. Expand with a recorded reason or split the task. Never trigger host compaction by pretending this local limit is host capacity.

Summaries preserve decisions, reasons, constraints, failures, evidence, unknowns and next action. Compress repeated narrative and logs, not acceptance obligations. All claims link to records/source excerpts. A lossy summary lists omitted detail and retrieval pointers; missing linked evidence downgrades its claims. A blind reviewer must recover all designated critical facts from the brief and bounded links.

## Reuse and cache keys

Research cache key includes normalized question, project/scope, source identities/revisions, relevant tool versions, policy version and relevant constraints. Store retrieved evidence with observation time and invalidation rules. Reuse only after checking applicable fingerprints; remote mutable facts require fresh verification before consequential use. A failed network refresh yields stale/unknown, not a new verified fact. Cache hits must count avoided duplicate work but cannot claim saved model tokens without a baseline.

Context output is regenerated if a source, authorization, task revision or active job changes. A cache is an optimization: invalidation failure must never make stale authority effective. Cross-project reuse requires explicit sanitized universal promotion, not similar text.

## Recovery cases

| Case | Required action |
| --- | --- |
| Missing memory | Read source/authoritative instructions, rebuild minimal records, expose lost history |
| Stale fact | Refresh only the affected dependency chain; retain old rationale |
| Conflicting memory/instruction | Obey higher-priority instruction, mark conflict, ask only if critical unresolved decision blocks work |
| Missing tool | Use compatible already-authorized alternative or precise BLOCKED status |
| New technology | Task-driven local/official research; update project adapter, not universal assumptions |
| Running/unknown prior job | Reconcile identity and outcome; no duplicate submission |
| Context loss | Reload compact brief and source hashes; verify next action before continuing |

AC-B and AC-R fixture corpus includes misleading near-matches, unrelated projects, missing links, a changed dependency, reduced budgets and a blind handoff. Pass requires every critical fact and zero forbidden-scope records, not a subjective summary-quality score.

Codex supplies its own context/memory mechanisms. Official [tasks and memory guidance](https://learn.chatgpt.com/docs/dots/tasks-and-memory.md) describes a particular host surface; it is not evidence of API access to local Codex internals. UAAEOS uses sanctioned file/tool interfaces only.
