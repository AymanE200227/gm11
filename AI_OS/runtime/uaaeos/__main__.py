import argparse
import json
import os
from pathlib import Path
import sqlite3
import sys
from time import perf_counter

from .authority import issue_execution_approval, revoke_execution_approval
from .core import Problem, encode, identifier, inspect_root
from .capabilities import observe, plan_route, reconcile_route
from .context import brief, refine_task, save_task
from .coordination import cancel_delegation, discover_skills, prepare_delegation, review_return, save_skill
from .execution import get_job, reconcile, reserve, run_local, validate_execution_approval
from .memory import Store, recover_corrupt
from .metrics import collect, compare, record_metric
from .policy import redact
from .verification import progress, record_evidence, review_evidence, set_state


def load_input(path):
    raw = sys.stdin.read() if path == "-" else Path(path).read_text(encoding="utf-8-sig")
    result = json.loads(raw)
    if not isinstance(result, dict):
        raise Problem("invalid_input", "Expected a JSON object.")
    return result


def parser():
    cli = argparse.ArgumentParser(prog="uaaeos")
    commands = cli.add_subparsers(dest="command", required=True)
    discovery = commands.add_parser("inspect")
    discovery.add_argument("--root", required=True)
    discovery.add_argument("--json", action="store_true")
    init = commands.add_parser("init")
    init.add_argument("--state-dir", required=True)
    activation = commands.add_parser("activate")
    activation.add_argument("--state-dir", default=str(Path(os.environ.get("LOCALAPPDATA", Path.home() / ".local/state")) / "UAAEOS"))
    activation.add_argument("--root", default=".")
    activation.add_argument("--request-file")
    activation.add_argument("--task-id")
    activation.add_argument("--priority", type=int, default=50)
    activation.add_argument("--skills-root", action="append", default=[])
    for name in ("learn", "diagnose", "performance", "retrospective"):
        entry = commands.add_parser(name)
        entry.add_argument("--state-dir", required=True)
        entry.add_argument("--project-id", required=True)
        if name != "performance":
            entry.add_argument("--task-id", required=True)
        if name in {"learn", "retrospective"}:
            entry.add_argument("--input")
    project = commands.add_parser("project").add_subparsers(dest="operation", required=True)
    register = project.add_parser("register")
    register.add_argument("--state-dir", required=True)
    register.add_argument("--root", required=True)
    register.add_argument("--parent")
    memory = commands.add_parser("memory").add_subparsers(dest="operation", required=True)
    for operation in ("put", "query", "export", "restore", "delete", "backup", "recover"):
        entry = memory.add_parser(operation)
        entry.add_argument("--state-dir", required=True)
        if operation not in {"backup", "recover"}:
            scope = entry.add_mutually_exclusive_group(required=True)
            scope.add_argument("--project-id")
            scope.add_argument("--universal", action="store_true")
        if operation in {"put", "restore"}:
            entry.add_argument("--input", required=True)
        if operation in {"put", "delete"}:
            entry.add_argument("--expected", type=int, default=0)
        if operation == "query":
            entry.add_argument("--kind")
            entry.add_argument("--text", default="")
            entry.add_argument("--include-stale", action="store_true")
        if operation == "delete":
            entry.add_argument("--record-id", required=True)
            entry.add_argument("--authority", required=True)
            entry.add_argument("--apply", action="store_true")
            entry.add_argument("--purge-owned-backups", action="store_true")
        if operation == "recover":
            entry.add_argument("--snapshot", required=True)
            entry.add_argument("--destination", required=True)
    tasks = commands.add_parser("task").add_subparsers(dest="operation", required=True)
    for operation in ("save", "brief", "resume", "status"):
        entry = tasks.add_parser(operation)
        entry.add_argument("--state-dir", required=True)
        entry.add_argument("--project-id", required=True)
        if operation == "save":
            entry.add_argument("--input", required=True)
            entry.add_argument("--expected", default=0, type=int)
        else:
            entry.add_argument("--task-id", required=True)
            entry.add_argument("--budget", default=48 * 1024, type=int)
            entry.add_argument("--search", default="")
    state = tasks.add_parser("state")
    state.add_argument("--state-dir", required=True)
    state.add_argument("--project-id", required=True)
    state.add_argument("--task-id", required=True)
    state.add_argument("--input", required=True)
    refinement = tasks.add_parser("refine")
    refinement.add_argument("--state-dir", required=True)
    refinement.add_argument("--project-id", required=True)
    refinement.add_argument("--task-id", required=True)
    refinement.add_argument("--input", required=True)
    refinement.add_argument("--expected", type=int, required=True)
    routes = commands.add_parser("route").add_subparsers(dest="operation", required=True)
    for operation in ("observe", "list", "plan", "reconcile"):
        entry = routes.add_parser(operation)
        if operation != "reconcile":
            entry.add_argument("--state-dir", required=True)
        if operation != "list":
            entry.add_argument("--input", required=True)
        if operation == "observe":
            entry.add_argument("--expected", default=0, type=int)
    jobs = commands.add_parser("job").add_subparsers(dest="operation", required=True)
    for operation in ("run", "reserve", "observe", "reconcile"):
        entry = jobs.add_parser(operation)
        entry.add_argument("--state-dir", required=True)
        entry.add_argument("--project-id", required=True)
        if operation in {"run", "reserve"}:
            entry.add_argument("--task-id", required=True)
        else:
            entry.add_argument("--job-id", required=True)
        if operation != "observe":
            entry.add_argument("--input", required=True)
    for name in ("verify", "report", "review-evidence"):
        entry = commands.add_parser(name)
        entry.add_argument("--state-dir", required=True)
        entry.add_argument("--project-id", required=True)
        entry.add_argument("--task-id", required=True)
        if name != "report":
            entry.add_argument("--input", required=True)
    authority = commands.add_parser("authority").add_subparsers(dest="operation", required=True)
    for operation in ("issue", "revoke", "check"):
        entry = authority.add_parser(operation)
        entry.add_argument("--state-dir", required=True)
        entry.add_argument("--project-id", required=True)
        if operation == "revoke":
            entry.add_argument("--ref", required=True)
        else:
            entry.add_argument("--task-id", required=True)
            entry.add_argument("--input", required=True)
    agents = commands.add_parser("agent").add_subparsers(dest="operation", required=True)
    for operation in ("prepare", "review", "cancel"):
        entry = agents.add_parser(operation)
        entry.add_argument("--state-dir", required=True)
        entry.add_argument("--project-id", required=True)
        entry.add_argument("--input", required=True)
        if operation == "prepare":
            entry.add_argument("--task-id", required=True)
    skills = commands.add_parser("skill").add_subparsers(dest="operation", required=True)
    skills.add_parser("discover").add_argument("--root", required=True)
    skills.add_parser("inspect").add_argument("--path", required=True)
    entry = skills.add_parser("save")
    entry.add_argument("--state-dir", required=True)
    entry.add_argument("--input", required=True)
    entry.add_argument("--expected", default=0, type=int)
    metrics = commands.add_parser("metric").add_subparsers(dest="operation", required=True)
    entry = metrics.add_parser("record")
    entry.add_argument("--state-dir", required=True)
    entry.add_argument("--project-id", required=True)
    entry.add_argument("--input", required=True)
    entry.add_argument("--expected", default=0, type=int)
    metrics.add_parser("compare").add_argument("--input", required=True)
    return cli


