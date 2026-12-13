from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from threading import Thread
from time import monotonic, sleep

from .authority import require_approval, scope
from .context import get_task, source_changes
from .core import Problem, digest, encode, hash_file, identifier, utc
from .policy import authorize, contained, redact

STATES = {"running", "waiting", "blocked", "failed", "timed out", "stalled", "completed", "awaiting approval"}
POLL_BACKOFF = (2, 4, 8, 16, 30)
TERMINAL_RECEIPTS = {"exited", "canceled", "not_submitted"}


def fingerprints(root, paths):
    results = {}
    for path in paths:
        candidate = contained(root, path)
        results[path] = hash_file(candidate) if candidate.is_file() else None
    return results


def check_execution_authority(project, spec):
    if spec.get("execution_trust", "first_party") != "first_party":
        raise Problem("skill_isolation_unavailable", "The native supervisor cannot execute an untrusted package.", 3)
    ref = spec.get("authorization_ref")
    if not isinstance(ref, str) or not ref.strip():
        raise Problem("job_authorization", "The host must supply an authorization reference.", 3)
    if ("host_allowed" in spec and (spec["host_allowed"] is not True or "grant" not in spec)
            or "action" in spec and "grant" not in spec):
        raise Problem("job_authorization", "Host authorization was denied or is incomplete.", 3)
    if "grant" in spec:
        action = dict(operation="run" if spec.get("adapter") == "local" else "reserve",
                      project_id=project, account=spec.get("account"),
                      target=spec.get("target"), egress=spec.get("egress", False))
        if ("action" in spec and spec["action"] != action
                or not authorize(action, spec["grant"], spec.get("host_allowed"))):
            raise Problem("job_authorization", "The host grant does not authorize this execution.", 3)


def resolve_command(root, argv):
    if not argv or not isinstance(argv, list) or any(not isinstance(arg, str) or "\x00" in arg for arg in argv):
        raise Problem("argv", "Use a list of command arguments.")
    path = Path(argv[0])
    executable = str(contained(root, path)) if path.parent != Path(".") and not path.is_absolute() else argv[0]
    resolved = shutil.which(executable)
    if not resolved or Path(resolved).suffix.casefold() != ".exe":
        raise Problem("executable_unavailable", "Use an available native Windows executable.", 3)
    return [str(Path(resolved).resolve(strict=True)), *argv[1:]]


def approval_scope(store, task, spec, command=None):
    root = store.project(task["project_id"])
    cwd = contained(root, spec.get("cwd", "."))
    inputs = fingerprints(root, spec.get("inputs", []))
    if spec.get("adapter") == "local":
        command = command or resolve_command(root, spec.get("argv"))
        command = dict(argv=command, executable_sha256=hash_file(command[0]))
    return scope(task, spec, cwd, inputs, command)


def validate_execution_approval(store, project, task_id, spec, command=None):
    check_execution_authority(project, spec)
    task = get_task(store, project, task_id)
    if source_changes(store, task):
        raise Problem("instructions_changed", "Review changed instructions before starting new work.", 3)
    fingerprint = approval_scope(store, task, spec, command)
    require_approval(store, spec["authorization_ref"], fingerprint)
    return fingerprint


