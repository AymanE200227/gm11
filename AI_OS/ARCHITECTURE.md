# UAAEOS — Stage 2 architecture

Version 0.1 · 2026-11-15 · Owner: Stage 2 architect / project owner. Status: proposed implementation design; awaiting Stage 3 approval. The Stage 1 requirements remain authoritative and unchanged. This package describes a future utility, not an installed operating system.

## 1. Scope and numbered delivery checklist

1. Inspect actual host, configuration, project, persistence and testing capabilities — DONE; observations below.
2. Evaluate existing tools, skills and alternatives — DONE; [SKILL_REGISTRY.md](SKILL_REGISTRY.md).
3. Design universal policy, scoped memory, context, routing, specialists, skills, execution, progress, verification, measurement and security — DONE; documents indexed below.
4. Map every Mandatory requirement and retain the other priorities — DONE; [COMPONENT_REGISTRY.md](COMPONENT_REGISTRY.md).
5. Specify dependency-ordered milestones, acceptance and recovery — DONE; [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).
6. Validate package integrity and preserve Stage 1 — evidence recorded in [Stage 3 handoff](HANDOFFS/STAGE_3_IMPLEMENTATION.md).
7. Stop before implementation — required. No runtime, service, dependency installation, model call, configuration mutation or deployment is authorized by this design.

Affected system: engineering workflow only. Game modes, characters, assets, controls, app UI, databases, release configuration and existing `.agents/system/` remain outside the mutation scope. Their current documents are evidence sources, not infrastructure to replace.

## 2. Verified environment and limits

Observations were made by local shell inspection and live tool metadata on 2026-11-15. Versions and configured services must be refreshed when actually used.

| Surface | Observation | Capability classification |
| --- | --- | --- |
| OS/workspace | Windows NT 10.0.26300.0; this project is in OneDrive; root `git status` reports no repository; Git 2.47.1.windows.2 is installed | Available; no root Git rollback/diff assumed |
| Runtimes | Python 3.13.1 with SQLite 3.45.3; Node 22.13.1 | Exercised locally; new utility dependencies not installed |
| Storage probe | Temporary disk SQLite commit/reopen, rollback, backup/reopen assertions passed; fixtures removed | Compatibility evidence only; not UAAEOS recovery acceptance |
| Process probe | `subprocess.run` timed out a disposable direct Python child | Direct-child timeout exercised; descendant containment NOT TESTED |
| Testing | Python `unittest` available; `pytest` and `psutil` absent; existing Node test scripts present | Use standard library first; project suites not run for this document task |
| Codex CLI | 0.138.0; help exposes exec/review/resume/fork/mcp and model/config/profile options | Help exercised; no separate model invocation or authentication test |
| Model configuration | Allowlisted config fields name `gpt-5.6-luna`, effort `medium`, sandbox `workspace-write` | Configured defaults, not current execution identity/policy |
| Current host | Metadata identifies `gpt-6-astra`; session grants unrestricted filesystem/network and approval policy `never` | Effective session policy; does not authorize unrelated actions |
| Delegation | Spawn/wait/send/close/resume tools exposed; explicit delegation and override restrictions apply | Advertised interface; no child launched in Stage 2 |
| MCP | User config names node_repl, agensi, hyper3d; project config names Cloudflare | Configuration only; Hyper3D/node tools are exposed, service authentication untested; other configured services not assumed available |
| Existing memory | Codex memory files and internal SQLite files exist; project `.agents/system/` stores Game11-specific records | Preserve; do not read/write host internal databases or infer their schema |
| Existing checker | `scripts/system-check.mjs` checks limited manifest shapes and fixed release 6.4.2/code35 | Not proof of universal routing, persistence, watchdog or current live release |

Secrets and database contents were not needed. Safe field allowlists, not complete config dumps, are the discovery method.

## 3. Selected minimal architecture

Use an on-demand Python 3.13 standard-library CLI with a local SQLite store and thin host/project adapters. Keep reasoning and model execution in the actual host. No web server, agent framework, vector database, scheduler service or application migration is needed initially.

