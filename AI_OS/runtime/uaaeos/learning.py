"""Measured task retrospectives and bounded failure diagnosis."""
from datetime import datetime
import json
from pathlib import Path

from .context import get_task
from .core import Problem, digest, hash_file, utc
from .policy import contained, redact
from .metrics import collect
from .verification import progress

RETROSPECTIVE_FIELDS = ("worked", "failed", "rework", "instruction_gaps", "model_assessment",
                        "context_assessment", "optimization", "acceptance_assessment")


def retrospective(store, project, task_id, payload):
    with store.transaction():
        return save_retrospective(store, project, task_id, payload)


def execution_checkpoint(store, task_id):
    jobs = [json.loads(row[0]) for row in store.db.execute("SELECT payload FROM jobs WHERE task=? ORDER BY id", (task_id,))]
    proofs = [row[0] for row in store.db.execute("SELECT payload FROM evidence WHERE task=? ORDER BY rowid", (task_id,))]
    return digest({"jobs": [{key: job.get(key) for key in ("id", "revision", "identity", "state", "active", "exit_code", "output_fingerprints")}
                            for job in jobs], "evidence": proofs})


def save_retrospective(store, project, task_id, payload):
    from .activation import compile_request
    from .adapters import discover_profile
    from .execution import get_job
    from .policy import contained

    task = get_task(store, project, task_id)
    if any(not isinstance(payload.get(key), str) or not payload[key].strip() for key in RETROSPECTIVE_FIELDS):
        raise Problem("retrospective_contract", "Evaluate what worked, failures, rework, gaps, model, context, optimization and acceptance.")
    job_ids = payload.get("job_ids", [])
    jobs = [get_job(store, project, ref) for ref in job_ids]
    if not jobs or any(job["task_id"] != task_id or not job["identity"] or job["active"] for job in jobs):
        raise Problem("retrospective_source", "Bind the retrospective to actual jobs in this task.", 3)
    skill_uses = payload.get("skill_uses", [])
    for key in ("human_interventions", "rework_actions", "defects", "escaped_defects"):
        if payload.get(key) is not None and (type(payload[key]) is not int or payload[key] < 0):
            raise Problem("retrospective_metric", "Observed counts must be nonnegative integers or unknown.")
    for use in skill_uses:
        if (not all(use.get(key) for key in ("name", "path", "sha256", "job_id"))
                or use["job_id"] not in job_ids or use.get("result") not in {"PASS", "FAIL", "BLOCKED"}):
            raise Problem("skill_measurement", "Record source identity and the associated observed job for skill outcomes.")
        path = Path(use["path"])
        from .core import hash_file
        if not path.is_absolute() or not path.is_file() or hash_file(path) != use["sha256"]:
            raise Problem("skill_measurement", "Skill source identity has changed or is unavailable.", 3)
    record_id = "retrospective-" + task_id
    try:
        old = store.get(project, record_id, raw=True)
    except Problem as error:
        if error.code != "unknown_record":
            raise
        old = None
    snapshot = dict(payload, task_revision=task["revision"], job_ids=job_ids, accepted=True,
                    execution_checkpoint=execution_checkpoint(store, task_id))
    record = store.put(project, {"id": record_id, "kind": "session_context", "state": "assumption",
                                "author": "host retrospective", "sources": job_ids, "evaluation": snapshot},
                       old["revision"] if old else 0)
    improvement = payload.get("improvement")
    child_id = None
    if improvement and payload.get("create_improvement") is True:
        if not payload.get("authorization_ref") or not payload.get("rollback_ref"):
            raise Problem("improvement_authority", "A controlled improvement needs authorization and a local rollback source.", 3)
        contained(store.project(project), payload["rollback_ref"]).resolve(strict=True)
        if payload.get("project_work_pending"):
            raise Problem("improvement_deferred", "Prioritize the pending user objective before another improvement.", 3)
        profile = discover_profile(store, project, store.project(project))
        child, _ = compile_request(store, project, improvement, profile, priority=80)
        child_id = child["id"]
        store.event("improvement_linked", {"parent": task_id, "child": child_id, "retrospective": record_id,
                                         "authorization_ref": payload["authorization_ref"],
                                         "rollback_ref": payload["rollback_ref"]}, project, task_id)
    store.event("retrospective_recorded", {"record_id": record_id, "skill_uses": skill_uses,
                                         "human_interventions": payload.get("human_interventions"),
                                         "rework_actions": payload.get("rework_actions"),
                                         "defects": payload.get("defects"), "escaped_defects": payload.get("escaped_defects")},
                project, task_id)
    return {"retrospective_id": record_id, "revision": record["revision"], "improvement_task_id": child_id}


def retrospective_current(store, project, task):
    try:
        record = store.get(project, "retrospective-" + task["id"])
        evaluation = record["evaluation"]
        return (evaluation.get("accepted") is True and evaluation["task_revision"] == task["revision"]
                and evaluation.get("execution_checkpoint") == execution_checkpoint(store, task["id"]))
    except Problem:
        return False