def reserve(store, project, task, spec, *, supervisor=None):
    check_execution_authority(project, spec)
    current = get_task(store, project, task)
    if current.get("prompt_ref"):
        if not current.get("plan_finalized"):
            raise Problem("plan_required", "Finalize project-specific verification and stages before execution.", 3)
        from .verification import progress
        names = spec.get("requirements")
        if (not isinstance(names, list) or not names
                or any(not isinstance(name, str) or name not in current["acceptance"] for name in names)):
            raise Problem("job_requirements", "Bind compiled-task execution to its original requirement IDs.", 3)
        passed = progress(store, project, task)["requirements_passed"]
        for name in names:
            rule = current["acceptance"][name]
            allowed = passed if rule["stage"] in {"deployed", "publicly_verified", "physically_tested"} else [*passed, *names]
            if any(dep not in allowed for dep in rule.get("depends_on", [])):
                raise Problem("job_prerequisites", "Verify execution prerequisites before starting this requirement.", 3)
    if current["authorization_refs"] and spec["authorization_ref"] not in current["authorization_refs"]:
        raise Problem("job_authorization", "The task does not authorize this host reference.", 3)
    if source_changes(store, current):
        raise Problem("instructions_changed", "Review changed instructions before starting new work.", 3)
    root = store.project(project)
    cwd = contained(root, spec.get("cwd", "."))
    if not cwd.is_dir() or spec.get("adapter") not in {"local", "host"} or not spec.get("authorization_ref"):
        raise Problem("job_contract", "Specify an adapter, valid working directory and authorization reference.")
    timeout = spec.get("timeout_seconds", 120)
    if type(timeout) is not int or not 1 <= timeout <= 86400:
        raise Problem("job_deadline", "Specify a deadline between 1 and 86400 seconds.")
    if not spec.get("target"):
        raise Problem("job_target", "Specify the intended operation target.")
    inputs = fingerprints(root, spec.get("inputs", []))
    if any(value is None for value in inputs.values()):
        raise Problem("missing_input", "A declared job input is missing.", 3)
    artifacts = fingerprints(root, spec.get("artifacts", []))
    clean = redact(spec)
    if clean != spec:
        raise Problem("job_secrets", "Use a credential reference outside job payloads.", 3)
    generation = spec.get("generation", 1)
    if type(generation) is not int or generation < 1 or (generation > 1 and not spec.get("generation_reason")):
        raise Problem("job_generation", "An intentional rerun needs a positive generation and reason.")
    operation = {key: spec.get(key) for key in ("adapter", "target", "account", "argv", "artifacts")}
    operation.update(project=project, cwd=str(cwd), inputs=inputs)
    operation_key = digest(operation)
    dedup = digest([operation_key, generation, task])
    job = dict(
        id=identifier(), project_id=project, task_id=task, task_revision=current["revision"], spec=clean, cwd=str(cwd),
        dedup_key=dedup, operation_key=operation_key, inputs=inputs, prior_artifacts=artifacts,
        reserved_at=utc(), identity=None, started_at=None, expected_seconds=spec.get("expected_seconds"),
        deadline=(datetime.now(timezone.utc) + timedelta(seconds=timeout)).isoformat(),
        active=True, state="waiting", reason="Reserved. Awaiting an execution identity.", revision=1,
        exit_code=None, process_survives=None, progress_at=None, next_poll_seconds=2,
        heartbeat_at=None, last_output_at=None, log_refs={}, attempt=generation,
    )
    if supervisor:
        job.update(supervisor=supervisor, containment_name="Local\\UAAEOS-" + job["id"])
    with store.transaction():
        job["approval_scope"] = validate_execution_approval(store, project, task, spec)
        if get_task(store, project, task)["revision"] != current["revision"]:
            raise Problem("revision_conflict", "The task changed while reserving the job.", 6)
        prior = store.db.execute("SELECT payload FROM jobs WHERE dedup_key=?", (dedup,)).fetchone()
        if prior:
            return prior_observation(root, json.loads(prior[0])), False
        for row in store.db.execute("SELECT j.payload FROM jobs j JOIN tasks t ON t.id=j.task WHERE t.project=?", (project,)):
            old = json.loads(row[0])
            if old["operation_key"] != operation_key:
                continue
            if old["task_id"] == task and (old["active"] or old["attempt"] == generation):
                return prior_observation(root, old), False
            if old["task_id"] != task and (old["active"] or old["attempt"] >= generation):
                # A task can request a reviewed new generation after the other owner is terminal.
                return dict(job, id=None, active=False, state="blocked", dependency_job_id=old["id"],
                            reason="The same operation belongs to another task. Review the prior job before retrying."), False
        store.db.execute("INSERT INTO jobs VALUES(?,?,?,?,?)", (job["id"], task, dedup, 1, encode(job)))
        store.event("job_reserved", {"id": job["id"]}, project, task)
    return job, True


