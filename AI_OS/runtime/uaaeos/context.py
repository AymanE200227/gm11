import json
from graphlib import CycleError, TopologicalSorter

from .core import Problem, digest, encode, hash_file, identifier, utc
from .policy import contained, redact


DELIVERY_STAGES = frozenset({"implemented", "tested", "deployed", "publicly_verified", "physically_tested"})


def delivery_order(acceptance):
    if not any("stage" in rule for rule in acceptance.values()):
        return ()
    dependencies = {}
    for name, rule in acceptance.items():
        depends_on = rule.get("depends_on", [])
        action = rule.get("next_action")
        if (not isinstance(rule.get("stage"), str) or rule["stage"] not in DELIVERY_STAGES
                or not isinstance(action, str) or not action.strip()
                or not isinstance(depends_on, list)
                or any(not isinstance(item, str) or item not in acceptance for item in depends_on)
                or len(depends_on) != len(set(depends_on))):
            raise Problem("delivery_contract", "Each delivery requirement needs a valid stage, action and known prerequisite IDs.")
        exclusions = rule.get("not_applicable", {})
        if not isinstance(exclusions, dict):
            raise Problem("delivery_contract", "Gate exclusions must map gate names to rationales.")
        if rule["stage"] != "implemented" and "runtime_works" in exclusions:
            raise Problem("delivery_contract", "A test or release stage requires runtime evidence.")
        dependencies[name] = depends_on
    try:
        return tuple(TopologicalSorter({key: dependencies[key] for key in sorted(dependencies)}).static_order())
    except CycleError as exc:
        raise Problem("delivery_contract", "Delivery prerequisites must be acyclic.") from exc


