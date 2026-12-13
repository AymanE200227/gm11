from pathlib import Path

path = Path(__file__).resolve().parents[1] / "skills" / "uaaeos-resume" / "SKILL.md"
text = path.read_text(encoding="utf-8")
section = """
### Capture the task identity once

Capture the complete task response and ID in variables so later status, authority,
job, and evidence commands use the same task without manual copy/paste:

```powershell
$taskRecord = Get-Content .\\task.json -Raw |
  python -B -m uaaeos task save --state-dir $state --project-id $project --input - |
  ConvertFrom-Json
$task = $taskRecord.data.id
python -B -m uaaeos task status --state-dir $state --project-id $project --task-id $task
```
"""
if "### Capture the task identity once" not in text:
    path.write_text(text.rstrip() + "\n" + section, encoding="utf-8")
print(path)