def prior_observation(root, job):
    if (not job["active"] and job["exit_code"] == 0 and job["spec"]["adapter"] == "local"
            and (fingerprints(root, job["inputs"]) != job["inputs"]
                 or fingerprints(root, job["prior_artifacts"]) != job.get("output_fingerprints"))):
        return dict(job, state="blocked", reason="Prior output is stale. Review before requesting a new generation.")
    return job


def get_job(store, project, job_id):
    row = store.db.execute(
        "SELECT j.payload FROM jobs j JOIN tasks t ON t.id=j.task WHERE t.project=? AND j.id=?", (project, job_id)
    ).fetchone()
    if not row:
        raise Problem("unknown_job", "No job in the selected project.", 3)
    return json.loads(row[0])


def update(store, job, **changes):
    revised = dict(job, **changes)
    revised["revision"] += 1
    with store.transaction():
        result = store.db.execute("UPDATE jobs SET revision=?,payload=? WHERE id=? AND revision=?",
                                  (revised["revision"], encode(revised), job["id"], job["revision"]))
        if result.rowcount != 1:
            raise Problem("revision_conflict", "The job was updated concurrently. Read the current observation.", 6)
        if "state" in changes and changes["state"] != job["state"]:
            store.event("job_state", {"id": job["id"], "state": changes["state"], "reason": changes.get("reason")},
                        job["project_id"], job["task_id"])
    return revised


def reconcile(store, project, job_id, receipt):
    job = get_job(store, project, job_id)
    if not job["active"]:
        return job
    if not receipt.get("source_ref") or receipt.get("target") != job["spec"]["target"] or (
        receipt.get("account") != job["spec"].get("account")
    ):
        raise Problem("job_target", "The receipt must identify the authorized target and its source.", 3)
    identity = receipt.get("identity")
    if job["identity"] and identity != job["identity"]:
        raise Problem("job_identity", "The receipt identifies a different execution.", 3)
    if job["spec"]["adapter"] == "local":
        return reconcile_local(store, job, receipt)
    phase = receipt.get("phase")
    terminal = phase in TERMINAL_RECEIPTS and receipt.get("process_survives") is False
    if terminal and phase != "not_submitted" and not identity:
        raise Problem("job_identity", "Terminal receipt requires an execution identity.", 3)
    if phase == "not_submitted" and job["identity"]:
        raise Problem("job_identity", "An identified execution cannot be reconciled as unsubmitted.", 3)
    poll_count = min(job.get("poll_count", 0) + 1, len(POLL_BACKOFF) - 1)
    deadline = datetime.fromisoformat(job["deadline"]) <= datetime.now(timezone.utc)
    promised = job["spec"].get("progress_interval_seconds")
    progress = receipt.get("progress_at") or job["progress_at"] or job["reserved_at"]
    stalled = (promised and phase == "alive" and
               datetime.now(timezone.utc) - datetime.fromisoformat(progress) > timedelta(seconds=2 * promised))
    if terminal:
        state = "waiting" if phase == "exited" and receipt.get("exit_code") == 0 else "failed"
    elif deadline:
        state = "timed out"
    elif stalled:
        state = "stalled"
    elif phase == "alive" and identity:
        state = "running"
    else:
        state = "blocked"
    result = update(store, job, identity=identity, active=not terminal, state=state,
                  reason="Host observation: " + str(phase), receipt=redact(receipt),
                  started_at=job["started_at"] or (utc() if identity else None),
                  heartbeat_at=utc(), progress_at=progress, exit_code=receipt.get("exit_code"),
                  process_survives=receipt.get("process_survives"),
                  next_poll_seconds=None if terminal or deadline else POLL_BACKOFF[poll_count], poll_count=poll_count)
    if terminal:
        store.event("recovery_outcome", {"job_id": job["id"], "attempt": job["attempt"],
                                        "reconciled": True, "phase": phase}, project, job["task_id"])
    return result


