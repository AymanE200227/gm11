"""Read the immutable baseline; emit a new report, never refresh or overwrite it."""
import datetime, hashlib, json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
baseline = json.loads((HERE / 'intake.json').read_text(encoding='utf-8'))
differences = []
for name, expected in baseline['files'].items():
    path = ROOT / name
    actual = sha(path) if path.is_file() else None
    if actual != expected:
        differences.append(dict(path=name, expected=expected, actual=actual))
expected_checkpoint = {
    'intake.json': '08b4578e2b1bc3cc84bbe5deea283d12f54f9a6c2decb2cc59275a49d5a0940d',
    'AUDIT_PLAN.md': '65b560f553d7191cf6eac4f4aa3cf8611914703fd08276866056d3b3f7ed2347',
    'existing-suite.log': 'e20dffcb7843a9170e319abccf96253f412ecfd464e771ab7738d5d496e8fce2',
}
checkpoint = {name: dict(expected=value, actual=sha(HERE/name)) for name, value in expected_checkpoint.items()}
record = dict(observed_at=datetime.datetime.now(datetime.timezone.utc).isoformat(),
              baseline_count=len(baseline['files']), differences=differences, checkpoint=checkpoint,
              protected_files_unchanged=not differences,
              checkpoint_unchanged=all(v['expected']==v['actual'] for v in checkpoint.values()),
              limitation='Checkpoint hashes were first recorded on resumption; source baseline is the pre-interruption intake. No external signature authenticates either.')
with (HERE / sys.argv[1]).open('x', encoding='utf-8') as stream:
    json.dump(record, stream, indent=2)
print(json.dumps(record, indent=2))
raise SystemExit(0 if record['protected_files_unchanged'] and record['checkpoint_unchanged'] and record['baseline_count']==131 else 1)
