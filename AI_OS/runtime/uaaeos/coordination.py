from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import re

from .context import get_task
from .core import Problem, hash_file, identifier, utc
from .execution import fingerprints, get_job
from .policy import contained

# Role responsibilities and approval boundaries are defined in AGENT_DESIGN.md.
ROLES = {
    "Architect": ("high", False), "Senior Engineer": ("medium", True),
    "Researcher": ("low", False), "Explorer": ("low", False),
    "Tester": ("medium", False), "Reviewer": ("medium", False),
    "Documentation Writer": ("low", True), "Operations Monitor": ("inherit", False),
}


def pending_delegations(store, task_id=None):
    active = {}
    rows = store.db.execute(
        "SELECT kind,payload FROM events WHERE kind IN (?,?) AND (? IS NULL OR task=?) ORDER BY sequence",
        ("delegation_prepared", "delegation_closed", task_id, task_id),
    )
    for row in rows:
        event = json.loads(row["payload"])
        if row["kind"] == "delegation_prepared":
            active[event["delegation_id"]] = event
        else:
            active.pop(event["delegation_id"], None)
    return active


def prepare_delegation(store, project, task_id, request):
    task = get_task(store, project, task_id)
    role = request.get("role")
    if role not in ROLES:
        raise Problem("agent_role", "Select a defined specialist role.")
    if not request.get("host_available") or not request.get("authorization_ref"):
        return {"dispatch": "serial", "reason": "The host interface or authorization is absent."}
    required = ("objective", "requirements", "allowed_tools", "inputs", "deadline_seconds", "budgets")
    if any(key not in request for key in required) or not request["objective"] or not request["requirements"]:
        raise Problem("delegation_contract", "Supply objective, criteria, allowed tools, inputs, deadline and budgets.")
    if not set(request["requirements"]) <= task["acceptance"].keys():
        raise Problem("delegation_scope", "Delegation criteria must belong to the task.")
    root = store.project(project)
    writes = sorted(set(request.get("write_paths", [])))
    if writes and (not ROLES[role][1] or request.get("isolated_or_disjoint") is not True):
        raise Problem("delegation_scope", "This delegation lacks a compatible bounded write scope.", 3)
    canonical = [Path(os.path.normcase(contained(root, path))) for path in writes]
    excluded = [Path(os.path.normcase(contained(root, path))) for path in request.get("excluded_paths", [])]
    if any(a.is_relative_to(b) or b.is_relative_to(a) for a in canonical for b in excluded):
        raise Problem("delegation_scope", "A write assignment overlaps an excluded resource.", 3)
    interval = request["deadline_seconds"]
    if type(interval) is not int or not 1 <= interval <= 86400:
        raise Problem("delegation_deadline", "Use a bounded delegation deadline.")
    delegation = identifier()
    preimage = fingerprints(root, request["inputs"])
    if any(value is None for value in preimage.values()):
        raise Problem("delegation_input", "A required source is missing.")
    generation = identifier()
    deadline = (datetime.now(timezone.utc) + timedelta(seconds=interval)).isoformat()
    plan = {
        "dispatch": "host_mediated", "delegation_id": delegation, "project_id": project, "task_id": task_id,
        "role": role, "effort_preference": ROLES[role][0], "model": "inherit",
        "objective": request["objective"], "write_paths": writes, "input_hashes": preimage,
        "before_hashes": fingerprints(root, writes), "generation": generation,
        "deadline": deadline, "allowed_tools": request["allowed_tools"],
        "requirements": request["requirements"], "authorization_ref": request["authorization_ref"],
        "budgets": request["budgets"], "excluded_paths": request.get("excluded_paths", []),
    }
    with store.transaction():
        if len(pending_delegations(store)) >= 2:
            raise Problem("delegation_limit", "The authorized child cap has been reached.", 6)
        owners = store.db.execute("SELECT owner,resource FROM leases").fetchall()
        for row in owners:
            existing = Path(row["resource"])
            if any(path.is_relative_to(existing) or existing.is_relative_to(path) for path in canonical):
                raise Problem("write_conflict", "A prior owner must be reconciled before the overlapping assignment.", 6)
        store.db.executemany("INSERT INTO leases VALUES(?,?,?,?,?)",
                             [(project, str(path), delegation, generation, deadline) for path in canonical])
        store.event("delegation_prepared", plan, project, task_id)
    return plan


