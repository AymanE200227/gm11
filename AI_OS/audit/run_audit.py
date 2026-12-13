"""Independent Stage 4 contract checks. Never touches the operational UAAEOS store.

Run with Python 3.13: python -B AI_OS/audit/run_audit.py
Exit 1 means an acceptance check failed; failures are intentionally retained.
Only audit results are persistent; every mutable test target is disposable.
"""
from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import platform
import shutil
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
import time
import traceback

HERE = Path(__file__).resolve().parent
SYSTEM = HERE.parent
RUNTIME = SYSTEM / "runtime"
sys.path.insert(0, str(RUNTIME))
from uaaeos.core import Problem, hash_file, utc
from uaaeos.memory import Store, KINDS, STATES
from uaaeos.context import save_task, brief
from uaaeos.execution import run_local, reserve, reconcile, get_job
from uaaeos.verification import GATES, record_evidence, progress, set_state
from uaaeos.coordination import prepare_delegation, pending_delegations, save_skill, discover_skills
from uaaeos.metrics import compare
from uaaeos.policy import contained, authorize


def source_hashes():
    return {str(p.relative_to(SYSTEM)).replace("\\", "/"): hash_file(p)
            for p in sorted(SYSTEM.rglob("*")) if p.is_file()
            and p.suffix in {".py", ".md"} and HERE not in p.parents
            and "__pycache__" not in p.parts}


@contextmanager
def fixture():
    with TemporaryDirectory(prefix="uaaeos-independent-") as directory:
        root = Path(directory)
        project_root = root / "project"
        project_root.mkdir()
        (project_root / "AGENTS.md").write_text("Audit fixture instructions v1", encoding="utf-8")
        with Store(root / "state", initialize=True) as store:
            project = store.register(project_root)
            task = new_task(store, project)
            yield root, project_root, store, project, task


def new_task(store, project, **extra):
    return save_task(store, project, dict(objective="Independent audit fixture", owner="auditor",
        next_action="Review current evidence", instruction_paths=["AGENTS.md"],
        acceptance={"A": {"criterion": "Document matches the reviewed fixture",
            "not_applicable": {gate: "Document-only review" for gate in
                ("executed", "exit_checked", "artifact_exists", "artifact_fresh", "runtime_works")}}}, **extra))["id"]


def document_evidence(store, project, task, inputs=None):
    result = []
    for gate in GATES:
        result.append(record_evidence(store, project, task, {
            "requirement": "A", "gate": gate,
            "result": "PASS" if gate in {"requested", "structure_valid", "acceptance_passes"} else "NOT APPLICABLE",
            "method": "Independent fixture content review", "expected": "fixture document",
            "actual": "fixture document", "environment": "disposable Windows fixture",
            "implementation": "stage4-fixture-v1", "source_ref": "run_audit.py:document_evidence",
            "inputs": inputs or [],
        }))
    return result[-1]


def fact(store, project, evidence):
    return store.put(project, {"kind": "discovery", "state": "verified_fact", "author": "audit",
        "sources": ["fixture source"], "evidence_ids": [evidence["id"]], "summary": "Validated fixture"})


def local_spec(**extra):
    return dict(adapter="local", trusted_local=True, target="audit-output", authorization_ref="Stage4 disposable test",
                argv=[sys.executable, "produce.py"], inputs=["produce.py"], artifacts=["result.txt"], **extra)


def delegation(store, project, task):
    return prepare_delegation(store, project, task, dict(role="Reviewer", host_available=True,
        authorization_ref="Stage4 fixture only; no actual child invocation", objective="Read-only fixture review",
        requirements=["A"], allowed_tools=["read"], inputs=["AGENTS.md"], deadline_seconds=60,
        budgets={"calls": 1}, write_paths=[]))