def save_task(store, project, task, expected=0):
    task = redact(task)
    root = store.project(project)
    mandatory = ("objective", "owner", "next_action", "acceptance")
    if any(not task.get(key) for key in mandatory):
        raise Problem("task_contract", "Provide objective, owner, next action and acceptance criteria.")
    acceptance = task["acceptance"]
    if not isinstance(acceptance, dict) or any(
        not isinstance(rule, dict) or not rule.get("criterion") or type(rule.get("weight", 1)) is not int
        or rule.get("weight", 1) < 1 for rule in acceptance.values()
    ):
        raise Problem("acceptance_contract", "Each criterion needs a description and positive integer weight.")
    delivery_order(acceptance)
    from .verification import SEMANTIC_GATES

    for rule in acceptance.values():
        checks = rule.get("checks", {})
        if not isinstance(checks, dict) or not set(checks) <= SEMANTIC_GATES:
            raise Problem("acceptance_contract", "Declare checks only for semantic gates.")
        for check in checks.values():
            if not isinstance(check, dict):
                raise Problem("acceptance_contract", "A semantic check must be an object.")
            if check.get("kind") == "checked_job" and all(check.get(key) for key in ("target", "approval_ref")):
                continue
            if check.get("kind") in ("text_equals", "json_equals") and isinstance(check.get("path"), str) and "expected" in check:
                contained(root, check["path"])
                continue
            raise Problem("acceptance_contract", "Supply a checked job scope or a known file and expected value.")
    task_id = task.get("id") or identifier()
    with store.transaction():
        row = store.db.execute("SELECT project, revision, payload FROM tasks WHERE id=?", (task_id,)).fetchone()
        if row and row["project"] != project:
            raise Problem("task_scope", "The task belongs to another project.", 3)
        if (row["revision"] if row else 0) != expected:
            raise Problem("revision_conflict", "Reload the task before updating it.", 6)
        if row:
            previous = json.loads(row["payload"])
            if previous.get("prompt_ref") and any(previous.get(key) != task.get(key) for key in (
                    "prompt_ref", "prompt_identity", "request_key", "source_requirements")):
                raise Problem("prompt_contract_changed", "Preserve the original compiled request and source mapping.", 3)
            refining = (previous.get("prompt_ref") and not previous.get("plan_finalized")
                        and task.get("plan_finalized") is True)
            if previous.get("prompt_ref") and previous.get("plan_finalized") and task.get("plan_finalized") is not True:
                raise Problem("plan_finalized", "A finalized delivery plan cannot become a draft again.", 3)
            if refining:
                if not isinstance(task.get("refinement_reason"), str) or not task["refinement_reason"].strip():
                    raise Problem("plan_refinement", "Record the rationale for the final project-specific plan.", 3)
                if (set(previous["acceptance"]) != set(acceptance) or any(
                        previous["acceptance"][name].get(key) != acceptance[name].get(key)
                        for name in acceptance for key in ("criterion", "source_sha256", "source_line"))):
                    raise Problem("source_requirement_changed", "A finalized plan must retain every original source requirement.", 3)
                if store.db.execute("SELECT 1 FROM jobs WHERE task=?", (task_id,)).fetchone() or (
                        store.db.execute("SELECT 1 FROM evidence WHERE task=?", (task_id,)).fetchone()):
                    raise Problem("plan_started", "Finalize before execution or acceptance evidence.", 3)
            if delivery_order(previous["acceptance"]) and (
                    previous["objective"] != task["objective"] or previous["acceptance"] != acceptance):
                if not refining or previous["objective"] != task["objective"]:
                    raise Problem("delivery_contract_changed",
                                  "Keep the original delivery objective and requirements. Record an authorized scope change as a successor task.", 3)
        instruction_paths = task.setdefault("instruction_paths", [])
        task["instruction_hashes"] = {}
        for path in instruction_paths:
            task["instruction_hashes"][path] = hash_file(contained(root, path))
        task.update(id=task_id, project_id=project, revision=expected + 1, updated_at=utc())
        task.setdefault("scope", [])
        task.setdefault("exclusions", [])
        task.setdefault("authorization_refs", [])
        task.setdefault("decision_ids", [])
        task.setdefault("affected_resources", [])
        task.setdefault("unresolved_questions", [])
        task.setdefault("blockers", [])
        task["state"] = "running"
        task["state_reason"] = "Task created or revised."
        task["state_at"] = task["updated_at"]
        if row:
            store.db.execute("UPDATE tasks SET revision=?,payload=? WHERE id=?", (expected + 1, encode(task), task_id))
        else:
            store.db.execute("INSERT INTO tasks VALUES(?,?,?,?)", (task_id, project, 1, encode(task)))
        store.event("task_revised", {"revision": expected + 1}, project, task_id)
        if row and refining:
            store.event("task_plan_finalized", {"reason": task["refinement_reason"],
                                              "plan_digest": digest(task["acceptance"])}, project, task_id)
    return task


def get_task(store, project, task_id):
    row = store.db.execute("SELECT payload FROM tasks WHERE project=? AND id=?", (project, task_id)).fetchone()
    if not row:
        raise Problem("unknown_task", "No task in the selected project.", 3)
    return json.loads(row[0])


def source_changes(store, task):
    root = store.project(task["project_id"])
    changed = []
    for path, expected in task["instruction_hashes"].items():
        try:
            if hash_file(contained(root, path)) == expected:
                continue
        except (OSError, Problem):
            pass
        changed.append(path)
    return changed