def review_return(store, project, plan, result):
    from .context import source_changes
    from .verification import evidence_is_current, proof_is_latest, semantic_status

    task_id = plan["task_id"]
    task = get_task(store, project, task_id)
    required = (
        "status", "summary", "changed_paths", "evidence_ids", "unresolved", "limitations",
        "next_action", "actual_model", "actual_effort",
    )
    if plan["project_id"] != project or result.get("delegation_id") != plan["delegation_id"] or (
        any(key not in result for key in required)
    ):
        raise Problem("delegation_result", "The return is incomplete or belongs to a different delegation.", 3)
    if result["status"] not in {"passed", "failed", "blocked"}:
        raise Problem("delegation_result", "Use a defined return status.")
    root = store.project(project)
    if not set(result["changed_paths"]) <= set(plan["write_paths"]):
        raise Problem("delegation_scope", "The reported change is outside the assigned write scope.", 3)
    changes = fingerprints(root, result["changed_paths"])
    if changes != result.get("after_hashes", {}) or (
        any(value != plan["before_hashes"][path] for path, value in result.get("before_hashes", {}).items())
    ):
        raise Problem("delegation_fingerprint", "The reported file fingerprints require reconciliation.", 6)
    original_inputs = {path: sha for path, sha in plan["input_hashes"].items() if path not in changes}
    if fingerprints(root, original_inputs) != original_inputs:
        raise Problem("delegation_fingerprint", "Inputs changed during the assignment.", 6)
    with store.transaction():
        stored = pending_delegations(store).get(plan["delegation_id"])
        if stored != plan:
            raise Problem("delegation_identity", "Use the authorized persisted plan for an open delegation.", 3)
        covered = set()
        for evidence in result["evidence_ids"]:
            row = store.db.execute("SELECT rowid,payload FROM evidence WHERE id=? AND task=?", (evidence, task_id)).fetchone()
            if not row:
                raise Problem("delegation_evidence", "A return evidence reference is absent from the assigned task.", 4)
            if result.get("integration_approved") is True:
                proof = json.loads(row["payload"])
                if (proof["result"] != "PASS" or proof["requirement"] not in plan["requirements"]
                        or not evidence_is_current(root, task, proof, source_changes(store, task))
                        or semantic_status(store, root, task, proof) != "PASS"
                        or not proof_is_latest(store, task_id, proof, row["rowid"])):
                    raise Problem("delegation_evidence", "Integration needs current passing proof of the assigned work.", 4)
                covered.add(proof["requirement"])
        if result.get("release_requested") and result.get("termination_receipt_ref"):
            if result["status"] == "passed" and (
                result.get("integration_approved") is not True or not set(plan["requirements"]) <= covered
            ):
                raise Problem("delegation_review", "A successful return needs coordinator approval and linked evidence.", 4)
            released = store.db.execute(
                "DELETE FROM leases WHERE project=? AND owner=? AND generation=?",
                (project, plan["delegation_id"], plan["generation"]),
            )
            if released.rowcount != len(plan["write_paths"]):
                raise Problem("delegation_lease", "The lease generation requires reconciliation.", 6)
            store.event("delegation_closed", {"delegation_id": plan["delegation_id"]}, project, task_id)
        store.event("delegation_returned_pending_review", result, project, task_id)
    integrated = (result["status"] == "passed" and result.get("integration_approved") is True
                  and result.get("release_requested") and result.get("termination_receipt_ref"))
    return {"integration": "approved" if integrated else "pending_review", "status": result["status"],
            "fallback": "serial" if result["status"] != "passed" else None, "changes": changes}