def reconcile_local(store, job, receipt):
    if (os.name != "nt" or not job.get("supervisor") or not job.get("containment_name")
            or receipt.get("phase") != "canceled" or receipt.get("process_survives") is not False
            or receipt.get("identity") != job["identity"]):
        raise Problem("local_ownership", "Local recovery needs an owned reservation and a reviewed cancellation.", 3)
    from .platform_windows import job_has_processes, process_matches

    try:
        live = (process_matches(job["supervisor"]) or process_matches(job["identity"])
                or job_has_processes(job["containment_name"]))
    except OSError as error:
        raise Problem("local_ownership", "Windows could not verify that the owned job ended.", 3) from error
    if live:
        raise Problem("local_active", "The owned supervisor or worker is still active.", 3)
    # A dead container cannot prove what the command wrote before it stopped.
    result = update(store, job, active=False, state="failed", reason="Abandoned after verified local interruption.",
                  process_survives=False, exit_code=None, next_poll_seconds=None, receipt=redact(receipt))
    store.event("recovery_outcome", {"job_id": job["id"], "attempt": job["attempt"], "reconciled": True,
                                    "phase": "verified local interruption"}, job["project_id"], job["task_id"])
    return result


def capture(stream, output, canaries):
    """Drain bounded lines and retain sanitized head and tail excerpts."""
    from collections import deque

    head, tail = [], deque()
    head_bytes = tail_bytes = omitted = 0
    inside_key = False
    for first in iter(lambda: stream.readline(16385), b""):
        if b"-----BEGIN " in first and b"PRIVATE KEY-----" in first:
            inside_key = True
        if inside_key:
            omitted += len(first)
            if b"-----END " in first and b"PRIVATE KEY-----" in first:
                inside_key = False
            continue
        if len(first) > 16384:
            omitted += len(first)
            while first and not first.endswith(b"\n"):
                first = stream.readline(16385)
                omitted += len(first)
            continue
        clean = redact(first.decode("utf-8", errors="replace"), canaries)
        size = len(clean.encode("utf-8"))
        if head_bytes + size <= 1024 * 1024 and not tail:
            head.append(clean)
            head_bytes += size
            continue
        tail.append((clean, size))
        tail_bytes += size
        while tail_bytes > 1024 * 1024:
            _, size = tail.popleft()
            omitted += size
            tail_bytes -= size
    output.update(text="".join(head) + "".join(line for line, _ in tail), omitted_bytes=omitted, observed_at=utc())


