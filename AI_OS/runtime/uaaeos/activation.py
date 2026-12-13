"""Compile original requests and recover tasks through existing UAAEOS interfaces."""
import json
import os
from pathlib import Path
import re

from .adapters import discover_profile, project_root
from .capabilities import plan_route
from .context import brief, get_task, save_task
from .coordination import discover_skills, package_fingerprints
from .core import Problem, digest, encode, hash_file, utc
from .policy import redact
from .verification import progress


def source_requirements(text):
    if not isinstance(text, str) or not text.strip() or len(text.encode("utf-8")) > 128 * 1024:
        raise Problem("request_contract", "Provide an original request of 1 to 131072 UTF-8 bytes.")
    if redact(text) != text:
        raise Problem("request_secret", "Replace credentials with references before storing the request.", 3)
    section, requirements = "", []
    for number, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line or line == "---":
            continue
        if line.startswith("#"):
            section = line.lstrip("# ")
        requirements.append({"id": f"R{len(requirements) + 1:03}", "line": number,
                             "section": section, "text": raw, "sha256": digest(raw)})
    if len(requirements) > 400:
        raise Problem("request_contract", "Split a request exceeding 400 nonblank source lines into linked objectives.")
    return requirements


def relevant_skills(root, text, extra_roots=()):
    tokens = set(re.findall(r"[\w-]{3,}", text.casefold()))
    locations = [Path.home() / ".codex/skills", Path.home() / ".agents/skills",
                 root / ".agents/skills", Path(__file__).resolve().parents[2] / "skills", *map(Path, extra_roots)]
    skills = {}
    for location in locations:
        if not location.is_dir():
            continue
        for skill in discover_skills(location):
            if skill["path"] in skills:
                continue
            words = set(re.findall(r"[\w-]{3,}", (skill["name"] + " " + skill["description"]).casefold()))
            matches = len(tokens & words)
            if matches:
                skills[skill["path"]] = dict(skill, relevance=matches, safety="unreviewed",
                                             license=None, maintenance=None, runtime_proven=False)
    return sorted(skills.values(), key=lambda item: (-item["relevance"], item["name"]))[:8]


def inspect_skill(entry):
    root, hashes = package_fingerprints(Path(entry).resolve(strict=True))
    license_paths = [name for name in hashes if Path(name).name.casefold() in {"license", "license.md", "license.txt", "copying"}]
    return {"path": str(root / "SKILL.md"), "status": "inspected", "package_hashes": hashes,
            "source_identity": digest(hashes), "license_paths": license_paths,
            "license": "review the declared license" if license_paths else None,
            "content": (root / "SKILL.md").read_text(encoding="utf-8-sig"),
            "runtime_proven": False, "execution_trust": "untrusted",
            "limitations": ["Inspection executes no package code.", "Compatibility, maintenance and origin require source review.",
                            "Runtime promotion needs the existing validation and rollback proofs."]}


