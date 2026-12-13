"""Execute the byte-identical Stage 4 program in a disposable installation."""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib,json,shutil,subprocess,sys
HERE=Path(__file__).resolve().parent
SYSTEM=HERE.parent
target=HERE/'historical-stage4-reproduced.json'
if target.exists(): raise SystemExit('Refusing to overwrite results')
with TemporaryDirectory(prefix='uaaeos-stage6-historical-') as directory:
    root=Path(directory)
    for folder in ('runtime','skills'):
        shutil.copytree(SYSTEM/folder,root/folder,ignore=shutil.ignore_patterns('__pycache__'))
    (root/'audit').mkdir()
    source=SYSTEM/'audit/run_audit.py'
    copied=root/'audit/run_audit.py'
    shutil.copyfile(source,copied)
    assert source.read_bytes()==copied.read_bytes()
    run=subprocess.run([sys.executable,'-B',str(copied)],capture_output=True,text=True,timeout=120)
    print(run.stdout,end='')
    print(run.stderr,end='',file=sys.stderr)
    payload=json.loads((root/'audit/independent-results.json').read_text())
    payload['original_program_sha256']=hashlib.sha256(source.read_bytes()).hexdigest()
    payload['original_program_unchanged']=source.read_bytes()==copied.read_bytes()
    payload['runner_exit_code']=run.returncode
    with target.open('x',encoding='utf-8') as stream: json.dump(payload,stream,indent=2)
    raise SystemExit(run.returncode)