def record_outcome(store, project, task_id, receipt=None):
    receipt = receipt or {}
    record_id = "outcome-" + task_id
    try:
        old = store.get(project, record_id, raw=True)
    except Problem as error:
        if error.code != "unknown_record":
            raise
        old = None
    task, report = get_task(store, project, task_id), progress(store, project, task_id)
    jobs = [json.loads(row[0]) for row in store.db.execute("SELECT payload FROM jobs WHERE task=?", (task_id,))]
    times = [row[0] for row in store.db.execute("SELECT at FROM events WHERE task=? ORDER BY sequence", (task_id,))]
    telemetry = {key: receipt.get(key) for key in ("actual_model", "actual_effort", "input_tokens", "output_tokens",
                                                  "provider_cost", "currency", "provider_receipt_ref")}
    for key in ("input_tokens", "output_tokens"):
        if telemetry[key] is not None and (type(telemetry[key]) is not int or telemetry[key] < 0):
            raise Problem("telemetry_contract", "Token counts must be nonnegative measured integers.")
    cost = telemetry["provider_cost"]
    if cost is not None and (type(cost) not in {int, float} or cost < 0 or not telemetry["currency"]):
        raise Problem("telemetry_contract", "Measured cost needs a nonnegative value and currency.")
    if any(value is not None for value in telemetry.values()) and (
            not telemetry["provider_receipt_ref"] or not receipt.get("source")):
        raise Problem("telemetry_provenance", "Model telemetry needs an observed provider receipt and source.", 3)
    if old and not receipt:
        telemetry = old["snapshot"]["telemetry"]
    failed = [job for job in jobs if job["state"] in {"failed", "timed out", "stalled", "blocked"}]
    snapshot = {
        "task_id": task_id, "task_revision": task["revision"], "category": receipt.get("category", "engineering"),
        "accepted": report["state"] == "completed" and report["completion_ready"],
        "requirement_count": len(task["acceptance"]), "requirements_passed": len(report["requirements_passed"]),
        "metrics": collect(store, task_id), "telemetry": telemetry,
        "elapsed_wall_seconds": (datetime.fromisoformat(times[-1]) - datetime.fromisoformat(times[0])).total_seconds() if times else None,
        "failure_job_ids": [job["id"] for job in failed],
        "human_interventions": receipt.get("human_interventions"),
        "quality": receipt.get("quality"), "escaped_defects": receipt.get("escaped_defects"),
        "lessons": receipt.get("lessons", []), "reuse_candidates": receipt.get("reuse_candidates", []),
        "promotion": "requires a separately authorized task, regression evidence and rollback",
        "source": receipt.get("source", "UAAEOS task, job and acceptance records"),
    }
    if old and not receipt:
        for key in ("category", "human_interventions", "quality", "escaped_defects", "lessons", "reuse_candidates", "source"):
            snapshot[key] = old["snapshot"][key]
    if old and old["snapshot"] == snapshot:
        return old
    return store.put(project, {"id": record_id, "kind": "session_context",
                              "state": "assumption", "author": "measured retrospective",
                              "sources": [snapshot["source"]], "snapshot": snapshot}, old["revision"] if old else 0)


def diagnose(store, project, task_id):
    task = get_task(store, project, task_id)
    jobs = [json.loads(row[0]) for row in store.db.execute("SELECT payload FROM jobs WHERE task=?", (task_id,))]
    observations = []
    for job in jobs:
        if job["active"] or job["exit_code"] == 0:
            continue
        kind = "execution" if job["exit_code"] is None else "command"
        if "authoriz" in job["reason"].casefold():
            kind = "authority"
        observation = {"job_id": job["id"], "state": job["state"], "exit_code": job["exit_code"],
                       "category": kind, "reason": job["reason"], "log_refs": job["log_refs"],
                       "attempt": job["attempt"], "next_action": "Read the exact stderr/stdout, identify new diagnostic evidence and repair the affected component."}
        observation["error_excerpt"] = None
        for stream in ("stderr", "stdout"):
            ref = job["log_refs"].get(stream)
            if not ref:
                continue
            try:
                path = contained(store.root, ref["file"])
                expected = contained(store.root, f"jobs/{job['id']}.{stream}.log")
                if path != expected:
                    raise Problem("log_scope", "Use the owned job's recorded output file.", 3)
                with path.open("rb") as source:
                    source.seek(0, 2)
                    source.seek(max(0, source.tell() - 5120))
                    excerpt = redact(source.read().decode("utf-8", errors="replace"))[-2400:]
                if excerpt:
                    observation.update(error_excerpt=excerpt, log_sha256=hash_file(path), excerpt_source=str(path))
                    break
            except (OSError, Problem):
                observation["log_excerpt_error"] = "The owned log is unavailable or outside its exact output scope."
        prior = [other for other in observations if other["reason"] == observation["reason"]]
        observation["retry_allowed"] = len(prior) < 2
        if not observation["retry_allowed"]:
            observation["next_action"] = "Change strategy or record the exact blocker before another attempt."
        observations.append(observation)
    return {"task_id": task_id, "failures": observations, "report": progress(store, project, task_id),
            "execution": "The current host performs the scoped repair and submits its new evidence."}


def performance_registry(store, project):
    records = store.query(project, include_stale=True, limit=200)
    samples = [record["snapshot"] for record in records if "snapshot" in record]
    models = {}
    for sample in samples:
        model = sample["telemetry"]["actual_model"]
        if not model:
            continue
        models.setdefault(model, []).append(sample)
    task_ids = [row[0] for row in store.db.execute("SELECT id FROM tasks WHERE project=?", (project,))]
    reports = [progress(store, project, task_id) for task_id in task_ids]
    done = sum(report["state"] == "completed" and report["completion_ready"] for report in reports)
    total_requirements = sum(report["denominator"] for report in reports)
    passed_requirements = sum(report["numerator"] for report in reports)
    return {"samples": samples, "models": models, "measured_task_count": len(samples),
            "accepted_task_count": sum(sample["accepted"] for sample in samples),
            "registered_tasks": len(task_ids),
            "currently_accepted_task_rate": done / len(task_ids) if task_ids else None,
            "weighted_requirement_completion_rate": passed_requirements / total_requirements if total_requirements else None,
            "limitations": ["Missing provider receipts leave token and cost values unknown.",
                            "Historical task scope and observation provenance govern comparisons."]}
