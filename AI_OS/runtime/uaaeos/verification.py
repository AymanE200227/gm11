import json

from .context import delivery_order, get_task, source_changes
from .core import Problem, digest, encode, identifier, utc
from .execution import STATES, fingerprints, get_job
from .policy import contained, redact

GATES = ("requested", "executed", "exit_checked", "artifact_exists", "artifact_fresh",
         "structure_valid", "runtime_works", "acceptance_passes")
RESULTS = {"PASS", "FAIL", "BLOCKED", "NOT TESTED", "NOT APPLICABLE"}
COMMAND_GATES = {"executed", "exit_checked"}
ARTIFACT_GATES = {"artifact_exists", "artifact_fresh"}
SEMANTIC_GATES = {"structure_valid", "runtime_works", "acceptance_passes"}
DELIVERY_PROOF_GATES = {"runtime_works", "acceptance_passes"}


def semantic_status(store, root, task, proof):
    """Evaluate a declared check, or require a separate scoped human decision."""
    if proof["result"] != "PASS" or proof["gate"] not in SEMANTIC_GATES:
        return proof["result"]
    rule = task["acceptance"].get(proof["requirement"], {})
    check = rule.get("checks", {}).get(proof["gate"])
    if check:
        try:
            if check["kind"] in ("text_equals", "json_equals"):
                path = check["path"]
                if path not in proof["input_fingerprints"] and path not in proof["output_fingerprints"]:
                    return "FAIL"
                artifact = contained(root, path)
                with artifact.open("rb") as stream:
                    raw = stream.read(1024 * 1024 + 1)
                if len(raw) > 1024 * 1024:
                    return "FAIL"
                value = raw.decode("utf-8")
                actual = json.loads(value) if check["kind"] == "json_equals" else value
                return "PASS" if encode(actual) == encode(check["expected"]) else "FAIL"
            if check["kind"] == "checked_job" and proof.get("job_id"):
                job = get_job(store, task["project_id"], proof["job_id"])
                return "PASS" if (job["task_id"] == task["id"] and job["spec"]["target"] == check["target"]
                    and job["spec"]["adapter"] == "local" and job.get("approval_scope")
                    and job["spec"]["authorization_ref"] == check["approval_ref"]
                    and job["identity"] and not job["active"] and job["exit_code"] == 0
                    and job["process_survives"] is False) else "FAIL"
        except (OSError, Problem, ValueError, TypeError, KeyError, RecursionError):
            return "FAIL"
        return "FAIL"
    for row in store.db.execute("SELECT payload FROM events WHERE task=? AND kind='evidence_reviewed' ORDER BY sequence DESC",
                                (task["id"],)):
        review = json.loads(row[0])
        if review["evidence_id"] == proof["id"] and review["claim_digest"] == digest(proof):
            return review["result"]
    return "AWAITING REVIEW"


def proof_is_latest(store, task_id, proof, position):
    return not any((later["requirement"], later["gate"]) == (proof["requirement"], proof["gate"])
                   for row in store.db.execute("SELECT payload FROM evidence WHERE task=? AND rowid>?",
                                               (task_id, position))
                   if (later := json.loads(row[0])))


def review_evidence(store, project, task_id, evidence_id, reviewer, reason, verdict):
    if (verdict not in ("PASS", "FAIL") or not isinstance(reviewer, str) or not reviewer.strip()
            or not isinstance(reason, str) or not reason.strip()):
        raise Problem("evidence_review", "A reviewer, rationale and explicit verdict are required.", 3)
    with store.transaction():
        task = get_task(store, project, task_id)
        row = store.db.execute("SELECT rowid,payload FROM evidence WHERE id=? AND task=?",
                               (evidence_id, task_id)).fetchone()
        if not row:
            raise Problem("evidence_review", "Evidence does not belong to this task.", 3)
        proof = json.loads(row["payload"])
        check = task["acceptance"].get(proof["requirement"], {}).get("checks", {}).get(proof["gate"])
        submitter = proof.get("submitter") or task["owner"]
        if (check or proof["gate"] not in SEMANTIC_GATES or proof["result"] != "PASS"
                or reviewer.strip().casefold() in {task["owner"].casefold(), submitter.casefold()}
                or not evidence_is_current(store.project(project), task, proof, source_changes(store, task))
                or not proof_is_latest(store, task_id, proof, row["rowid"])):
            raise Problem("evidence_review", "Review only the current manual claim and use a separate reviewer.", 4)
        rule = task["acceptance"][proof["requirement"]]
        if rule.get("stage") and rule.get("depends_on") and proof["gate"] in DELIVERY_PROOF_GATES:
            report = progress(store, project, task_id)
            if (report["requirements"][proof["requirement"]]["blocked_by"]
                    or report["gates"][proof["requirement"]][proof["gate"]] == "STALE"):
                raise Problem("evidence_review", "Refresh delivery evidence after prerequisite changes.", 4)
        decision = dict(evidence_id=evidence_id, reviewer=reviewer, reason=reason, result=verdict,
                        claim_digest=digest(proof))
        store.event("evidence_reviewed", decision, project, task_id)
    return decision


