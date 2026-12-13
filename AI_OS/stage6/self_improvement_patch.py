from pathlib import Path

path = Path(__file__).resolve().parents[1] / "skills" / "uaaeos-resume" / "SKILL.md"
text = path.read_text(encoding="utf-8")
section = """
## Submit and verify the next task

From `AI_OS/runtime`, create a task input with an objective, owner, next action, and acceptance map, then submit it through the CLI.

```powershell
$state = Join-Path $env:LOCALAPPDATA 'UAAEOS'
$project = '<project-id>'
$task = (Get-Content .\\task.json -Raw | python -B -m uaaeos task save --state-dir $state --project-id $project --input - | ConvertFrom-Json).data.id
python -B -m uaaeos task status --state-dir $state --project-id $project --task-id $task
```

For an approved local command, issue a scoped authority record first, run it with `job run`, inspect the returned job identity and exit state, and record each applicable gate with `verify`. Finish with `report`. A zero exit code records execution only. The task is complete only when the report shows current acceptance evidence and no active jobs or pending reviews.
"""
if "## Submit and verify the next task" not in text:
    path.write_text(text.rstrip() + "\n" + section, encoding="utf-8")
print(path)
