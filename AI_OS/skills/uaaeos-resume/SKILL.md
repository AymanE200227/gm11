---
name: uaaeos-resume
description: Activate UAAEOS for a user objective or recover its persistent task, project context, evidence and next executable action.
---

# Resume a UAAEOS task

## Activate from the current project

When the user says USE UAAEOS, recover the latest explicit objective from the conversation. Save its exact text to a temporary UTF-8 file and call `uaaeos activate --root . --request-file <file>`. With no identifiable objective, call `uaaeos activate --root .`. The existing persistent store is the default. The response returns the project/task IDs, cached profile, original request, compiled prompt reference and checkpoint. Persist those IDs in the handoff.

For a new compiled draft, inspect the original source and applicable instruction paths. Supply project-specific checks, applicability and dependencies through `uaaeos task refine` with the current revision and a planning rationale. Retain every source ID and its original text/hash. Finalize before scoped execution. Use `uaaeos skill inspect` on relevant candidates before choosing them. Discovery leaves runtime trust unproven.

Execute the compiled contract as the current host. Submit reviewed commands through the existing authority and job interfaces, binding jobs to their requirement IDs. Reconcile the reported jobs before retrying. Inspect failed-job logs through `uaaeos diagnose`, repair the affected component and revalidate dependencies. Use separately scoped read-only review for critical changes. On completion, the CLI records a measured retrospective. `uaaeos learn` can add sourced provider receipts and lessons. Model costs and tokens stay unknown without measurements.

The installed launcher runs independently of the source checkout. A fresh Codex session loads the persistent USE UAAEOS instruction. The host supplies conversation intent and performs engineering reasoning.

Before completing a compiled task, call `uaaeos retrospective` with the actual job IDs and evaluations of what worked, failed, caused rework, lacked guidance, used the model appropriately, repeated context, could improve, and met acceptance. Include sourced skill uses and observed intervention/defect/rework counts where available. A justified improvement can create a linked draft through the same compiler when authorized and accompanied by a rollback source. Defer it when another user objective is pending. Finalize and execute that task through normal authority and verification, retaining its regression and rollback evidence.

Use Python 3.13 with the local UAAEOS CLI and the selected state directory. Obtain the exact project and task IDs from the handoff.

From the UAAEOS runtime directory, run:

```powershell
python -B -m uaaeos task resume --state-dir $selectedState --project-id $projectId --task-id $taskId
```

Read the returned decision references, changed instructions, active jobs and blockers. For a delivery task, follow `data.next_action` and `data.next_requirement`. The original plan stays under `data.task`. Run `report` with the same IDs for requirement statuses, gate results, prerequisites and evidence IDs. A false `resume_ready` means that the handoff lists conditions to resolve first. For existing jobs, use `job observe` and the same IDs. A host reservation without a receipt may already have been submitted. Reconcile it through the host before attempting a rerun. For changed instructions, inspect only the named files and update the task with its current revision after review.

The output is a scoped brief and an exact next action or blocker. Keep external credentials, raw logs and unrelated projects out of the brief. A missing state directory or mismatched ID needs the actual handoff or a verified recovery copy.

Validate with a disposable task containing a decision and an ambiguous host reservation. Reopen it from a new process. Check that the original reservation is returned, resumption is blocked and a repeated submission does not create another job. The wrong project ID must fail.

## Submit and verify the next task

Create a task JSON with the objective, owner, next action and acceptance map. Capture every mandatory part of the request in the map. For a delivery objective, give each requirement a `criterion`, `stage`, `next_action` and optional `depends_on` list of prerequisite IDs. Use the stages `implemented`, `tested`, `deployed`, `publicly_verified` and `physically_tested` where the request calls for them.

```powershell
$state = Join-Path $env:LOCALAPPDATA 'UAAEOS'
$ids = python -B AI_OS/tools/task_bootstrap.py --state-dir $state --project-root . --task-file .\task.json | ConvertFrom-Json
$project = $ids.project_id
$task = $ids.task_id
```

Save the project and task IDs in the handoff. For an approved local command, issue a scoped authority record first, run it with `job run`, inspect the returned job identity and exit state, and record each applicable gate with `verify`. Finish with `report`. Completion needs current acceptance evidence on every requirement and no active jobs or pending reviews.

Record live deployment, public response checks and physical-device tests on their respective requirements using their observed artifacts. Give each unavailable requirement a `BLOCKED` gate with the reason and retain it in the plan. A planned requirement stays mandatory on task revisions. An authorized scope change belongs in a successor task linked in the handoff.