```mermaid
flowchart TD
  H[Host instructions and authorized user task] --> C[Coordinator and bounded task brief]
  C --> P[Policy and scope checks]
  P --> R[Capability discovery and route proposal]
  P --> E[Owned execution adapter]
  C <--> M[Scoped SQLite knowledge and task state]
  M --> B[Bounded context retrieval]
  B --> C
  E --> V[Evidence gates and acceptance]
  V --> M
  V --> O[Status and reviewed handoff]
```

Universal instructions provide only the workflow invariants. Project instructions supply commands, targets, conventions and acceptance. The host remains the enforcement boundary: this same-user utility cannot sandbox an unrestricted model or prevent it from bypassing the CLI. It must never claim otherwise.

Proposed permanent instruction text, installed only if Stage 3 authorizes the location:

> Inspect governing instructions and current project state. Load the scoped brief and only relevant fresh evidence. Preserve valid decisions and user work. Plan requirements and acceptance before editing. Use deterministic tools for predictable work; select only available, authorized capabilities. Keep one writer per resource. Track jobs, uncertainty, authorization and next actions. Verify applicable gates against the actual inputs and outputs. Record durable facts with provenance and distinguish proposals from verified results. Resume existing work before submitting it again. Report limitations honestly and produce a compact handoff.

This is subordinate to higher-priority instructions. Do not overwrite global AGENTS files or append this automatically to every project.

## 4. Storage and portability boundaries

Proposed default state root is `%LOCALAPPDATA%\UAAEOS`, resolved at explicit initialization; override through `--state-dir`. It must be local, outside the repository/OneDrive, and approved for the intended data scope. Reject a known synchronized/network root for the live DB unless a separately tested policy allows it. Future macOS/Linux support needs a platform adapter and tests; it is not asserted here.

The implementation may be developed under `AI_OS/runtime/` for this project, but must work against arbitrary registered roots via `--project-id`. No Game11 target, release number, npm command or account is a universal default. No packaging/pip publication is needed for the first milestone. The proposed entry point is `python -m uaaeos`; exact executable examples are in the handoff.

## 5. Interfaces and lifecycle

Common contracts and file ownership: [COMPONENT_REGISTRY.md](COMPONENT_REGISTRY.md). First run: read-only `inspect`, explicit `init`, scoped project registration, acceptance plan, then bounded work. Resume: validate store/version and instructions, reload brief, compare fingerprints, reconcile active jobs, refresh only affected facts, continue exact next action. Missing critical evidence stays unresolved.

| Concern | Authoritative design |
| --- | --- |
| Persistence, recovery, deletion | [MEMORY_DESIGN.md](MEMORY_DESIGN.md) |
| Context and resumption | [CONTEXT_ENGINEERING.md](CONTEXT_ENGINEERING.md) |
| Models and actual control | [MODEL_REGISTRY.md](MODEL_REGISTRY.md) |
| Roles and write ownership | [AGENT_DESIGN.md](AGENT_DESIGN.md) |
| Skills, dependencies and research | [SKILL_REGISTRY.md](SKILL_REGISTRY.md) |
| Jobs, watchdog and progress | [EXECUTION_AND_WATCHDOG_DESIGN.md](EXECUTION_AND_WATCHDOG_DESIGN.md) |
| Completion evidence | [VERIFICATION_STRATEGY.md](VERIFICATION_STRATEGY.md) |
| Trust and authorization | [SECURITY_DESIGN.md](SECURITY_DESIGN.md) |
| Budgets and comparisons | [COST_AND_PERFORMANCE_PLAN.md](COST_AND_PERFORMANCE_PLAN.md) |
| Decisions and open inputs | [DECISIONS.md](DECISIONS.md) |

Risks requiring implementation evidence: crash-between-submit-and-record ambiguity, process ownership on Windows, path junction races, evidence invalidation, secret handling, and host routing confirmation. None is solved merely by selecting SQLite or writing these documents.