def record_evidence(store, project, task_id, report):
    task = get_task(store, project, task_id)
    gate, result = report.get("gate"), report.get("result")
    requirement = report.get("requirement")
    if gate not in GATES or result not in RESULTS or requirement not in task["acceptance"]:
        raise Problem("evidence_contract", "Specify a defined gate, result and task requirement.")
    for field in ("method", "expected", "actual", "environment", "implementation", "source_ref"):
        if not report.get(field):
            raise Problem("evidence_contract", "Evidence needs a method, expected and actual result, environment, implementation and source.")
    if source_changes(store, task):
        raise Problem("instructions_changed", "Refresh the task before recording new evidence.", 3)
    root = store.project(project)
    not_applicable = task["acceptance"][requirement].get("not_applicable", {})
    if result == "NOT APPLICABLE" and (gate not in not_applicable or gate in {"requested", "acceptance_passes"}):
        raise Problem("gate_applicability", "Declare an allowed applicability rationale in the task plan.")
    report = redact(report)
    if "submitter" in report and (not isinstance(report["submitter"], str) or not report["submitter"].strip()):
        raise Problem("evidence_contract", "Provide a valid submitter identity.")
    job = get_job(store, project, report["job_id"]) if report.get("job_id") else None
    if job and task.get("prompt_ref") and requirement not in job["spec"].get("requirements", []):
        raise Problem("job_requirements", "The job did not declare this source requirement.", 3)
    if job and job["task_id"] != task_id:
        raise Problem("job_scope", "Evidence must refer to a job belonging to this task.", 3)
    if job and job.get("task_revision", task["revision"]) != task["revision"]:
        raise Problem("job_scope", "Evidence cannot attach a job from an obsolete task revision.", 4)
    inputs = fingerprints(root, report.get("inputs", []))
    artifacts = fingerprints(root, report.get("artifacts", []))
    if job:
        if fingerprints(root, job["inputs"]) != job["inputs"]:
            raise Problem("changed_inputs", "Job inputs have changed since reservation.", 4)
        inputs.update(job["inputs"])
        if artifacts and "output_fingerprints" in job and any(
            job["output_fingerprints"].get(path) != sha for path, sha in artifacts.items()
        ):
            raise Problem("changed_artifact", "The artifact differs from the job output observation.", 4)
    if any(value is None for value in inputs.values()):
        raise Problem("missing_input", "Evidence refers to a missing input.", 4)
    if result == "PASS":
        if gate in SEMANTIC_GATES and any(value is None for value in artifacts.values()):
            raise Problem("missing_artifact", "A supporting artifact for semantic PASS is missing.", 4)
        if gate in SEMANTIC_GATES and job and (job["active"] or job["exit_code"] != 0
                or job.get("process_survives") is not False or not job["identity"]):
            raise Problem("exit_failed", "Semantic PASS needs a successful, finished supporting job.", 4)
        if gate in COMMAND_GATES and (not job or not job["identity"]):
            raise Problem("unconfirmed_execution", "Passing command gates require an observed execution identity.", 4)
        if gate == "exit_checked" and (job["active"] or job["exit_code"] != 0 or job.get("process_survives") is not False):
            raise Problem("exit_failed", "A passing exit requires confirmed termination and exit code zero.", 4)
        if gate in ARTIFACT_GATES and (not artifacts or any(value is None for value in artifacts.values())):
            raise Problem("missing_artifact", "Passing artifact gates require existing files.", 4)
        if gate == "artifact_fresh":
            unchanged = all(job and job["prior_artifacts"].get(path) == sha for path, sha in artifacts.items())
            bound = job and all(job.get("output_fingerprints", {}).get(path) == sha for path, sha in artifacts.items())
            ref = report.get("reproduction_proof_ref")
            previous = store.db.execute("SELECT rowid,payload FROM evidence WHERE task=? AND id=?", (task_id, ref)).fetchone() if ref else None
            reproduced = False
            if previous and job:
                earlier = json.loads(previous["payload"])
                reproduced = (earlier["gate"] == "artifact_fresh" and earlier["requirement"] == requirement
                              and earlier.get("job_id") not in (None, job["id"])
                              and earlier["output_fingerprints"] == artifacts
                              and evidence_is_current(root, task, earlier, source_changes(store, task))
                              and proof_is_latest(store, task_id, earlier, previous["rowid"])
                              and earlier["result"] == "PASS")
            if not bound or (unchanged and not reproduced):
                raise Problem("stale_artifact", "Bind fresh output to the job or supply proof of reproducible unchanged output.", 4)
    record = dict(report, id=identifier(), at=utc(), task_revision=task["revision"],
                  input_fingerprints=inputs, output_fingerprints=artifacts)
    with store.transaction():
        if task["revision"] != get_task(store, project, task_id)["revision"] or source_changes(store, task):
            raise Problem("revision_conflict", "The task changed while submitting evidence.", 6)
        rule = task["acceptance"][requirement]
        if result == "PASS" and gate in DELIVERY_PROOF_GATES and rule.get("stage") in {
                "deployed", "publicly_verified", "physically_tested"} and not (inputs or artifacts):
            raise Problem("delivery_evidence", "Release and device claims require a fingerprinted observation.", 4)
        if result == "PASS" and gate in DELIVERY_PROOF_GATES and rule.get("stage") and rule.get("depends_on"):
            prior = progress(store, project, task_id)
            dependencies = rule["depends_on"]
            if not all(name in prior["requirements_passed"] for name in dependencies):
                raise Problem("delivery_prerequisite", "Verify all prerequisites before claiming acceptance.", 4)
            record["prerequisite_evidence"] = {
                name: prior["requirements"][name]["evidence_ids"] for name in dependencies
            }
        if (result == "PASS" and gate in SEMANTIC_GATES
                and semantic_status(store, root, task, record) == "FAIL"):
            raise Problem("evidence_semantics", "The observed evidence failed the declared semantic check.", 4)
        store.db.execute("INSERT INTO evidence VALUES(?,?,?)", (record["id"], task_id, encode(record)))
        store.event("evidence_recorded", {"id": record["id"], "gate": gate, "result": result}, project, task_id)
    return record