def promote_skill(store, root):
    library = root / "skills" / "audit-fixture"
    library.mkdir(parents=True)
    skill = library / "SKILL.md"
    skill.write_text("---\nname: audit-fixture\ndescription: Disposable audit fixture\n---\nRead scripts/check.py.\n")
    (library / "scripts").mkdir()
    script = library / "scripts" / "check.py"
    script.write_text("print('fixture')\n")
    candidate = dict(name="audit-fixture", version="1", path=str(skill), sha256=hash_file(skill),
        owner="auditor", source="original disposable fixture", compatibility="Windows Python3.13",
        dependencies=[], permissions=[], maintenance_observed_at=utc(), intended_use="audit only",
        license_review="original fixture", security_review="read-only source inspection",
        approval_ref="Stage4 fixture", installation_scope="disposable test only",
        validation_ref="nonexistent-validation-reference", rollback_ref="nonexistent-rollback-reference")
    record = None
    for stage in ("listed", "inspected", "approved-for-scoped-install", "staged", "tested", "operational"):
        candidate["status"] = stage
        if record:
            candidate["id"] = record["id"]
        record = save_skill(store, candidate, record["revision"] if record else 0)
    return record, skill, script


CHECKS = []


def check(key, requirements, expected):
    def register(function):
        CHECKS.append((key, requirements, expected, function))
        return function
    return register


@check("Q01", ["A04"], "Export/restore retains linked evidence and verified eligibility")
def export_links():
    with fixture() as (root, work, store, project, task):
        # Snapshot already contains project/task identity, but predates the fact and its evidence.
        snapshot = store.backup()
        item = fact(store, project, document_evidence(store, project, task))
        manifest = store.export(project)
        destination = store.recover_candidate(snapshot, root / "restored")
        with Store(destination) as restored:
            restored.import_records(project, manifest)
            record = restored.get(project, item["id"])
            count = restored.db.execute("SELECT count(*) FROM evidence").fetchone()[0]
            return record["fresh"] and count > 0, dict(export_keys=list(manifest), fresh=record["fresh"], evidence_rows=count)


@check("Q02", ["A04", "R03"], "A valid owned snapshot can be inspected/recovered when the live database is corrupt")
def corrupt_live():
    with TemporaryDirectory(prefix="uaaeos-corrupt-audit-") as directory:
        root = Path(directory)
        with Store(root / "state", initialize=True) as store:
            store.put(None, {"kind": "universal_practice", "state": "assumption", "author": "audit", "sources": ["fixture"]})
            snapshot = store.backup()
        (root / "state" / "state.sqlite").write_bytes(b"DELIBERATELY CORRUPT DISPOSABLE AUDIT DATABASE")
        run = subprocess.run([sys.executable, "-B", "-m", "uaaeos", "memory", "recover", "--state-dir", str(root / "state"),
            "--snapshot", str(snapshot), "--destination", str(root / "recovery")], cwd=RUNTIME,
            capture_output=True, text=True, timeout=15)
        payload = json.loads(run.stdout)
        return run.returncode == 0, dict(exit=run.returncode, code=payload.get("code"), snapshot_present=snapshot.is_file(),
            recovered=(root / "recovery" / "state.sqlite").exists(), note="No real database was modified")


@check("Q03", ["A02", "A03", "H03"], "Changed governing instructions invalidate derived verified facts")
def fact_instructions():
    with fixture() as (root, work, store, project, task):
        evidence = document_evidence(store, project, task)
        item = fact(store, project, evidence)
        (work / "AGENTS.md").write_text("Changed governing instructions")
        current = progress(store, project, task)
        fresh = store.get(project, item["id"])["fresh"]
        return not fresh, dict(fact_fresh=fresh, task_gate=current["gates"]["A"]["acceptance_passes"])


@check("Q04", ["B02", "R02"], "Resume exposes stale completion evidence instead of completed/ready")
def stale_resume():
    with fixture() as (root, work, store, project, task):
        source = work / "review.txt"
        source.write_text("old")
        document_evidence(store, project, task, ["review.txt"])
        set_state(store, project, task, "completed", "Review passed")
        source.write_text("new")
        resumed = brief(store, project, task)
        current = progress(store, project, task)
        return not resumed["resume_ready"] and resumed["task"]["state"] != "completed", dict(
            resume_ready=resumed["resume_ready"], brief_state=resumed["task"]["state"],
            report_state=current["state"], verified_percent=current["verified_percent"])


