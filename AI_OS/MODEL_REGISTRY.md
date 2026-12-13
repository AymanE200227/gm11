# UAAEOS — Model capability registry and routing

Version 0.1 · observed 2026-11-15 · Owner: capability owner. This is a human-readable snapshot and future schema. No model was invoked, switched or benchmarked for Stage 2.

## Observed interfaces

| Exact identifier | Source / scope | Advertised effort choices | Advertised default | Exercised here |
| --- | --- | --- | --- | --- |
| `gpt-6-astra` | Current host identity and child-tool metadata | low, medium, high, xhigh, max, ultra | low for child tool | Host label only; no child probe |
| `gpt-6.1-sol` | Child-tool metadata | low, medium, high, xhigh, max, ultra | low | No |
| `gpt-6.1-terra` | Child-tool metadata | low, medium, high, xhigh, max, ultra | low | No |
| `gpt-6-sol` | Child-tool metadata | low, medium, high, xhigh, max, ultra | medium | No |
| `gpt-6-luna` | Child-tool metadata | low, medium, high, xhigh, max | medium | No |
| `gpt-5.6-luna` | User config.toml default only | Unknown; configured effort medium | Unknown provider default | No; absent from this child list |

The host description calls Luna fast/affordable; this is advertised positioning, not measured price or quality. Input/output limits, account entitlements, modalities per child, token prices, actual billable usage and comparative benchmarks are UNKNOWN. Metadata advertises priority service tier, but the spawn schema exposes no tier argument. Record the distinction rather than inventing a setting.

Current delegation tools require explicit applicable delegation authorization; model override specifically requires the user to ask for a different model. Default is inherited parent. Role design alone does not meet those conditions. This stage launches no children.

No exposed tool changes the current parent model. CLI help supports a requested model/config for a separate invocation; that is not switching this chat, proof of access, or a way around host restrictions. Preserve host configuration; never overwrite it to implement routing.

## CapabilityObservation schema

Fields: `observation_id`, `provider_interface`, `exact_id`, `scope` (parent/child/new_cli_session), `observed_at`, `source_ref`, `source_hash`, `advertised` boolean, `configured` boolean, `authorization_ref` nullable, `exercised_evidence_ids`, `efforts`, `default_effort`, `modalities`, `tools`, `context_limit`, `output_limit`, `price` (currency/unit/source/time) or null, `confirmation_method`, `health` (unknown/healthy/degraded/obsolete), `expires_at` nullable. Each nullable capability retains its own evidence; a successful text call cannot prove vision support. Multiple observations coexist; configuration does not overwrite runtime observation.

Aliases live in a separate explicit map with author/approval/time. Do not silently map `GPT 5.6 Luna` to `gpt-6-luna`. `Light` is unsupported; `Extra High` may resolve to `xhigh` only after explicit mapping. Refresh current tool metadata before dispatch; use the last snapshot for offline planning with its stale status visible.

## Routing algorithm

1. Prefer deterministic code for exact transforms, validators, hashes and repeatable discovery. A script is not evidence of a model-cost saving until measured.
2. Determine required modalities/tools, scope, context, ambiguity, reversibility, impact, quality gates and budget. Filter unavailable, incompatible and unauthorized options.
3. Prefer current host/inherited model when no evidence justifies a new call. A cheap-model preference never grants override permission.
4. When explicitly permitted, rank only eligible configurations using accepted-workload observations: time to acceptance, failures/rework and measured charges. Unknown metrics remain unknown; avoid a fabricated aggregate score. With no benchmark, return a provisional recommendation and rationale, not a claim of optimality.
5. Reasoning preference: bounded extraction/documentation low or inherited; implementation/debugging medium where supported; unresolved architecture/security high where justified. These are proposals subject to observed support and authority. No automatic max/ultra escalation.
6. Allow at most one escalation per scoped task by default, with uncertainty, expected acceptance benefit and budget recorded. Retry and escalation are different counters.
7. If denied/missing/quota exhausted, choose an already authorized compatible fallback, otherwise serial current-host work or BLOCKED. Never silently widen permissions or degrade mandatory review.

`RoutePlan` fields: `task_id`, `requirements`, `candidate_observation_ids`, `selection_or_blocker`, `requested_model`, `requested_effort`, `control_scope`, `authorization_ref`, `rationale`, `budget`, `fallback_order`, `actual_model` nullable, `actual_effort` nullable, `confirmation_evidence_ids`. An accepted request is not actual-setting confirmation. Missing confirmation remains unconfirmed; ignored override is a reported discrepancy.

## Implementation and tests

Initial adapter reads exposed host observations supplied to the CLI; the CLI cannot call the in-chat tool object itself. Store a sanitized observed snapshot with source and timestamp. A later CLI/API adapter requires separate authorization, credential/reference handling and live tests.

AC-C fixtures cover valid/unknown IDs, alias rejection, unsupported efforts, ignored overrides, denied models and quota fallback. Mock responses validate policy only; successful permitted live dispatch is required before labeling a configuration exercised. No paid smoke call is necessary for document approval. Cost/latency evaluation belongs to [COST_AND_PERFORMANCE_PLAN.md](COST_AND_PERFORMANCE_PLAN.md).

Official research: [Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents.md) and [configuration basics](https://learn.chatgpt.com/docs/config-file/config-basic.md). Host-exposed schema and current restrictions take precedence over examples for another Codex surface.

## Stage 3 readback

The 2026-11-16 parent observation is `gpt-6.1-sol`. The five child IDs above were still advertised. The initialized store contains those six observations. The Stage 2 configured default in the table is historical. The parent observation and child advertisements are read with `route list`. The real child smoke test inherited settings and returned without attesting the exact applied model or effort. See [test results](TEST_RESULTS.md).
