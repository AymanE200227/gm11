"""Capture a fresh audit invocation with exit status; existing evidence is immutable."""
import datetime, json, os, subprocess, sys, time
from pathlib import Path

HERE=Path(__file__).resolve().parent
name=sys.argv[1]
if not name.replace('-', '').isalnum(): raise SystemExit('Use a unique simple output prefix')
command=sys.argv[2:]
if command and command[0]=='--': command=command[1:]
paths=[HERE/(name+suffix) for suffix in ('.stdout.log','.stderr.log','.execution.json')]
if any(p.exists() for p in paths): raise SystemExit('Refusing to overwrite audit evidence')
start=time.perf_counter()
record={'command':command,'cwd':str(HERE.parent/'runtime'),'started_at':datetime.datetime.now(datetime.timezone.utc).isoformat()}
env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1',PYTHONPATH=str(HERE.parent/'runtime'))
with paths[0].open('x',encoding='utf-8') as out, paths[1].open('x',encoding='utf-8') as err:
    process=subprocess.Popen(command,cwd=record['cwd'],env=env,stdout=out,stderr=err)
    record['pid']=process.pid
    print(json.dumps(dict(pid=process.pid,command=command)),flush=True)
    record['exit_code']=process.wait()
record['elapsed_seconds']=round(time.perf_counter()-start,3)
record['finished_at']=datetime.datetime.now(datetime.timezone.utc).isoformat()
with paths[2].open('x',encoding='utf-8') as stream: json.dump(record,stream,indent=2)
print(json.dumps(record),flush=True)
raise SystemExit(record['exit_code'])