def evidence_is_current(root, task, proof, changed):
    if changed or proof["task_revision"] != task["revision"] or proof["requirement"] not in task["acceptance"]:
        return False
    try:
        return all(fingerprints(root, proof[key]) == proof[key]
                   for key in ("input_fingerprints", "output_fingerprints"))
    except (OSError, Problem):
        return False


def progress(store, project, task_id):
    from .coordination import pending_delegations

    task = get_task(store, project, task_id)
    root = store.project(project)
    latest = {}
    for row in store.db.execute("SELECT payload FROM evidence WHERE task=? ORDER BY rowid", (task_id,)):
        proof = json.loads(row[0])
        latest[(proof["requirement"], proof["gate"])] = proof
    changed = source_changes(store, task)
    order = delivery_order(task["acceptance"])
    current_gates, passed, requirements, weight_done = {}, [], {}, 0
    weight_total = sum(rule.get("weight", 1) for rule in task["acceptance"].values())
    for requirement in order or task["acceptance"]:
        rule = task["acceptance"][requirement]
        results = {}
        for gate in GATES:
            proof = latest.get((requirement, gate))
            if not proof:
                results[gate] = "NOT TESTED"
                continue
            fresh = evidence_is_current(root, task, proof, changed)
            results[gate] = semantic_status(store, root, task, proof) if fresh else "STALE"
        current_gates[requirement] = results
        dependencies = rule.get("depends_on", []) if order else []
        blocked_by = [name for name in dependencies if name not in passed]
        if dependencies and not blocked_by:
            bound = {name: requirements[name]["evidence_ids"] for name in dependencies}
            for gate in DELIVERY_PROOF_GATES:
                if (results[gate] in {"PASS", "AWAITING REVIEW"}
                        and latest[(requirement, gate)].get("prerequisite_evidence") != bound):
                    results[gate] = "STALE"
        passing = all(val == "PASS" or (val == "NOT APPLICABLE" and gate in rule.get("not_applicable", {}))
                      for gate, val in results.items())
        current_proofs = [latest[(requirement, gate)] for gate in GATES if results[gate] == "PASS"]
        attempts = {entry.get("job_id") for entry in current_proofs if entry.get("job_id")}
        consistent = len(attempts) <= 1 and len({entry["implementation"] for entry in current_proofs}) == 1
        if order:
            if blocked_by or "BLOCKED" in results.values():
                status = "blocked"
            elif "FAIL" in results.values() or (passing and not consistent):
                status = "failed"
            elif passing:
                status = "completed"
            else:
                status = "not tested" if all(value == "NOT TESTED" for value in results.values()) else "pending"
            requirements[requirement] = {
                "criterion": rule["criterion"], "stage": rule["stage"], "status": status,
                "depends_on": dependencies, "blocked_by": blocked_by, "next_action": rule["next_action"],
                "evidence_ids": {gate: latest[(requirement, gate)]["id"] for gate in GATES
                                 if (requirement, gate) in latest},
            }
            passing = status == "completed"
        if passing and consistent:
            passed.append(requirement)
            weight_done += rule.get("weight", 1)
    active = [job["id"] for row in store.db.execute("SELECT payload FROM jobs WHERE task=?", (task_id,))
              if (job := json.loads(row[0]))["active"]]
    if order:
        for row in store.db.execute("SELECT payload FROM jobs WHERE task=?", (task_id,)):
            job = json.loads(row[0])
            if job["active"]:
                for name in job["spec"].get("requirements", []):
                    if name in requirements and requirements[name]["status"] in {"pending", "not tested"}:
                        requirements[name]["status"] = "running"
    reviews = list(pending_delegations(store, task_id))
    ready = bool(weight_total and weight_done == weight_total and not active and not reviews and not task["blockers"])
    state = "running" if task["state"] == "completed" and not ready else task["state"]
    report = {
        "state": state, "completion_ready": ready, "requirements_passed": passed, "gates": current_gates,
        "weights": {key: rule.get("weight", 1) for key, rule in task["acceptance"].items()},
        "numerator": weight_done, "denominator": weight_total,
        "verified_percent": round(100 * weight_done / weight_total, 2) if weight_total else None,
        "active_jobs": active, "pending_delegations": reviews,
        "changed_instructions": changed, "next_action": task["next_action"],
        "last_evidence_at": max((proof["at"] for proof in latest.values()), default=None),
    }
    if order:
        next_requirement = next((name for name, row in requirements.items() if row["status"] in {"pending", "not tested", "failed"}), None)
        next_action = requirements[next_requirement]["next_action"] if next_requirement else None
        if changed:
            next_action = "Review the changed instructions before continuing."
        elif active:
            next_action = "Observe or reconcile the existing jobs before retrying."
        elif reviews:
            next_action = "Resolve pending delegation reviews."
        elif task["blockers"]:
            next_action = "Resolve the objective blockers in the task record."
        elif ready and state != "completed":
            next_action = "Record objective completion."
        report.update(requirements=requirements, next_requirement=next_requirement, next_action=next_action)
    return report


def set_state(store, project, task_id, state, reason):
    if state not in STATES or not reason:
        raise Problem("task_state", "Use a defined state and provide a reason.")
    with store.transaction():
        task = get_task(store, project, task_id)
        if state == "completed" and task.get("prompt_ref"):
            from .learning import retrospective_current
            if not retrospective_current(store, project, task):
                raise Problem("retrospective_required", "Record a current evidence-linked retrospective before objective completion.", 4)
        if state == "completed" and not progress(store, project, task_id)["completion_ready"]:
            raise Problem("acceptance_incomplete", "Fresh acceptance evidence, resolved jobs and closed reviews are required.", 4)
        task.update(state=state, state_reason=redact(reason), state_at=utc())
        store.db.execute("UPDATE tasks SET payload=? WHERE id=?", (encode(task), task_id))
        store.event("task_state", {"state": state, "reason": reason}, project, task_id)
    return task