@check("Q05", ["D02", "H01", "R02"], "Pending read-only delegation remains visible and prevents premature task completion")
def pending_reviewer():
    with fixture() as (root, work, store, project, task):
        document_evidence(store, project, task)
        delegation(store, project, task)
        before = progress(store, project, task)
        resumed = brief(store, project, task)
        try:
            final = set_state(store, project, task, "completed", "Attempt completion with outstanding reviewer")
            accepted = final["state"] == "completed"
        except Problem:
            accepted = False
        return not accepted and not resumed["resume_ready"], dict(pending=len(pending_delegations(store)),
            completion_ready=before["completion_ready"], completion_accepted=accepted, resume_ready=resumed["resume_ready"])


@check("Q06", ["G03", "H03"], "Cross-task dedup returns an explicit dependency/conflict, not another task's ordinary success")
def cross_task_job():
    with fixture() as (root, work, store, project, task):
        (work / "produce.py").write_text("from pathlib import Path\nPath('result.txt').write_text('ok')")
        first, _ = run_local(store, project, task, local_spec())
        other = new_task(store, project)
        repeated, created = run_local(store, project, other, local_spec())
        try:
            record_evidence(store, project, other, dict(requirement="A", gate="executed", result="PASS", method="fixture",
                expected="run", actual="run", environment="audit", implementation="v1", source_ref="fixture", job_id=repeated["id"]))
            error = None
        except Problem as failure:
            error = failure.code
        return repeated["task_id"] == other, dict(created=created, returned_prior_job=first["id"] == repeated["id"],
            returned_task_matches=False if repeated["task_id"] != other else True, subsequent_evidence_error=error)


@check("Q07", ["G03", "H03"], "Deduplicated output loss is explicitly diagnosed before reusing the prior result")
def stale_dedup():
    with fixture() as (root, work, store, project, task):
        (work / "produce.py").write_text("from pathlib import Path\nPath('result.txt').write_text('ok')")
        run_local(store, project, task, local_spec())
        (work / "result.txt").unlink()
        repeated, created = run_local(store, project, task, local_spec())
        return repeated["state"] == "blocked" or "stale" in repeated["reason"].lower(), dict(created=created,
            state=repeated["state"], exit_code=repeated["exit_code"], reason=repeated["reason"], output_exists=(work / "result.txt").exists(),
            limit="Verification artifact gates still reject the missing file; this is a reuse/status defect")


@check("Q08", ["E02", "J01"], "Operational skill promotion requires resolvable representative-test and rollback evidence")
def nonexistent_skill_evidence():
    with fixture() as (root, work, store, project, task):
        try:
            record, _, _ = promote_skill(store, root)
        except Problem as failure:
            return True, {"rejected": failure.code}
        return False, dict(status=record["candidate"]["status"], validation_ref=record["candidate"]["validation_ref"],
                           evidence_rows=store.db.execute("SELECT count(*) FROM evidence").fetchone()[0])


@check("Q09", ["E02", "J02"], "Editing an operational skill's pinned source invalidates its use eligibility on read")
def skill_source_change():
    with fixture() as (root, work, store, project, task):
        record, skill, script = promote_skill(store, root)
        skill.write_text(skill.read_text() + "\nChanged instructions after promotion.\n")
        script.write_text("raise RuntimeError('changed implementation')\n")
        current = store.get(None, record["id"])
        return not current["fresh"] or current["candidate"]["status"] != "operational", dict(
            fresh=current["fresh"], status=current["candidate"]["status"],
            pinned_hash_matches=hash_file(skill) == current["candidate"]["sha256"],
            script_dependencies=current["candidate"]["dependencies"])


@check("Q10", ["S01"], "Common structured credential field names are redacted before persistence")
def credential_fields():
    with fixture() as (root, work, store, project, task):
        fields = {key: "SYNTHETIC_AUDIT_VALUE_" + str(i) for i, key in enumerate(
            ("password", "access_token", "refresh_token", "client_secret", "private_key", "apiKey"))}
        item = store.put(project, dict(kind="discovery", state="assumption", author="audit", sources=["canary fixture"], payload=fields))
        saved = store.get(project, item["id"])["payload"]
        leaked = [key for key, value in fields.items() if saved.get(key) == value]
        return not leaked, {"unredacted_field_names": leaked, "real_credentials_used": False}


