# UAAEOS — Stage 3 implementation handoff

Version 0.1 · 2026-11-15 · Status: Stage 2 architecture package delivered; STOP pending Stage 3 approval. Owner: coordinator. This handoff is a design-to-implementation contract, not a claim that UAAEOS is operational.

## Exact next action

After the user approves Stage 3, start M1 in [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md): implement the small Python CLI with read-only discovery and pure policy/contracts, then prove it does not mutate projects. Do not begin by installing a framework, changing Game11, importing host memory or launching multiple agents.

Read this handoff, [ARCHITECTURE.md](../ARCHITECTURE.md), [COMPONENT_REGISTRY.md](../COMPONENT_REGISTRY.md) and the current milestone. Consult the relevant detailed design and Stage 1 acceptance only as needed. Do not reload the whole conversation or repeat completed general research. Refresh only actual tool/model metadata, effective permissions, source hashes and any candidate you are about to install/use.

## Established context

- Stage 1: seven preserved documents, 47 IDs, 44 Mandatory, one Important, one Optional, one Deferred. All runtime acceptance was unimplemented at handoff.
- Stage 2: fourteen design documents added. Component/requirement mapping, decisions, source evaluation and six milestone plans are present. No requirement was removed or downgraded.
- Proposed implementation: Python 3.13 stdlib on-demand CLI, SQLite local state outside OneDrive, host-mediated model/tool execution, deterministic scoped retrieval, serial coordinator and eight-gate evidence. No daemon, web server, vector database or automatic cloud sync.
- Workspace is non-Git. Preserve existing Game11 source/assets/state/releases and `.agents/system/`. Do not initialize Git or invent a branch/diff.
- Python 3.13.1, SQLite 3.45.3, Node 22.13.1, Codex CLI 0.138.0 were inspected. `pytest`/`psutil` absent. Current host label and configured model differ; see [MODEL_REGISTRY.md](../MODEL_REGISTRY.md).
- Existing host memory databases are internal; do not modify. Host-sanctioned memory updates still require their governing user authorization.

## Completed work and modified files

Only these new files were authored in this stage, all under `AI_OS/`:

`ARCHITECTURE.md`, `COMPONENT_REGISTRY.md`, `MODEL_REGISTRY.md`, `AGENT_DESIGN.md`, `SKILL_REGISTRY.md`, `MEMORY_DESIGN.md`, `CONTEXT_ENGINEERING.md`, `EXECUTION_AND_WATCHDOG_DESIGN.md`, `VERIFICATION_STRATEGY.md`, `SECURITY_DESIGN.md`, `COST_AND_PERFORMANCE_PLAN.md`, `IMPLEMENTATION_PLAN.md`, `DECISIONS.md`, `HANDOFFS/STAGE_3_IMPLEMENTATION.md`.

The seven Stage 1 files are unchanged. No app code, global configuration, runtime registry, dependency, service, skill installation or deployment was changed. The documentation skill fetched its official manual into a temporary cache; disposable compatibility fixtures were removed on exit.

## Evidence and validation boundaries

| Check | Result / limit |
| --- | --- |
| Local inspection and source review | Executed: instructions, relevant package/scripts/project records, safe config fields, tool metadata, CLI help, runtime versions |
| Research | Official docs/local skills/GitHub metadata inspected; no repository clone/install or model/service invocation |
| SQLite primitive probe | PASS: disk commit/reopen, rollback, backup/reopen in temporary directory |
| Subprocess primitive probe | PASS: disposable direct-child timeout; no process-tree/restart-supervisor proof |
| Stage 2 document structure | PASS: inline Python validator exited 0; exact 21-file package (14 new + 7 original), 47 unique mapped IDs with matching priorities, all 44 Mandatory component/milestone mappings, 14 acceptance families, 36 local links, UTF-8 integrity |
| Stage 1 preservation | PASS: SHA-256 comparison of all seven original files against pre-edit hashes found no changes |
| Design completeness checks | PASS: eight roles, eight states, eight evidence gates, all eight Q01–Q08 resolutions and six milestones with all nine required planning fields present; semantic sufficiency remains author-reviewed |
| Semantic architecture review | Author review covers A–J and U/S/R/X, all eight roles/states/gates, unknown telemetry, source trust, approval boundary and fallback; not independent runtime certification |
| AC-A/B/C/D/E/F/G/H/I/J/U/S/R/X | NOT TESTED against an implemented UAAEOS; no runtime yet |
| Game11 tests/build/browser/mobile/deployment | NOT RUN / outside this documentation-only stage |

## Proposed commands after implementation

These are interface targets for Stage 3, **not commands that currently work**. Package directory will be `AI_OS/runtime/uaaeos/`. From `AI_OS/runtime/`:

```powershell
python -m uaaeos --help
python -m uaaeos inspect --root 'C:\path\to\disposable-project' --json
python -m unittest discover -s ..\tests -p 'test_*.py'
python -m uaaeos init --state-dir 'C:\path\to\approved-local-state'
python -m uaaeos project register --root 'C:\path\to\disposable-project' --state-dir 'C:\path\to\approved-local-state'
```

The CLI must require explicit project/state scope for mutations. `inspect` and `--help` are read-only and must not silently initialize storage. Further commands are `memory put/query/export/restore/delete`, `task brief/resume/status`, `route plan`, `job reserve/observe/reconcile`, `verify` and `report`; implement only when their milestone contracts/tests are ready. Input JSON should be supplied through files/stdin, not shell interpolation or command-line secrets.

## Remaining work and high-risk gates

1. M1: entry point, schema contracts, discovery and scoped policy helpers.
2. M2: durable memory, revisions, recovery, export and deletion.
3. M3: bounded context and route proposals; preserve unknown actual model/effort.
4. M4: job reservations/ownership, bounded monitoring, progress and evidence. Real Windows descendant cleanup is a distinct high-risk gate.
5. M5: roles, leases, skill lifecycle and maintenance; no unauthorized agent dispatch.
6. M6: integrated fixtures, benchmarks, complete Mandatory reconciliation and concise operational handoff.

Use [DECISIONS.md](../DECISIONS.md) for Q01–Q08 proposed defaults. Approval of the design must bound the state location/retention and initial Windows scope before real initialization. Cost, model entitlements and parent-switch capability remain unknown or unsupported; do not wait for them when serial supported work can proceed.

For each milestone record modified paths, source hashes, actual commands/results, per-requirement status, unresolved issues and the next exact action. Resume jobs before resubmission. Preserve failed attempts and stale evidence as history, never count them as current proof. No cloud publication or Game11 release is included in Stage 3 scope.