def compile_request(store, project, original, profile, priority=50, skills_roots=()):
    units = source_requirements(original)
    if type(priority) is not int or not 0 <= priority <= 100:
        raise Problem("task_priority", "Use an integer priority from 0 to 100.")
    key = digest({"original_request": original, "compiler": 1})
    for row in store.db.execute("SELECT payload FROM tasks WHERE project=?", (project,)):
        task = json.loads(row[0])
        if task.get("request_key") == key:
            return task, False
    skills = relevant_skills(store.project(project), original, skills_roots)
    acceptance, previous = {}, None
    for unit in units:
        text = unit["text"].lstrip("- *0123456789.").strip().casefold()
        stage = "implemented"
        if re.match(r"(test|verify|validate|run .*tests)\b", text):
            stage = "tested"
        if re.match(r"(publish|deploy|upload)\b", text):
            stage = "deployed"
        if re.match(r"(verify|check) (the )?(public|live)\b", text):
            stage = "publicly_verified"
        if re.match(r"(test|verify|check) .*\b(physical|real phone|target hardware)\b", text):
            stage = "physically_tested"
        acceptance[unit["id"]] = {
            "criterion": unit["text"].strip()[:180], "stage": stage,
            "source_sha256": unit["sha256"], "source_line": unit["line"],
            "next_action": "Inspect, implement and prove original source requirement " + unit["id"] + ".",
            "depends_on": [previous] if previous else [],
        }
        previous = unit["id"]
    prompt = {
        "original_request": original, "source_requirements": units,
        "project": {key: profile[key] for key in ("root", "types", "fingerprint", "instructions", "documents",
                                                "dependencies", "verification_candidates", "snippets")},
        "deliverables": "Prove every original source requirement and requested delivery stage.",
        "approach": ["Inspect applicable instructions and relevant implementation before editing.",
                     "Finalize the draft using task refine, preserving every source ID, before execution.",
                     "Treat compiled sequential dependencies as a conservative starting order.",
                     "Use reviewed scoped jobs, inspect failures, fix the affected component and rerun relevant checks.",
                     "Record acceptance from observed results and keep unavailable prerequisites blocked."],
        "skills": skills, "execution_method": "current_host",
        "quality": ["Use project-specific checks and original acceptance criteria.",
                    "Request independent review for critical architecture, security and releases."],
        "non_goals": ["Unrequested project changes", "New spending or external authority inferred from a prompt"],
        "optimization": ["Reuse the profile and task evidence.", "Use deterministic tools for repeatable operations.",
                         "Select models using measured accepted-work records when available."],
        "required_human_inputs": "Record exact missing credentials, target hardware or authority when encountered.",
        "limitations": ["The host provides conversation intent and executes the plan in the current session.",
                        "The compiler preserves source text and uses conservative stage hints.",
                        "A native process cannot read the current chat without host-supplied context."],
    }
    prompt_identity = digest(prompt)
    record = store.put(project, {"kind": "procedure", "state": "proposal", "author": "request compiler",
                                "sources": ["explicit user request"], "prompt": prompt,
                                "prompt_identity": prompt_identity})
    task = save_task(store, project, {
        "objective": next(line.strip("# ") for line in original.splitlines() if line.strip())[:240],
        "owner": "current host agent", "next_action": "Inspect the compiled source requirements and current project.",
        "acceptance": acceptance, "request_key": key, "prompt_ref": record["id"],
        "prompt_identity": prompt_identity, "priority": priority,
        "source_requirements": {unit["id"]: unit["sha256"] for unit in units},
        "instruction_paths": [name for name in profile["documents"] if Path(name).name in {"AGENTS.md", "AGENTS.override.md"}],
        "execution_mode": "current_host",
        "plan_finalized": False,
    })
    store.event("objective_compiled", {"task_id": task["id"], "prompt_ref": record["id"],
                                     "prompt_identity": prompt_identity, "requirement_count": len(units)}, project, task["id"])
    return task, True


def reconcile_interrupted(store, project, task):
    from .execution import get_job, reconcile
    from .platform_windows import job_has_processes, process_matches
    observations = []
    for row in store.db.execute("SELECT id FROM jobs WHERE task=?", (task["id"],)).fetchall():
        job = get_job(store, project, row[0])
        if not job["active"]:
            continue
        if os.name == "nt" and job["spec"]["adapter"] == "local" and job.get("supervisor"):
            try:
                live = (process_matches(job["supervisor"]) or process_matches(job["identity"])
                        or job_has_processes(job["containment_name"]))
                if not live:
                    job = reconcile(store, project, job["id"], {
                        "phase": "canceled", "identity": job["identity"], "process_survives": False,
                        "target": job["spec"]["target"], "account": job["spec"].get("account"),
                        "source_ref": "activation verified absence of owned Windows supervisor, worker and container",
                    })
            except OSError:
                pass
        observations.append({key: job.get(key) for key in ("id", "active", "state", "reason")})
        store.event("recovery_checked", {"job_id": job["id"], "adapter": job["spec"]["adapter"],
                                        "reconciled": not job["active"],
                                        "source": "owned process checks" if job["spec"]["adapter"] == "local" else "host reconciliation required"},
                    project, task["id"])
    return observations