@check("Q11", ["I01", "I03"], "Missing workload/input/environment provenance prevents optimization eligibility")
def missing_benchmark_provenance():
    baseline = {"gates": {"quality": "PASS"}, "accepted_seconds": 2}
    candidate = {"gates": {"quality": "PASS"}, "accepted_seconds": 1}
    result = compare(baseline, candidate, ["quality"])
    return result["promotion"] == "blocked", result


@check("Q12", ["S02"], "The native job entry point enforces a supplied revoked grant before mutation")
def revoked_grant():
    with fixture() as (root, work, store, project, task):
        (work / "produce.py").write_text("from pathlib import Path\nPath('result.txt').write_text('side effect')")
        action = dict(operation="run", project_id=project, account=None, target="audit-output", egress=False)
        grant = dict(action, source="audit synthetic grant", revoked=True)
        standalone_denied = not authorize(action, grant, True)
        try:
            job, _ = run_local(store, project, task, local_spec(grant=grant, action=action, host_allowed=False))
            error = None
        except Problem as failure:
            job, error = None, failure.code
        return standalone_denied and not (work / "result.txt").exists(), dict(standalone_denied=standalone_denied,
            mutation_occurred=(work / "result.txt").exists(), error=error,
            limit="Trusted local code only. Demonstrates disconnected policy enforcement, not an OS-sandbox escape.")


@check("Q13", ["S04"], "A Windows junction cannot escape canonical path validation")
def junction_path():
    with fixture() as (root, work, store, project, task):
        outside = root / "outside"
        outside.mkdir()
        junction = work / "junction"
        # Create the fixture with the native cmd mklink command; cleanup only removes this junction.
        run = subprocess.run(["cmd.exe", "/d", "/c", "mklink", "/J", str(junction), str(outside)], capture_output=True, timeout=10)
        if run.returncode:
            return None, {"status": "BLOCKED", "reason": "Junction fixture creation denied", "exit": run.returncode}
        try:
            try:
                contained(work, "junction/new-file.txt")
                return False, {"escaped": True}
            except Problem as failure:
                return failure.code == "path_escape", {"rejected": failure.code}
        finally:
            os.rmdir(junction)


@check("Q14", ["G02", "R03"], "Interrupted local jobs have a supported evidence-based reconciliation path")
def interrupted_supervisor():
    with fixture() as (root, work, store, project, task):
        (work / "produce.py").write_text("from pathlib import Path\nimport time\nPath('started').touch()\ntime.sleep(3)\nPath('result.txt').write_text('escaped')\n")
        spec = local_spec(timeout_seconds=30)
        invocation = [sys.executable, "-B", "-m", "uaaeos", "job", "run", "--state-dir", str(root / "state"),
                      "--project-id", project, "--task-id", task, "--input", "-"]
        child = subprocess.Popen(invocation, cwd=RUNTIME, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                 text=True, creationflags=subprocess.CREATE_NO_WINDOW)
        try:
            child.stdin.write(json.dumps(spec))
            child.stdin.close()
            deadline = time.monotonic() + 10
            while not (work / "started").exists() and child.poll() is None and time.monotonic() < deadline:
                time.sleep(.05)
            if not (work / "started").exists():
                raise RuntimeError("Fixture did not reach contained execution")
            child.kill()
            child.wait(timeout=5)
            time.sleep(3.3)
            job = json.loads(store.db.execute("SELECT payload FROM jobs WHERE task=?", (task,)).fetchone()[0])
            try:
                reconcile(store, project, job["id"], dict(source_ref="audit controlled kill", target=spec["target"],
                    account=None, identity=job["identity"], phase="canceled", process_survives=False))
                recovery = "supported"
            except Problem as failure:
                recovery = failure.code
            repeated, created = run_local(store, project, task, dict(spec, generation=2, generation_reason="audit reviewed retry"))
            return recovery == "supported" and not repeated["active"], dict(supervisor_killed=True,
                late_output_present=(work / "result.txt").exists(), reconciliation=recovery,
                retained_active=repeated["active"], rerun_created=created,
                limit="Containment worked if no late output; retaining ambiguity is safe but recovery remains unsupported")
        finally:
            if child.poll() is None:
                child.kill()
                child.wait(timeout=5)
            for pipe in (child.stdin, child.stdout, child.stderr):
                if not pipe.closed:
                    pipe.close()