def dispatch(args):
    if args.command == "inspect":
        return inspect_root(args.root)
    if args.command == "init":
        with Store(args.state_dir, initialize=True) as store:
            return {"state_dir": str(store.root), "schema_version": 1}
    if args.command == "route" and args.operation == "reconcile":
        payload = load_input(args.input)
        return reconcile_route(payload["plan"], payload["receipt"])
    if args.command == "skill" and args.operation == "discover":
        return discover_skills(args.root)
    if args.command == "skill" and args.operation == "inspect":
        from .activation import inspect_skill
        return inspect_skill(args.path)
    if args.command == "metric" and args.operation == "compare":
        comparison = load_input(args.input)
        return compare(comparison["baseline"], comparison["candidate"], comparison["mandatory"])
    if args.command == "memory" and args.operation == "recover":
        try:
            store = Store(args.state_dir)
        except sqlite3.DatabaseError as error:
            if (getattr(error, "sqlite_errorcode", 0) & 0xff) not in (sqlite3.SQLITE_CORRUPT, sqlite3.SQLITE_NOTADB):
                raise
        except Problem as error:
            if error.code != "store_integrity":
                raise
        else:
            with store:
                destination = store.recover_candidate(args.snapshot, args.destination)
                return {"candidate_state_dir": str(destination)}
        destination = recover_corrupt(args.state_dir, args.snapshot, args.destination)
        return {"candidate_state_dir": str(destination)}
    with Store(args.state_dir, initialize=args.command == "activate") as store:
        if args.command == "activate":
            from .activation import activate
            original = None
            if args.request_file:
                original = sys.stdin.read() if args.request_file == "-" else Path(args.request_file).read_text(encoding="utf-8-sig")
            return activate(store, args.root, original, args.task_id, args.priority, args.skills_root)
        if args.command in {"learn", "diagnose", "performance", "retrospective"}:
            from .learning import diagnose, performance_registry, record_outcome, retrospective
            if args.command == "retrospective":
                if not args.input:
                    raise Problem("retrospective_contract", "Supply the host's evidence-linked evaluation.")
                return retrospective(store, args.project_id, args.task_id, load_input(args.input))
            if args.command == "diagnose":
                return diagnose(store, args.project_id, args.task_id)
            if args.command == "performance":
                return performance_registry(store, args.project_id)
            return record_outcome(store, args.project_id, args.task_id, load_input(args.input) if args.input else None)
        if args.command == "project":
            return {"project_id": store.register(args.root, args.parent)}
        if args.command == "task":
            if args.operation == "refine":
                return refine_task(store, args.project_id, args.task_id, load_input(args.input), args.expected)
            if args.operation == "save":
                return save_task(store, args.project_id, load_input(args.input), args.expected)
            if args.operation == "state":
                payload = load_input(args.input)
                task = set_state(store, args.project_id, args.task_id, payload["state"], payload["reason"])
                from .learning import record_outcome
                record_outcome(store, args.project_id, args.task_id)
                return task
            if args.operation == "status":
                return progress(store, args.project_id, args.task_id)
            return brief(store, args.project_id, args.task_id, args.budget, args.search)
        if args.command == "route":
            if args.operation == "observe":
                return observe(store, load_input(args.input), args.expected)
            observations = store.query(None, kind="capability", include_stale=True)
            return observations if args.operation == "list" else plan_route(load_input(args.input), observations)
        if args.command == "job":
            if args.operation == "observe":
                return get_job(store, args.project_id, args.job_id)
            payload = load_input(args.input)
            if args.operation == "reconcile":
                return reconcile(store, args.project_id, args.job_id, payload)
            if args.operation == "reserve" and payload.get("adapter") != "host":
                raise Problem("job_adapter", "Local commands reserve on launch. Use host for external reservations.")
            def status(job):
                print(encode({"job_id": job["id"], "state": job["state"], "heartbeat_at": job["heartbeat_at"]}),
                      file=sys.stderr, flush=True)
            if args.operation == "run":
                job, created = run_local(store, args.project_id, args.task_id, payload, heartbeat=status)
            else:
                job, created = reserve(store, args.project_id, args.task_id, payload)
            return {"job": job, "created": created}
        if args.command == "authority":
            if args.operation == "revoke":
                return revoke_execution_approval(store, args.project_id, args.ref)
            payload = load_input(args.input)
            if args.operation == "issue":
                return issue_execution_approval(store, args.project_id, args.task_id, payload["spec"],
                                                ttl_seconds=payload["ttl_seconds"], reason=payload["reason"])
            validate_execution_approval(store, args.project_id, args.task_id, payload)
            return {"approved": True}
        if args.command == "verify":
            return record_evidence(store, args.project_id, args.task_id, load_input(args.input))
        if args.command == "review-evidence":
            return review_evidence(store, args.project_id, args.task_id, **load_input(args.input))
        if args.command == "report":
            return dict(progress(store, args.project_id, args.task_id), metrics=collect(store, args.task_id))
        if args.command == "metric":
            return record_metric(store, args.project_id, load_input(args.input), args.expected)
        if args.command == "agent":
            payload = load_input(args.input)
            if args.operation == "cancel":
                return cancel_delegation(store, args.project_id, **payload)
            if args.operation == "prepare":
                return prepare_delegation(store, args.project_id, args.task_id, payload)
            return review_return(store, args.project_id, payload["plan"], payload["result"])
        if args.command == "skill":
            return save_skill(store, load_input(args.input), args.expected)
        if args.operation == "backup":
            return {"path": str(store.backup())}
        project = args.project_id
        if args.operation == "put":
            return store.put(project, load_input(args.input), args.expected)
        if args.operation == "query":
            return store.query(project, kind=args.kind, text=args.text, include_stale=args.include_stale)
        if args.operation == "export":
            return store.export(project)
        if args.operation == "restore":
            return {"imported": store.import_records(project, load_input(args.input))}
        return store.delete(project, args.record_id, args.expected, args.authority, args.apply, args.purge_owned_backups)


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    if hasattr(sys.stdin, "reconfigure"):
        sys.stdin.reconfigure(encoding="utf-8-sig")
    args = parser().parse_args()
    started, call_status, data = perf_counter(), "error", None
    request = {"schema_version": 1, "request_id": identifier(), "project_id": getattr(args, "project_id", None)}
    try:
        data = dispatch(args)
        call_status = "ok"
        print(encode({**request, "status": "ok", "data": redact(data), "evidence_ids": [],
                      "limitations": [], "next_action": None}))
        if args.command == "job" and args.operation == "run":
            state = data["job"]["state"]
            return {"blocked": 3, "failed": 4, "timed out": 5, "stalled": 5}.get(state, 0)
        return 0
    except Problem as error:
        print(encode({**request, "status": "error", "code": error.code, "message": redact(str(error))}))
        return error.exit_code
    except sqlite3.DatabaseError:
        print(encode({**request, "status": "error", "code": "state_database_error",
                      "message": "Check store integrity, schema and availability before retrying."}))
        return 3
    except (OSError, ValueError, TypeError, KeyError):
        print(encode({**request, "status": "error", "code": "invalid_input",
                      "message": "Check the input format and access to the selected path."}))
        return 2
    finally:
        if getattr(args, "state_dir", None):
            try:
                with Store(args.state_dir) as store:
                    project = getattr(args, "project_id", None) or (data.get("project_id") if isinstance(data, dict) else None)
                    task = getattr(args, "task_id", None) or (data.get("task_id") if isinstance(data, dict) else None)
                    if project and not store.db.execute("SELECT 1 FROM projects WHERE id=?", (project,)).fetchone():
                        project, task = None, None
                    if task and not store.db.execute("SELECT 1 FROM tasks WHERE id=? AND project=?", (task, project)).fetchone():
                        task = None
                    store.event("cli_call", {"command": args.command, "operation": getattr(args, "operation", None),
                                             "status": call_status, "elapsed_seconds": perf_counter() - started}, project, task)
            except (Problem, OSError, sqlite3.DatabaseError):
                pass


if __name__ == "__main__":
    sys.exit(main())