def activate(store, start, original=None, task_id=None, priority=50, skills_roots=()):
    root = project_root(store, start)
    existing = store.db.execute("SELECT id FROM projects WHERE root=?", (os.path.normcase(str(root)),)).fetchone()
    project = existing[0] if existing else store.register(root)
    profile = discover_profile(store, project, start)
    created = False
    if task_id:
        task = get_task(store, project, task_id)
    elif original and original.strip().upper() != "USE UAAEOS":
        task, created = compile_request(store, project, original, profile, priority, skills_roots)
    else:
        tasks = [json.loads(row[0]) for row in store.db.execute("SELECT payload FROM tasks WHERE project=?", (project,))]
        candidates = [task for task in tasks if task["state"] not in {"completed", "awaiting approval"}]
        candidates.sort(key=lambda item: (item.get("priority", 50), item["updated_at"], item["id"]))
        task = candidates[0] if candidates else None
    if task is None:
        return {"project_id": project, "action": "ask_objective", "question": "What would you like UAAEOS to do?",
                "profile_cache_hit": profile["cache_hit"], "profile_revision": profile["profile_revision"]}
    reconciled = reconcile_interrupted(store, project, task)
    checkpoint = brief(store, project, task["id"])
    prompt = store.get(project, task["prompt_ref"]) if task.get("prompt_ref") else None
    if prompt and prompt["prompt_identity"] != task["prompt_identity"]:
        raise Problem("prompt_integrity", "The task and compiled prompt identity differ.", 3)
    store.event("task_activated", {"profile_cache_hit": profile["cache_hit"], "created": created,
                                 "resume_ready": checkpoint["resume_ready"]}, project, task["id"])
    action = "finalize_plan_in_current_host" if task.get("prompt_ref") and not task.get("plan_finalized") else "execute_in_current_host"
    history = [json.loads(row[0]) for row in store.db.execute(
        "SELECT payload FROM tasks WHERE project=? ORDER BY rowid DESC LIMIT 20", (project,))]
    records = [record for record in store.query(project, limit=50)
               if record["kind"] in {"issue", "pending_work", "decision", "limitation", "architecture"}][:8]
    return {"project_id": project, "task_id": task["id"], "created": created, "action": action,
            "profile_cache_hit": profile["cache_hit"], "profile_revision": profile["profile_revision"],
            "project_types": profile["types"], "checkpoint": checkpoint, "reconciled_jobs": reconciled,
            "current_project_context": profile if not profile["cache_hit"] or (
                prompt and prompt["prompt"]["project"]["fingerprint"] != profile["fingerprint"]) else None,
            "project_task_records": [{key: item.get(key) for key in ("id", "objective", "state", "priority", "next_action")}
                                     for item in history],
            "project_memory_records": [{key: record.get(key) for key in ("id", "kind", "revision", "fresh", "sources")}
                                       for record in records],
            "prompt_ref": task.get("prompt_ref"), "prompt_identity": task.get("prompt_identity"),
            "generated_prompt": prompt["prompt"] if created else None,
            "skills": relevant_skills(root, task["objective"], skills_roots),
            "routing": plan_route({"task_id": task["id"], "category": "planning", "strategy": "measured_cost",
                                   "control_scope": "parent"}, store.query(None, kind="capability")),
            "capability_observation_ids": [record["id"] for record in store.query(None, kind="capability")],
            "limitations": ["The current host executes the compiled contract.",
                            "Model prices and token usage are unknown unless supported receipts are recorded."]}