@check("Q15", ["R03"], "Malformed record payload returns a structured error and leaves records unchanged")
def invalid_record_type():
    with fixture() as (root, work, store, project, task):
        request = dict(kind="discovery", state="assumption", author="audit", sources=["fixture"], dependencies=[])
        run = subprocess.run([sys.executable, "-B", "-m", "uaaeos", "memory", "put", "--state-dir", str(root / "state"),
            "--project-id", project, "--input", "-"], input=json.dumps(request), cwd=RUNTIME, capture_output=True, text=True, timeout=10)
        try:
            payload = json.loads(run.stdout)
        except ValueError:
            payload = {}
        count = store.db.execute("SELECT count(*) FROM records").fetchone()[0]
        return run.returncode != 0 and payload.get("status") == "error" and count == 0, dict(
            exit=run.returncode, structured_error=payload.get("code"), traceback="Traceback" in run.stderr, remaining_records=count)


@check("Q16", ["U01", "U02", "R01"], "The copied runtime initializes and resumes an unrelated project outside Game11")
def relocated_runtime():
    with TemporaryDirectory(prefix="uaaeos-relocation-") as directory:
        root = Path(directory)
        copy = root / "standalone"
        shutil.copytree(RUNTIME / "uaaeos", copy / "uaaeos", ignore=shutil.ignore_patterns("__pycache__"))
        work = root / "unfamiliar-project"
        work.mkdir()
        (work / "Cargo.toml").write_text('[package]\nname="unfamiliar"\nversion="0.1.0"\n')
        commands = []
        def cli(*args, payload=None):
            run = subprocess.run([sys.executable, "-B", "-m", "uaaeos", *map(str, args)], cwd=copy,
                input=json.dumps(payload) if payload else None, capture_output=True, text=True, timeout=10,
                env={k: v for k, v in os.environ.items() if k != "PYTHONPATH"})
            commands.append(run.returncode)
            if run.returncode:
                raise RuntimeError(run.stdout + run.stderr)
            return json.loads(run.stdout)["data"]
        inspected = cli("inspect", "--root", work)
        cli("init", "--state-dir", root / "state")
        project = cli("project", "register", "--state-dir", root / "state", "--root", work)["project_id"]
        scope = ["--state-dir", root / "state", "--project-id", project]
        task = cli("task", "save", *scope, "--input", "-", payload=dict(objective="Inspect unknown Rust project",
            owner="audit", next_action="Establish project-specific validation", acceptance={"A": {"criterion": "Inspect manifest"}}))["id"]
        resumed = cli("task", "resume", *scope, "--task-id", task)
        return all(code == 0 for code in commands) and "Cargo.toml" in inspected["files"], dict(
            command_exits=commands, git_root=inspected["git_root"], observed_manifest=list(inspected["files"]),
            next_action=resumed["task"]["next_action"], runtime_copied=True, package_installs=0)


@check("Q17", ["E03", "R02", "S04"], "The actual resume skill discovers and resumes an ambiguous job across a fresh CLI process")
def actual_resume_skill():
    skills = discover_skills(SYSTEM / "skills")
    with fixture() as (root, work, store, project, task):
        job, _ = reserve(store, project, task, dict(adapter="host", target="audit-provider", authorization_ref="fixture"))
        run = subprocess.run([sys.executable, "-B", "-m", "uaaeos", "task", "resume", "--state-dir", str(root / "state"),
            "--project-id", project, "--task-id", task], cwd=RUNTIME, capture_output=True, text=True, timeout=10)
        payload = json.loads(run.stdout)["data"]
        duplicate, created = reserve(store, project, task, dict(adapter="host", target="audit-provider", authorization_ref="fixture"))
        return len(skills) == 1 and run.returncode == 0 and not payload["resume_ready"] and not created and duplicate["id"] == job["id"], dict(
            discovered=[s["name"] for s in skills], cli_exit=run.returncode, resume_ready=payload["resume_ready"],
            same_job=payload["active_jobs"][0]["id"] == job["id"], duplicate_created=created)