def discover_skills(root):
    root = Path(root).resolve(strict=True)
    discovered = []
    for file in sorted(root.glob("*/SKILL.md")):
        try:
            path = contained(root, file)
        except Problem as error:
            if error.code != "path_escape":
                raise
            continue
        if path.stat().st_size > 128 * 1024:
            continue
        parts = path.read_text(encoding="utf-8-sig").split("---", 2)
        if len(parts) != 3 or parts[0].strip():
            continue
        name = re.search(r"^name:\s*([a-z0-9-]{1,64})\s*$", parts[1], re.M)
        description = re.search(r"^description:[ \t]+([^\r\n]+)$", parts[1], re.M)
        if name and description and name[1] == file.parent.name:
            discovered.append({"path": str(path), "name": name[1], "description": description[1],
                               "sha256": hash_file(path), "status": "listed"})
    return discovered


def cancel_delegation(store, project, delegation_id, reason, termination_receipt_ref):
    """Close an ended host assignment without approving changes or evidence."""
    if not isinstance(reason, str) or not reason.strip() or not isinstance(termination_receipt_ref, str) or not termination_receipt_ref.strip():
        raise Problem("delegation_cancel", "Record the reason and host termination receipt.", 3)
    with store.transaction():
        plan = pending_delegations(store).get(delegation_id)
        if not plan or plan["project_id"] != project:
            raise Problem("delegation_scope", "Select an open assignment in this project.", 3)
        store.db.execute("DELETE FROM leases WHERE project=? AND owner=? AND generation=?",
                         (project, delegation_id, plan["generation"]))
        store.event("delegation_canceled", {"delegation_id": delegation_id, "reason": reason,
                                           "termination_receipt_ref": termination_receipt_ref,
                                           "integration": "unapproved"}, project, plan["task_id"])
        store.event("delegation_closed", {"delegation_id": delegation_id}, project, plan["task_id"])
    return {"delegation_id": delegation_id, "integration": "unapproved", "state": "canceled"}


def package_fingerprints(entry):
    entry = Path(entry)
    if entry.name != "SKILL.md" or not entry.is_absolute() or not entry.is_file():
        raise Problem("skill_source", "Choose an absolute SKILL.md path in the staged package.", 3)
    root = entry.parent.resolve(strict=True)
    if entry.parent.is_symlink() or entry.parent.is_junction() or Path(os.path.abspath(entry.parent)) != root:
        raise Problem("skill_source", "Choose a local package root without redirected components.", 3)
    files = {}
    total_bytes = 0
    for directory, dirs, names in os.walk(root):
        for name in [*dirs, *names]:
            path = Path(directory) / name
            if path.is_symlink() or path.is_junction():
                raise Problem("skill_source", "Skill packages must use local files without links.", 3)
        for name in names:
            path = Path(directory) / name
            total_bytes += path.stat().st_size
            if not path.is_file() or len(files) >= 512 or total_bytes > 32 * 1024 * 1024:
                raise Problem("skill_source", "Skill inspection is limited to 512 ordinary files and 32 MiB.", 3)
            files[path.relative_to(root).as_posix()] = hash_file(path)
    return root, files


