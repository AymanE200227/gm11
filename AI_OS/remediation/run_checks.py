"""Run the unchanged audit program on a disposable copy of the current runtime."""
from pathlib import Path
import os
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
SYSTEM = HERE.parent
selected = sys.argv[1:]
with TemporaryDirectory(prefix="uaaeos-stage5-audit-") as directory:
    root = Path(directory)
    shutil.copytree(SYSTEM / "runtime", root / "runtime", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copytree(SYSTEM / "skills", root / "skills")
    audit = root / "audit"
    audit.mkdir()
    shutil.copy2(SYSTEM / "audit" / "run_audit.py", audit)
    env = dict(os.environ, PYTHONPATH=str(audit), PYTHONIOENCODING="utf-8")
    command = [sys.executable, "-B", str(audit / "run_audit.py")]
    if selected:
        command = [sys.executable, "-B", "-c",
                   "import run_audit as a,sys; a.CHECKS[:]=[c for c in a.CHECKS if c[0] in sys.argv[1:]]; "
                   "raise SystemExit(a.main())", *selected]
    result = subprocess.run(command, cwd=root, env=env, capture_output=True, encoding="utf-8", timeout=120)
    print(result.stdout, end="")
    if result.stderr:
        print(result.stderr, file=sys.stderr, end="")
    shutil.copy2(audit / "independent-results.json",
                 HERE / ("audit-" + "-".join(selected) + ".json" if selected else "independent-results.json"))
    raise SystemExit(result.returncode)
