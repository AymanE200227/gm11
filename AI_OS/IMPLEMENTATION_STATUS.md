# Current installed UAAEOS workflow

Permanent Windows/Codex engine f1e1c4a3b5c139c4 is installed outside the Game11 checkout. Use USE UAAEOS in Codex or uaaeos activate from a project directory. The host executes the compiled contract through scoped jobs, evidence and review. Provider telemetry is unknown without receipts.

Current behavior, tests, accepted scope, limits and rollback are recorded in ../output/uaaeos-permanent-upgrade/REPORT.md and final-report.json.

## Historical Stage 3 record

# UAAEOS implementation status

Stage 3 delivered a runnable Windows Python CLI and author-tested workflows on 2026-11-16. Review the [requirement ledger](TASK_LEDGER.md) for partial cases. Independent Stage 4 review awaits authorization.

| Milestone | Implemented paths under `AI_OS/` | Gate result |
| --- | --- | --- |
| M1 Discovery and policy | `AGENTS.md`, `runtime/uaaeos/{__init__,__main__,core,policy}.py` | Discovery and policy fixtures passed |
| M2 Persistence | `runtime/uaaeos/memory.py` | Scoped persistence and recovery fixtures passed. KI-01 and KI-07 remain |
| M3 Context and routing | `runtime/uaaeos/{context,capabilities}.py` | Brief and fixture routing gates passed. KI-03 and KI-10 remain |
| M4 Jobs and verification | `runtime/uaaeos/{execution,execution_worker,platform_windows,verification}.py` | Real Windows containment and gate fixtures passed. KI-02 and KI-05 remain |
| M5 Agents and skills | `runtime/uaaeos/coordination.py`, `skills/uaaeos-resume/SKILL.md` | Scoped delegation and skill smoke passed. KI-04, KI-06 and KI-08 remain |
| M6 Workflow and measurement | `runtime/uaaeos/metrics.py`, `tests/`, status and handoff documents | 17 author tests passed, with benchmarks and limits in the test report |

## Open the local state

The Windows default is `%LOCALAPPDATA%\UAAEOS`. Stage 3 initialized schema v1 and registered Game11. The initial records describe the Stage 3 architecture decision, the audit handoff, observed Codex capability metadata and the first-party resume skill.

From `AI_OS/runtime`, run:

```powershell
$selectedState = Join-Path $env:LOCALAPPDATA 'UAAEOS'
$projectId = '1ae6c713-a2a4-49f2-ae14-e2aa7bb5ab2c'
$taskId = '4b8d995e-f8f6-4fa0-a767-a42c52553f3a'
python -B -m uaaeos task resume --state-dir $selectedState --project-id $projectId --task-id $taskId
python -B -m uaaeos task status --state-dir $selectedState --project-id $projectId --task-id $taskId
python -B -m uaaeos route list --state-dir $selectedState
python -B -m uaaeos --help
```

For a new project, run `inspect --root`, then `project register --root --state-dir`. Write a scoped task using `task save` with objective, owner, next action and a map of acceptance IDs to criteria. JSON mutations accept `--input -` or an input file. Use `job run` for explicitly reviewed local native commands and `job reserve` plus `job reconcile` for actual host observations. Use `verify` for named gates and `report` to read current evidence and progress. Use `memory backup` for an explicit validated snapshot.

All test inputs are disposable. Game11 application and release validation are outside the UAAEOS author test scope. Read [test results](TEST_RESULTS.md), [known issues](KNOWN_ISSUES.md) and the [Stage 4 handoff](HANDOFFS/STAGE_4_AUDIT.md).
