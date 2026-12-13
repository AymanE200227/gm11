# UAAEOS — Master requirements

Stage: 1. Baseline: 1.0. Date: 2026-11-15. Status: requirements proposal delivered for architecture input; no architecture or implementation approval implied.

## Purpose and boundaries

UAAEOS is a reusable AI Engineering Operations System: a coordinated set of operating contracts and capabilities for engineering work across projects, repositories, technologies, sessions, models, tools and agents. It is not a replacement for the host operating system. Its purpose is to reduce repeated explanation, rediscovery, forgotten constraints, conflicting edits and unverified completion while improving total cost, elapsed time, context efficiency, reliability and engineering quality together.

The immediate deliverable is this seven-document requirements package. Stage 1 must not create a runtime, model router, agent process, watchdog service, skill installation or storage migration. Existing project infrastructure remains intact. Storage technology, deployment topology, protocols and implementation language are Stage 2 decisions.

## Authority and interpretation

The user's attached Stage 1 directive is the scope authority. MUST denotes an acceptance obligation, not a claim of current implementation. All normative requirements have stable IDs in [REQUIREMENTS_TRACEABILITY.md](REQUIREMENTS_TRACEABILITY.md). Priority has four values: Mandatory (cannot be omitted from system acceptance), Important (planned, with explicit omission rationale if postponed), Optional (valuable only when justified), Deferred (retained outside the first implementation baseline). Deferring a Mandatory requirement requires an explicit scope change, not a status edit.

The traceability table defines individual pass criteria. [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md) defines test scenarios and evidence rules. [SECURITY_REQUIREMENTS.md](SECURITY_REQUIREMENTS.md) refines security obligations. [SYSTEM_PRINCIPLES.md](SYSTEM_PRINCIPLES.md) governs tradeoffs. [GLOSSARY.md](GLOSSARY.md) fixes terminology. [Stage 2 handoff](HANDOFFS/STAGE_2_ARCHITECTURE.md) records the next authorized decision point.

## Required outcomes and workstreams

| Workstream | Required outcome | Dependencies |
| --- | --- | --- |
| A — Memory | Durable, scoped records for projects/subprojects, sessions, models/agents, decisions, architecture, dependencies, completed/pending work, bugs, limitations, discoveries, reusable solutions and user constraints | Identity, provenance, security |
| B — Context | Relevant context only; compact authoritative task briefs, preserved decisions, overload detection and handoffs without unnecessary compaction | A and task acceptance criteria |
| C — Routing | Discover actual model IDs, supported reasoning levels, limits and configuration; select eligible options with honest confirmation and measured benefit | Host capability discovery, security, I |
| D — Agents | Specialists with bounded authority, exclusive write ownership, explicit delegation and evidence-bearing handoffs | B, C, G |
| E — Skills | Discover, investigate, evaluate, install, create and test reusable capabilities only where useful | Security, compatibility and task scope |
| F/G — Execution | Visible states and monitored commands/jobs with bounded recovery, duplicate prevention and honest progress | Host process/tool capabilities |
| H — Verification | Trace requested work through execution, output freshness, structural and runtime checks to acceptance | Requirements and evidence |
| I/J — Efficiency and maintenance | Measure total effort, avoid redundant work, version and repair capabilities without casual replacement | F/H and reliable telemetry |
| U/S/R/X — Cross-cutting | Project independence, security, first/resumed-run behavior, traceable completion and stage boundaries | Applies to every workstream |

Dependencies are analytical requirements relationships, not a selected component architecture.

## Knowledge and context contract

Knowledge must carry identity, scope, epistemic state, source/evidence, observation time, author or producing agent, applicable version/fingerprint, freshness or invalidation condition, and supersession relationship when relevant. Required epistemic states are verified fact, assumption, proposal, outdated information and unresolved question. They must not be collapsed into one confidence score. Technical decisions additionally record rationale, alternatives, authority/approval state and consequences. Work records link acceptance criteria, status, owner, evidence, next action and blockers.

Universal practices, user preferences, project facts and active task state must remain distinguishable. A project-specific preference cannot silently become a universal rule. Storage must survive session/model changes and support bounded retrieval, recovery from interrupted writes, export, correction and authorized deletion. Source changes invalidate affected facts; they need not invalidate unrelated discoveries. Missing evidence makes a fact unverified, not automatically false.

An authoritative task brief must preserve the objective, scope/exclusions, instructions and authorization, acceptance IDs, key decisions and rationale, affected resources, owners, active jobs, completed evidence, unresolved items and exact next action. Summaries must link to source details needed for safe continuation. Retrieval must explain why included context is relevant and avoid repeating research whose evidence is still applicable.

## Model capability contract

A future registry must distinguish user aliases, actual provider/tool identifiers, host-advertised options, configured options, authorized options and successfully exercised options. Record observation source/time, available modalities/tools, reasoning levels, input/output limits, permission constraints, pricing provenance if available, and invocation-confirmation mechanism. Unknown is a valid value. A provider model list is not proof of account access or successful invocation.

Routing must evaluate task ambiguity, risk, required modalities, context needs, evidence quality and expected rework. Bounded extraction, formatting and deterministic transformations should favor scripts or a verified suitable cheaper model. Architecture conflicts, difficult debugging and high-impact review may justify additional reasoning. Escalation must state the failure or uncertainty it resolves; de-escalation must preserve acceptance gates. Role names are not model names. Neither labels such as Astra/Sol/Luna/Terra nor reasoning labels such as Light/Extra High imply tool support.

### Current host observations — non-portable evidence annex