def brief(store, project, task_id, budget=48 * 1024, search=""):
    if not 256 <= budget <= 48 * 1024:
        raise Problem("context_budget", "Specify a context budget of 256 to 49152 bytes.")
    task = get_task(store, project, task_id)
    from .verification import progress

    verification = progress(store, project, task_id)
    recheck_completion = task["state"] == "completed" and not verification["completion_ready"]
    task["state"] = verification["state"]
    if recheck_completion:
        task["state_reason"] = "Prior completion needs re-verification."
    instruction_changes = verification["changed_instructions"]
    decisions, missing = [], []
    for record_id in task["decision_ids"]:
        try:
            record = store.get(project, record_id)
            if not record["fresh"] or record["kind"] != "decision":
                missing.append(record_id)
                continue
            decisions.append({key: record[key] for key in ("id", "revision", "rationale", "approval", "sources")})
        except Problem:
            missing.append(record_id)
    jobs = []
    for row in store.db.execute("SELECT payload FROM jobs WHERE task=? ORDER BY id", (task_id,)):
        job = json.loads(row[0])
        if job["active"]:
            jobs.append({key: job.get(key) for key in ("id", "state", "identity", "deadline", "reason")})
    requirements = verification.get("requirements")
    leases = [dict(row) for row in store.db.execute(
        "SELECT resource,owner,expires_at FROM leases WHERE project=? ORDER BY resource", (project,)
    )]
    critical = {
        "task": task, "decisions": decisions, "missing_or_stale_decisions": missing,
        "active_jobs": jobs, "leases": leases,
        "changed_instructions": instruction_changes,
        "pending_delegations": verification["pending_delegations"],
        "completion_ready": verification["completion_ready"],
        "resume_ready": not (jobs or missing or instruction_changes or task["blockers"]
                             or recheck_completion or verification["pending_delegations"]),
        "token_count": None,
    }
    if task.get("prompt_ref"):
        critical["task"] = {key: task[key] for key in (
            "id", "project_id", "revision", "objective", "owner", "state", "next_action", "blockers",
            "prompt_ref", "prompt_identity", "execution_mode", "instruction_hashes", "authorization_refs",
        )}
        critical["contract_requirement_count"] = len(task["acceptance"])
        critical["source_requirements_identity"] = digest(task["source_requirements"])
    if requirements is None:
        critical["evidence_ids"] = [
            row[0] for row in store.db.execute("SELECT id FROM evidence WHERE task=? ORDER BY id", (task_id,))
        ]
    else:
        critical["requirement_status"] = {key: value["status"] for key, value in requirements.items()}
        critical["next_requirement"] = verification["next_requirement"]
        critical["next_action"] = verification["next_action"]
        critical["resume_ready"] = not (
            jobs or missing or instruction_changes or task["blockers"] or verification["pending_delegations"]
        ) and (verification["next_requirement"] is not None or verification["completion_ready"])
    size = lambda x: len(encode(x).encode("utf-8"))
    if size(critical) > min(budget, 12 * 1024):
        raise Problem("context_budget_exceeded", "Critical context exceeds the budget. Split the task or expand the brief budget.", 3)
    retrieval = []
    scopes = task.get("record_scope", {})
    optional = [("query match", record) for record in store.query(project, text=search, scope=scopes)] if search else []
    result = {**critical, "retrieved": retrieval, "omitted": 0, "estimated_tokens": None}
    for reason, record in optional:
        candidate = {"reason": reason, "record": record}
        if size(retrieval + [candidate]) > 24 * 1024 or size(result) + size(candidate) + 256 > budget:
            result["omitted"] += 1
        else:
            retrieval.append(candidate)
    result["reuse_key"] = digest({"critical": critical, "search": search.casefold(),
                                  "records": [(item["record"]["id"], item["record"]["revision"]) for item in retrieval]})
    result["byte_count"] = 0
    result["budget_warning"] = size(result) >= int(budget * .8)
    while size(result) != result["byte_count"]:
        result["byte_count"] = size(result)
    if result["byte_count"] > budget:
        raise Problem("context_budget_exceeded", "Expand the budget to include the required handoff metadata.", 3)
    return result


def refine_task(store, project, task_id, payload, expected):
    task = get_task(store, project, task_id)
    if not task.get("prompt_ref") or task.get("plan_finalized") or not payload.get("reason"):
        raise Problem("plan_refinement", "Finalize a compiled draft once with a planning rationale.", 3)
    updated = dict(task, acceptance=payload["acceptance"], plan_finalized=True, refinement_reason=payload["reason"])
    updated["execution_plan"] = payload.get("execution_plan", {})
    result = save_task(store, project, updated, expected)
    return result
