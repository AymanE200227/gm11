import json

from .context import get_task
from .core import Problem, utc


def record_metric(store, project, metric, expected=0):
    required = ("name", "unit", "source", "collection", "classification", "workload", "sample_count")
    if any(key not in metric for key in required) or metric["classification"] not in {"measured", "estimated", "unknown"}:
        raise Problem("metric_contract", "Record the metric source, unit, classification, workload and sample count.")
    value = metric.get("value")
    if metric["classification"] == "unknown" and value is not None:
        raise Problem("metric_unknown", "Leave a value null when it is unknown.")
    if metric["classification"] != "unknown" and (
        type(value) not in {int, float} or not metric["source"] or metric["sample_count"] < 1
    ):
        raise Problem("metric_provenance", "A measured or estimated number needs a source and sample.")
    if metric.get("task_id"):
        get_task(store, project, metric["task_id"])
    return store.put(project, {"id": metric.get("id"), "kind": "metric", "state": "assumption",
                               "author": metric.get("observer", "metrics recorder"),
                               "sources": [metric["source"]], "observed_at": utc(), "metric": metric}, expected)


def collect(store, task_id):
    jobs = [json.loads(row[0]) for row in store.db.execute("SELECT payload FROM jobs WHERE task=?", (task_id,))]
    events = [(row[0], json.loads(row[1])) for row in store.db.execute("SELECT kind,payload FROM events WHERE task=?", (task_id,))]
    retrospectives = [value for kind, value in events if kind == "retrospective_recorded"]
    latest = retrospectives[-1] if retrospectives else {}
    recoveries = [value for kind, value in events if kind == "recovery_checked"]
    attempts = {value["job_id"]: value["reconciled"] for value in recoveries}
    for kind, value in events:
        if kind == "recovery_outcome":
            attempts[value["job_id"]] = value["reconciled"]
    skill_results = {}
    for use in latest.get("skill_uses", []):
        counts = skill_results.setdefault(use["name"], {"uses": 0, "passed": 0, "failed": 0, "blocked": 0})
        counts["uses"] += 1
        counts[{"PASS": "passed", "FAIL": "failed", "BLOCKED": "blocked"}[use["result"]]] += 1
    targets = [job["spec"]["target"] for job in jobs]
    return {
        "reserved_jobs": len(jobs), "observed_commands": sum(bool(job["identity"]) for job in jobs),
        "job_elapsed_seconds_sum": sum(job.get("elapsed_seconds", 0) for job in jobs),
        "failed_timed_out_or_stalled": sum(job["state"] in {"failed", "timed out", "stalled"} for job in jobs),
        "later_generations": sum(job.get("attempt", 1) > 1 for job in jobs),
        "observed_tool_calls_outside_cli": None, "model_tokens": None, "provider_charge": None,
        "observed_cli_calls": sum(kind == "cli_call" for kind, _ in events),
        "repeated_target_executions": len(targets) - len(set(targets)),
        "host_reported_rework_actions": latest.get("rework_actions"),
        "human_interventions": latest.get("human_interventions"),
        "defects": latest.get("defects"), "escaped_defects": latest.get("escaped_defects"),
        "recovery_checks": len(recoveries),
        "recovery_attempts": len(attempts),
        "successful_job_reconciliations": sum(attempts.values()),
        "recovery_reconciliation_rate": sum(attempts.values()) / len(attempts) if attempts else None,
        "activation_resumes": sum(kind == "task_activated" and not value.get("created", False) for kind, value in events),
        "skill_outcomes": skill_results,
        "skill_outcome_interpretation": "Observed associated outcomes, with host-supplied source identity. Causal effectiveness is unmeasured.",
    }


def compare(baseline, candidate, mandatory):
    """Promotion compares like-for-like outputs and rejects quality regressions first."""
    if any(not baseline.get(key) or baseline[key] != candidate.get(key)
           for key in ("workload", "input_sha256", "environment")):
        return {"promotion": "blocked", "reason": "Run both policies against equivalent workload, inputs and environment."}
    if any(candidate["gates"].get(gate) != "PASS" for gate in mandatory):
        return {"promotion": "reject", "reason": "The candidate did not pass all mandatory criteria."}
    if any(baseline["gates"].get(gate) != "PASS" for gate in mandatory):
        return {"promotion": "blocked", "reason": "The baseline did not establish accepted-work comparison."}
    seconds = baseline.get("accepted_seconds")
    new_seconds = candidate.get("accepted_seconds")
    charge = baseline.get("charge")
    new_charge = candidate.get("charge")
    cost_comparable = (charge is not None and new_charge is not None and baseline.get("currency") and
                       baseline.get("currency") == candidate.get("currency"))
    time_regression = seconds is not None and new_seconds is not None and new_seconds > seconds * 1.2
    cost_regression = cost_comparable and new_charge > charge * 1.1
    time_change = (new_seconds - seconds) if (seconds is not None and new_seconds is not None) else None
    return {"promotion": "review" if time_regression or cost_regression or time_change is None else "eligible",
            "cost_change": new_charge - charge if cost_comparable else None, "time_change": time_change}
