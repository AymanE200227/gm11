"""Execution approvals issued separately by the state directory's trusted operator."""
from datetime import datetime, timedelta, timezone
import re
import sqlite3

from .context import get_task, source_changes
from .core import Problem, digest, utc
from .policy import redact


def scope(task, spec, cwd, inputs, command=None):
    approved_spec = {key: value for key, value in spec.items() if key != "authorization_ref"}
    return digest(dict(project=task["project_id"], task=task["id"], revision=task["revision"],
                       spec=approved_spec, cwd=str(cwd), inputs=inputs, command=command))


def lookup(store, ref):
    if not isinstance(ref, str) or not re.fullmatch(r"[a-zA-Z0-9_.:\-]{1,128}", ref):
        raise Problem("job_authorization", "Use a valid operator-issued authorization reference.", 3)
    try:
        row = store.db.execute("SELECT * FROM execution_approvals WHERE ref=?", (ref,)).fetchone()
    except sqlite3.OperationalError as error:
        if "no such table" not in str(error):
            raise
        row = None
    if not row:
        raise Problem("job_authorization", "The authorization reference has not been issued by an operator.", 3)
    return row


def require_approval(store, ref, fingerprint):
    row = lookup(store, ref)
    if row["revoked_at"] or datetime.fromisoformat(row["expires_at"]) <= datetime.now(timezone.utc):
        raise Problem("job_authorization", "The stored execution approval is revoked or expired.", 3)
    if row["scope"] != fingerprint:
        raise Problem("job_authorization", "The execution differs from the operator-approved scope.", 3)


def issue_execution_approval(store, project, task_id, spec, *, ttl_seconds, reason):
    from .execution import approval_scope, check_execution_authority

    ref = spec.get("authorization_ref")
    if (not isinstance(ref, str) or not re.fullmatch(r"[a-zA-Z0-9_.:\-]{1,128}", ref)
            or type(ttl_seconds) is not int or not 1 <= ttl_seconds <= 3600
            or not isinstance(reason, str) or not reason.strip()):
        raise Problem("job_authorization", "Supply a unique reference, operator rationale and a lifetime of 1–3600 seconds.", 3)
    if spec.get("adapter") not in ("local", "host") or not spec.get("target") or redact(spec) != spec:
        raise Problem("job_authorization", "Review an exact execution request with a target and no embedded credentials.", 3)
    check_execution_authority(project, spec)
    with store.transaction():
        task = get_task(store, project, task_id)
        if task["authorization_refs"] and ref not in task["authorization_refs"]:
            raise Problem("job_authorization", "The task does not permit the selected reference.", 3)
        if source_changes(store, task):
            raise Problem("instructions_changed", "Review changed governing instructions first.", 3)
        fingerprint = approval_scope(store, task, spec)
        expiry = (datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)).isoformat()
        store.db.execute("""CREATE TABLE IF NOT EXISTS execution_approvals(
            ref TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id),
            task TEXT NOT NULL REFERENCES tasks(id), scope TEXT NOT NULL,
            expires_at TEXT NOT NULL, revoked_at TEXT)""")
        changed = store.db.execute("INSERT OR IGNORE INTO execution_approvals VALUES(?,?,?,?,?,NULL)",
                                   (ref, project, task_id, fingerprint, expiry))
        if not changed.rowcount:
            raise Problem("job_authorization", "An approval reference can only be issued once.", 3)
        store.event("execution_approval_issued", {"ref": ref, "reason": redact(reason)}, project, task_id)
    return {"ref": ref, "expires_at": expiry, "scope": fingerprint}


def revoke_execution_approval(store, project, ref):
    with store.transaction():
        row = lookup(store, ref)
        if row["project"] != project:
            raise Problem("job_authorization", "Approval belongs to another project.", 3)
        revoked = row["revoked_at"] or utc()
        if not row["revoked_at"]:
            store.db.execute("UPDATE execution_approvals SET revoked_at=? WHERE ref=?", (revoked, ref))
            store.event("execution_approval_revoked", {"ref": ref}, project, row["task"])
    return {"ref": ref, "revoked_at": revoked}