def run_local(store, project, task, spec, heartbeat=None, canaries=()):
    if os.name != "nt":
        raise Problem("containment_unavailable", "The tested local process containment adapter targets Windows.", 3)
    if spec.get("adapter") != "local" or spec.get("trusted_local") is not True or spec.get("egress"):
        raise Problem("local_scope", "Use a reviewed local command with no declared egress.", 3)
    check_execution_authority(project, spec)
    output_policy = spec.get("output_policy", "sanitize")
    if output_policy not in ("sanitize", "discard"):
        raise Problem("job_output_policy", "Select sanitized logs or discard output.", 3)
    argv = spec.get("argv")
    if not argv or not isinstance(argv, list) or any(not isinstance(arg, str) or "\x00" in arg for arg in argv):
        raise Problem("argv", "Use a list of command arguments.")
    if redact(argv, canaries) != argv:
        raise Problem("job_secrets", "Keep sensitive values out of argument lists.", 3)
    root = store.project(project)
    cwd = contained(root, spec.get("cwd", "."))
    command = resolve_command(root, argv)
    launch = (encode({"argv": command, "cwd": str(cwd)}) + "\n").encode("utf-8")
    if len(launch) > 65536:
        raise Problem("argv_size", "The launch specification exceeds 64 KiB.")
    from .platform_windows import WindowsJob, job_has_processes, supervisor_identity

    job, created = reserve(store, project, task, spec, supervisor=supervisor_identity())
    if not created:
        return job, False

    container, process = None, None
    threads, outputs = [], {"stdout": {}, "stderr": {}}
    timed_out = started = False
    failure = None
    start = monotonic()
    try:
        container = WindowsJob(job["containment_name"])
        # Preserve only the environment needed by common local runtimes.
        names = {"SYSTEMROOT", "WINDIR", "PATH", "PATHEXT", "TEMP", "TMP", "SYSTEMDRIVE",
                 "USERPROFILE", "HOMEDRIVE", "HOMEPATH", "LOCALAPPDATA", "APPDATA"}
        env = {key: value for key, value in os.environ.items() if key.upper() in names}
        process = subprocess.Popen(
            [sys.executable, "-B", str(Path(__file__).with_name("execution_worker.py")), job["containment_name"]],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE if output_policy == "sanitize" else subprocess.DEVNULL,
            stderr=subprocess.PIPE if output_policy == "sanitize" else subprocess.DEVNULL, env=env,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        creation = container.assign(process)
        job = update(store, job, identity={"pid": process.pid, "filetime": creation}, started_at=utc(),
                     state="running", reason="Contained worker is executing.", process_survives=True)
        for name in outputs if output_policy == "sanitize" else ():
            thread = Thread(target=capture, args=(getattr(process, name), outputs[name], canaries), daemon=True)
            thread.start()
            threads.append(thread)
        with store.transaction():
            validate_execution_approval(store, project, task, spec, command)
            process.stdin.write(launch)
            process.stdin.close()
        started = True
        next_heartbeat = start
        end = start + spec.get("timeout_seconds", 120)
        while process.poll() is None:
            now = monotonic()
            if now >= end:
                timed_out = True
                container.terminate()
                break
            if now >= next_heartbeat:
                job = update(store, job, heartbeat_at=utc())
                if heartbeat:
                    heartbeat(job)
                next_heartbeat = now + 2
            try:
                process.wait(timeout=min(.25, max(.01, end - now)))
            except subprocess.TimeoutExpired:
                pass
    except Problem as error:
        if error.code not in ("job_authorization", "instructions_changed"):
            raise
        failure = "Host authorization expired or was revoked before launch."
    except OSError as error:
        failure = "Worker launch, containment or cancellation failed."
        if getattr(error, "winerror", None):
            failure += f" Windows error {error.winerror}."
    finally:
        if container:
            container.close()
        if process:
            if not started and process.poll() is None:
                # Before the launch handshake only the exact shim can be alive.
                process.kill()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                failure = "Process termination could not be confirmed."
            for thread in threads:
                thread.join(2)
            for stream in (process.stdin, process.stdout, process.stderr):
                if stream is not None and not stream.closed:
                    stream.close()

    survivors = process is not None and process.poll() is None
    if container and not survivors:
        try:
            limit = monotonic() + 2
            survivors = job_has_processes(job["containment_name"])
            while survivors and monotonic() < limit:
                sleep(.05)
                survivors = job_has_processes(job["containment_name"])
        except OSError:
            survivors = True
            failure = "Termination of the contained process tree could not be verified."
    log_refs = {}
    log_root = contained(store.root, "jobs")
    if threads and not survivors:
        log_root.mkdir(exist_ok=True)
        for name, captured in outputs.items():
            if "text" in captured:
                path = contained(log_root, f"{job['id']}.{name}.log")
                path.write_text(captured["text"], encoding="utf-8")
                log_refs[name] = {"file": str(path), "omitted_bytes": captured["omitted_bytes"]}
    if timed_out:
        state, reason = "timed out", failure or "The deadline expired."
    elif failure:
        state, reason = "blocked", failure
    elif process.returncode:
        state, reason = "failed", "The command returned a nonzero exit."
    else:
        state, reason = "waiting", "Command exited. Acceptance still needs evidence."
    return update(store, job, state=state, reason=reason, active=survivors,
                  exit_code=process.returncode if process and started else None, process_survives=survivors,
                  output_fingerprints=fingerprints(root, spec.get("artifacts", [])),
                  elapsed_seconds=monotonic() - start, log_refs=log_refs,
                  last_output_at=max((item.get("observed_at", "") for item in outputs.values() if item.get("text")), default=None),
                  next_poll_seconds=None), True