def validate_skill_proofs(store, candidate):
    from .context import source_changes
    from .verification import evidence_is_current, proof_is_latest, semantic_status

    if candidate.get("status") not in ("tested", "operational"):
        return
    if candidate.get("execution_trust") != "first_party":
        raise Problem("skill_isolation_unavailable", "Only reviewed first-party packages can use this supervisor.", 3)
    for path_key, hash_key, ref_key in (("path", "package_hashes", "validation_ref"),
                                        ("rollback_path", "rollback_hashes", "rollback_ref")):
        if not all(candidate.get(key) for key in (path_key, hash_key, ref_key)):
            raise Problem("skill_untested", "Record pinned packages and both proof IDs.", 3)
        root, actual = package_fingerprints(candidate[path_key])
        if path_key == "rollback_path" and root == Path(candidate["path"]).resolve().parent:
            raise Problem("skill_rollback", "Use a separate preserved rollback package.", 3)
        if actual != candidate[hash_key] or (path_key == "path" and actual["SKILL.md"] != candidate["sha256"]):
            raise Problem("skill_changed", "The pinned skill package has changed.", 3)
        row = store.db.execute(
            "SELECT e.payload,t.payload,e.rowid FROM evidence e JOIN tasks t ON t.id=e.task WHERE e.id=?",
            (candidate[ref_key],),
        ).fetchone()
        if not row:
            raise Problem("skill_untested", "The skill proof ID does not resolve.", 3)
        proof, task = map(json.loads, row[:2])
        project = task["project_id"]
        project_root = store.project(project)
        job = get_job(store, project, proof["job_id"]) if proof.get("job_id") else None
        tested_files = {contained(project_root, path): value
                        for path, value in (job["inputs"] if job else {}).items()}
        if (project != candidate.get("validation_project_id")
                or proof["gate"] != "runtime_works" or proof["result"] != "PASS"
                or not job or job["task_id"] != task["id"] or not job["identity"] or job["active"]
                or job["exit_code"] != 0 or job["process_survives"] is not False
                or not evidence_is_current(project_root, task, proof, source_changes(store, task))
                or semantic_status(store, project_root, task, proof) != "PASS"
                or not proof_is_latest(store, task["id"], proof, row[2])
                or any(tested_files.get(root / name) != value for name, value in actual.items())):
            raise Problem("skill_untested", "Require current successful runtime proof for the complete package.", 3)


def save_skill(store, candidate, expected=0):
    lifecycle = ["listed", "inspected", "approved-for-scoped-install", "staged", "tested", "operational"]
    exceptions = {"quarantined", "degraded", "obsolete"}
    target = candidate.get("status")
    fields = ("name", "version", "path", "sha256", "owner", "source", "compatibility", "dependencies",
              "permissions", "maintenance_observed_at", "intended_use")
    if any(field not in candidate for field in fields) or target not in {*lifecycle, *exceptions}:
        raise Problem("skill_contract", "Record the pinned skill source, scope and lifecycle stage.")
    if target in lifecycle[2:] and candidate.get("execution_trust") != "first_party":
        raise Problem("skill_isolation_unavailable", "External or unclassified packages cannot be installed by this supervisor.", 3)
    old = store.get(None, candidate["id"], raw=True) if candidate.get("id") else None
    old_status = old["candidate"]["status"] if old else None
    previous = "listed" if not old else old_status
    if target not in exceptions and target != previous:
        if previous not in lifecycle or lifecycle.index(target) != lifecycle.index(previous) + 1:
            raise Problem("skill_lifecycle", "Promote a skill one reviewed stage at a time.", 3)
    if old and any(candidate[key] != old["candidate"][key] for key in ("name", "path", "version", "sha256")):
        raise Problem("skill_revision", "Stage the changed source as a new candidate.", 6)
    if old and old["candidate"].get("execution_trust") != candidate.get("execution_trust"):
        raise Problem("skill_revision", "Create a newly reviewed candidate to change trust classification.", 6)
    if target in set(lifecycle[2:]) and (
        not candidate.get("license_review") or not candidate.get("security_review") or
        not candidate.get("approval_ref") or not candidate.get("installation_scope")
        or hash_file(candidate["path"]) != candidate["sha256"]
    ):
        raise Problem("skill_unverified", "Promotion requires provenance, review, approval and matching pinned content.", 3)
    if target in {"tested", "operational"}:
        if target == "tested" and candidate.get("rollback_path"):
            candidate = dict(candidate, package_hashes=package_fingerprints(candidate["path"])[1],
                             rollback_hashes=package_fingerprints(candidate["rollback_path"])[1])
        elif old:
            pinned = ("path", "sha256", "package_hashes", "rollback_path", "rollback_hashes",
                      "validation_ref", "rollback_ref", "validation_project_id")
            if any(old["candidate"].get(key) != candidate.get(key) for key in pinned):
                raise Problem("skill_revision", "Operational promotion must use the tested package and evidence.", 6)
    return store.put(None, {"id": candidate.get("id"), "kind": "skill", "state": "assumption",
                            "author": candidate["owner"], "sources": [candidate["source"]],
                            "candidate": candidate, "observed_at": utc()}, expected)