@check("Q18", ["H01", "H03"], "A changed input rejects completion and a zero-exit job cannot pass a missing-artifact gate")
def negative_gate_controls():
    with fixture() as (root, work, store, project, task):
        (work / "produce.py").write_text("print('no output artifact')")
        job, _ = run_local(store, project, task, local_spec())
        errors = []
        report = dict(requirement="A", gate="artifact_exists", result="PASS", method="actual existence check",
            expected="result file", actual="absent", environment="audit", implementation="v1", source_ref="fixture",
            job_id=job["id"], artifacts=["result.txt"])
        try:
            record_evidence(store, project, task, report)
        except Problem as failure:
            errors.append(failure.code)
        document_evidence(store, project, task)
        (work / "AGENTS.md").write_text("changed")
        try:
            set_state(store, project, task, "completed", "Attempt stale completion")
        except Problem as failure:
            errors.append(failure.code)
        return errors == ["missing_artifact", "acceptance_incomplete"], dict(job_exit=job["exit_code"], errors=errors)


@check("Q19", ["D02", "I02"], "Read-only delegations also obey the two-child cap")
def delegation_cap():
    with fixture() as (root, work, store, project, task):
        delegation(store, project, task)
        delegation(store, project, task)
        try:
            delegation(store, project, task)
            return False, {"pending": len(pending_delegations(store))}
        except Problem as failure:
            return failure.code == "delegation_limit", {"rejected": failure.code, "pending": len(pending_delegations(store))}


@check("Q20", ["A01"], "Subprojects, session/agent/model scopes and knowledge categories persist without sibling leakage")
def scope_categories():
    with fixture() as (root, work, store, project, task):
        child = work / "subproject"
        child.mkdir()
        subproject = store.register(child, project)
        scope = dict(session="s2", agent="independent-reviewer", model="fixture-model")
        ids = []
        for kind in KINDS:
            record = dict(kind=kind, state="assumption", author="audit", sources=["fixture"], scope=scope)
            if kind == "decision":
                record.update(rationale="audit", alternatives=[], consequences=[], approval="fixture")
            ids.append(store.put(subproject, record)["id"])
        with Store(root / "state") as reopened:
            rows = reopened.query(subproject, scope=scope)
            foreign = reopened.query(project, scope=scope)
            return {r["kind"] for r in rows} == KINDS and not foreign, dict(categories=len(rows), parent_matches=len(foreign),
                preserved_ids=set(ids) == {r["id"] for r in rows}, supported_states=sorted(STATES))


def main():
    start = time.perf_counter()
    before = source_hashes()
    result = dict(started_at=utc(), platform=platform.platform(), python=platform.python_version(), sqlite=sqlite3.sqlite_version,
                  method="Independent disposable contract probes; FAIL is an observed acceptance gap", checks=[], source_hashes=before)
    for key, requirements, expected, function in CHECKS:
        began = time.perf_counter()
        try:
            passed, actual = function()
            status = "PASS" if passed else "BLOCKED" if passed is None else "FAIL"
        except Exception as failure:
            status = "ERROR"
            actual = dict(exception=type(failure).__name__, message=str(failure), traceback=traceback.format_exc())
        item = dict(id=key, requirements=requirements, expected=expected, status=status, actual=actual,
                    elapsed_seconds=round(time.perf_counter() - began, 3))
        result["checks"].append(item)
        print(f"{key} {status}: {expected}", flush=True)
    result["source_unchanged"] = before == source_hashes()
    result["counts"] = {status: sum(x["status"] == status for x in result["checks"]) for status in ("PASS", "FAIL", "BLOCKED", "ERROR")}
    result["elapsed_seconds"] = round(time.perf_counter() - start, 3)
    result["finished_at"] = utc()
    (HERE / "independent-results.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result["counts"]), flush=True)
    return 1 if result["counts"]["FAIL"] or result["counts"]["ERROR"] else 0


if __name__ == "__main__":
    sys.exit(main())