Inspected during this stage: root instructions and package scripts; existing `.agents/system/` registry, feature index, memory and workflow; `scripts/system-check.mjs`; memory registry; current exposed tool metadata. No credentials or provider account settings were read.

| Observation | Evidence and limit |
| --- | --- |
| Persistent local filesystem and existing project records are present | Shell reads succeeded. Existing files do not prove a crash-safe universal memory system |
| Workspace root has no Git repository | `git status --short` returned not-a-repository; nested repositories may differ |
| Existing initialization is project-specific | Registry names Game11/Node/Three.js/Android; checker only tests two schema/array shapes and hard-codes release 6.4.2/code35. It does not verify routing, freshness or runtime behavior |
| Active model label | Host instruction identifies `gpt-6-astra`. This is host metadata, not an independently executed model probe |
| Child-model override interface | Exposed `multi_agent_v1__spawn_agent` schema accepts `model` and `reasoning_effort`; tool instructions require applicable delegation authorization and explicit permission for model override |
| Parent-model switching | No such control was identified in the inspected tool interface. Do not infer it from child-model overrides |
| Costs, token limits and model comparisons | Not established in this stage; no priced model calls, benchmark or model switching performed |

The exposed spawn-tool metadata advertises:

| Exact identifier | Advertised efforts | Advertised default |
| --- | --- | --- |
| `gpt-6.1-sol` | low, medium, high, xhigh, max, ultra | low |
| `gpt-6-astra` | low, medium, high, xhigh, max, ultra | low |
| `gpt-6.1-terra` | low, medium, high, xhigh, max, ultra | low |
| `gpt-6-sol` | low, medium, high, xhigh, max, ultra | medium |
| `gpt-6-luna` | low, medium, high, xhigh, max | medium |

These are advertised options, not successful invocation results or cost rankings. `GPT 5.6 Luna` and `Light` were not exact advertised identifiers/options. An alias mapping for Extra High to xhigh would require confirmation. This snapshot must be refreshed by a future adapter before use. Stage 1 has not called models or launched agents to prove access.

## Execution and specialist contract

Every delegated task requires a scoped objective, acceptance IDs, allowed tools/resources, owned write set, input evidence, budgets, deadline/heartbeat policy, reporting channel, and return evidence. Architect proposes architecture; Senior Engineer implements approved scope; Researcher evaluates sources; Explorer maps existing systems; Tester exercises acceptance; Reviewer evaluates changes and evidence; Documentation Writer maintains accurate records; Operations Monitor tracks jobs and failure signals. None gains deployment, credential, destructive-action or architecture-changing authority merely through its role.

One accountable coordinator reconciles outputs. Overlapping writes must be serialized or explicitly isolated and reconciled; architecture changes require the designated decision owner. Unavailable delegation must degrade to serial execution or an explicit blocker. A returned agent message is evidence to review, not proof of correctness.

Execution must expose running, waiting, blocked, failed, timed out, stalled, completed and awaiting user approval. Waiting includes an expected external event and next check; stalled is a diagnosis from a liveness policy, not simply silence. Timed out indicates a deadline breach and must separately report whether the process still runs. Completion requires the applicable evidence gates. The user must see meaningful state changes and receive bounded progress updates while work runs.

## Measurement contract

Measure time to accepted result, model/tool consumption where available, retrieval volume, repeated research/calls, retries, coordination overhead, acceptance pass rate, rework and escaped defects. Record workload, baseline, sample size, model/settings, environment, data source and missing measurements. Distinguish measured tokens from estimates and provider charges from derived estimates; unknown costs must remain unknown.

A proposed optimization must preserve mandatory quality/security gates and disclose tradeoffs across all available metrics. A faster first answer with more rework is not automatically an improvement. Numerical performance budgets and tolerated regressions are open Stage 2 decisions; no savings percentage or universal latency target is asserted here.

## Open decisions and assumptions

| ID | Open question | Owner / resolution point | Current handling |
| --- | --- | --- | --- |
| Q01 | Which host environments must the first adapter support? | User and Stage 2 architect | Assume one initial host for feasibility; require portability tests across dissimilar project types |
| Q02 | Where should durable records live; what retention, backup and deletion policy applies? | User/data owner and architect | No storage backend or global memory migration selected |
| Q03 | Which telemetry sources expose actual costs, limits and usage? | Provider adapter owner | Unknown metrics remain null/unknown; no invented prices |
| Q04 | What time, context, concurrency and cost budgets suit the first workload? | User and architect | Require declared policy and measurement, not hard-coded guesses |
| Q05 | Who can approve shared skill promotion or architecture changes across teams? | User/project owner | Respect current host and user authority; do not infer organization-wide rights |
| Q06 | What model aliases should resolve to discovered exact IDs? | User and capability owner | Preserve aliases separately; do not silently map unsupported names |
| Q07 | Are cross-device synchronization and a UI needed initially? | User at architecture review | Optional/deferred items below retain these possibilities |
| Q08 | Which acceptance workloads and regression tolerances form the baseline? | User and verification owner | Stage 2 proposes representative cases; benchmark outcomes remain unmeasured |

None blocks requirements delivery. They must be resolved or explicitly bounded before dependent design or implementation is accepted. Proposed defaults are not approved decisions.

## Stage 1 completion boundary

Delivery requires all seven files, complete source coverage, stable traceability, criteria/methods for every mandatory requirement, visible unresolved decisions and a next-stage handoff. Document integrity and coverage review establish Stage 1 completion only. They do not establish an operational UAAEOS, skill success, savings, deployment or physical-device behavior.
