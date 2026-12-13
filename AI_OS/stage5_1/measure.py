"""Compare Stage 5 and current runtime with an identical benchmark fixture."""
import json
import os
from pathlib import Path
import shutil
from statistics import median
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
with TemporaryDirectory(prefix="uaaeos-stage51-perf-") as directory:
    root = Path(directory)
    before = root / "before"
    after = root / "after"
    with ZipFile(HERE / "stage5-source.zip") as archive:
        for name in archive.namelist():
            if name.startswith("runtime/uaaeos/") or name in ("tests/benchmark.py", "tests/test_execution.py"):
                path = before / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(archive.read(name))
    shutil.copytree(before / "tests", after / "tests")
    shutil.copytree(HERE.parent / "runtime" / "uaaeos", after / "runtime" / "uaaeos",
                    ignore=shutil.ignore_patterns("__pycache__"))
    results = {"before": [], "after": []}
    for ordering in (("before", "after"), ("after", "before"), ("before", "after"), ("after", "before")):
        for label in ordering:
            cwd = root / label / "runtime"
            data = subprocess.check_output([sys.executable, "-B", "../tests/benchmark.py"], cwd=cwd,
                env=dict(os.environ, PYTHONPATH=str(cwd)), timeout=45, text=True)
            results[label].append(json.loads(data))
    summary = {label: {key: median(trial["benchmark"][key]["median_ms"] for trial in values)
                      for key in ("baseline_scoped_scan", "candidate_known_id", "bounded_brief")}
               for label, values in results.items()}
    print(json.dumps({"median_of_medians_ms": summary, "trials": results}, indent=2))
