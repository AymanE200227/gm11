"""Measure the archived and current code using the same unchanged fixture."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
SYSTEM = HERE.parent
with TemporaryDirectory(prefix="uaaeos-stage5-performance-") as directory:
    root = Path(directory)
    before, after = root / "before", root / "after"
    with ZipFile(HERE / "source-baseline.zip") as archive:
        for entry in archive.namelist():
            if entry.startswith(("runtime/uaaeos/", "tests/")) and entry.endswith(".py"):
                target = before / entry
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(archive.read(entry))
    shutil.copytree(SYSTEM / "runtime" / "uaaeos", after / "runtime" / "uaaeos",
                    ignore=shutil.ignore_patterns("__pycache__"))
    (after / "tests").mkdir()
    shutil.copy2(before / "tests" / "benchmark.py", after / "tests")
    shutil.copy2(before / "tests" / "test_execution.py", after / "tests")
    for label, tree in (("before", before), ("after", after)):
        cwd = tree / "runtime"
        result = subprocess.check_output([sys.executable, "-B", "../tests/benchmark.py"], cwd=cwd,
                                         env=dict(os.environ, PYTHONPATH=str(cwd)), timeout=60)
        parsed = json.loads(result)
        (HERE / f"benchmark-paired-{label}.json").write_text(json.dumps(parsed, indent=2), encoding="utf-8")
        print(label, {key: values["median_ms"] for key, values in parsed["benchmark"].items()
                      if isinstance(values, dict)}, flush=True)
