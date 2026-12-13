"""Run the unmodified Stage 4 probe program outside the evidence directory."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
with TemporaryDirectory(prefix="uaaeos-stage51-historical-") as directory:
    root = Path(directory)
    shutil.copytree(HERE.parent / "runtime", root / "runtime", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copytree(HERE.parent / "skills", root / "skills")
    audit = root / "audit"
    audit.mkdir()
    program = shutil.copy2(HERE.parent / "audit" / "run_audit.py", audit / "run_audit.py")
    run = subprocess.run([sys.executable, "-B", program], capture_output=True, text=True, timeout=120)
    shutil.copy2(audit / "independent-results.json", HERE / "historical-rerun.json")
    report = json.loads((HERE / "historical-rerun.json").read_text())
    print(run.stdout, end="")
    print("Historical runner exit:", run.returncode)
    print("Setup errors:", ", ".join(item["id"] for item in report["checks"] if item["status"] == "ERROR"))
    raise SystemExit(run.returncode)
