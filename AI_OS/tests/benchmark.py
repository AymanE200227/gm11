"""Repeatable local measurements for the Windows CLI and its supervisor."""
import argparse
import ctypes
from ctypes import wintypes
import json
import os
from pathlib import Path
import platform
import sqlite3
import statistics
import sys
from tempfile import TemporaryDirectory
from time import perf_counter

from uaaeos.context import brief
from uaaeos.authority import issue_execution_approval
from uaaeos.core import encode, hash_file
from uaaeos.execution import run_local
from uaaeos.memory import Store

from test_execution import setup_task


def timed(function, count=5):
    reference = function()
    samples = []
    for _ in range(count):
        start = perf_counter()
        assert function() == reference
        samples.append(round((perf_counter() - start) * 1000, 3))
    return {"runs_ms": samples, "median_ms": statistics.median(samples),
            "range_ms": [min(samples), max(samples)]}


def bench(store, project, task):
    with store.transaction():
        for number in range(10000):
            uid = f"bench-{number:05}"
            record = {"id": uid, "project_id": project, "kind": "discovery", "scope": {},
                      "state": "assumption", "dependencies": {}, "freshness": {},
                      "revision": 1, "observed_at": "2026-11-16",
                      "summary": "unique match" if number == 9999 else "fixture record"}
            store.db.execute("INSERT INTO records VALUES(?,?,?,1)", (uid, project, "discovery"))
            store.db.execute("INSERT INTO record_revisions VALUES(?,1,?)", (uid, encode(record)))
    target = "bench-09999"
    baseline = lambda: store.query(project, text="unique match")[0]["id"]
    candidate = lambda: store.get(project, target)["id"]
    assert baseline() == candidate() == target
    return {"data_rows": 10000, "known_answer": target, "baseline_scoped_scan": timed(baseline),
            "candidate_known_id": timed(candidate),
            "bounded_brief": timed(lambda: brief(store, project, task, search="unique match")["reuse_key"])}


def working_set():
    class ProcessMemoryCounters(ctypes.Structure):
        _fields_ = [("cb", wintypes.DWORD), ("PageFaultCount", wintypes.DWORD)] + [
            (field, ctypes.c_size_t) for field in (
                "PeakWorkingSetSize", "WorkingSetSize", "QuotaPeakPagedPoolUsage", "QuotaPagedPoolUsage",
                "QuotaPeakNonPagedPoolUsage", "QuotaNonPagedPoolUsage", "PagefileUsage", "PeakPagefileUsage",
            )
        ]
    info = ProcessMemoryCounters()
    info.cb = ctypes.sizeof(info)
    kernel = ctypes.WinDLL("kernel32")
    kernel.GetCurrentProcess.restype = wintypes.HANDLE
    psapi = ctypes.WinDLL("psapi")
    psapi.GetProcessMemoryInfo.argtypes = [wintypes.HANDLE, ctypes.POINTER(ProcessMemoryCounters), wintypes.DWORD]
    psapi.GetProcessMemoryInfo.restype = wintypes.BOOL
    if not psapi.GetProcessMemoryInfo(kernel.GetCurrentProcess(), ctypes.byref(info), info.cb):
        raise OSError("Windows working set measurement failed")
    return info.WorkingSetSize


def soak(store, project, task, root, seconds):
    path = root / "project" / "quiet.py"
    path.write_text(f"import time\ntime.sleep({seconds})\nprint('accepted quiet job')\n", encoding="utf-8")
    samples = []
    start = perf_counter()

    def heartbeat(job):
        elapsed = round(perf_counter() - start, 2)
        samples.append((elapsed, working_set()))
        if len(samples) == 1 or len(samples) % 15 == 0:
            print(f"heartbeat {elapsed}s, {samples[-1][1]} bytes working set", file=sys.stderr, flush=True)

    spec = dict(
        adapter="local", target="quiet-test", authorization_ref="benchmark-fixture", trusted_local=True,
        argv=[sys.executable, "quiet.py"], inputs=["quiet.py"], timeout_seconds=seconds + 20,
    )
    issue_execution_approval(store, project, task, spec, ttl_seconds=seconds + 60, reason="Disposable supervisor benchmark")
    job, created = run_local(store, project, task, spec, heartbeat)
    assert created and job["exit_code"] == 0 and not job["active"], job
    assert perf_counter() - start >= seconds
    assert "accepted quiet job" in Path(job["log_refs"]["stdout"]["file"]).read_text(encoding="utf-8")
    assert max(b[0] - a[0] for a, b in zip(samples, samples[1:])) < 6
    return {"elapsed_seconds": round(perf_counter() - start, 2), "heartbeats": len(samples),
            "working_set_min_bytes": min(v for _, v in samples), "working_set_max_bytes": max(v for _, v in samples)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--soak", type=int, default=0)
    args = parser.parse_args()
    with TemporaryDirectory(prefix="uaaeos-benchmark-") as directory:
        root = Path(directory)
        with Store(root / "state", initialize=True) as store:
            project, task = setup_task(store, root / "project")
            source = Path(__file__).resolve().parents[1] / "runtime" / "uaaeos"
            result = {"platform": platform.platform(), "python": platform.python_version(),
                      "sqlite": sqlite3.sqlite_version, "provider_cost": None, "model_tokens": None,
                      "source_hashes": {p.name: hash_file(p) for p in sorted(source.glob("*.py"))}}
            result["soak" if args.soak else "benchmark"] = (
                soak(store, project, task, root, args.soak) if args.soak else bench(store, project, task))
            print(json.dumps(result, indent=2), flush=True)
