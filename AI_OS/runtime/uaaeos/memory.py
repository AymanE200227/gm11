from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import sqlite3
import tempfile

from .core import Problem, digest, encode, hash_file, identifier, inspect_root, utc
from .policy import contained, redact, state_root

SCHEMA = """
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS schema_meta(version INTEGER PRIMARY KEY, installed_at TEXT NOT NULL);
INSERT OR IGNORE INTO schema_meta VALUES(1, CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS projects(
 id TEXT PRIMARY KEY, root TEXT NOT NULL UNIQUE, parent TEXT REFERENCES projects(id),
 profile TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS records(
 id TEXT PRIMARY KEY, project TEXT REFERENCES projects(id), kind TEXT NOT NULL,
 current_revision INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS record_revisions(
 id TEXT NOT NULL REFERENCES records(id) ON DELETE CASCADE, revision INTEGER NOT NULL,
 payload TEXT NOT NULL, PRIMARY KEY(id, revision));
CREATE TABLE IF NOT EXISTS dependencies(
 id TEXT NOT NULL, revision INTEGER NOT NULL, source TEXT NOT NULL, fingerprint TEXT NOT NULL,
 PRIMARY KEY(id, revision, source),
 FOREIGN KEY(id, revision) REFERENCES record_revisions(id, revision) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS dependencies_source ON dependencies(source);
CREATE INDEX IF NOT EXISTS records_scope ON records(project, kind);
CREATE TABLE IF NOT EXISTS tasks(
 id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id),
 revision INTEGER NOT NULL, payload TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS jobs(
 id TEXT PRIMARY KEY, task TEXT NOT NULL REFERENCES tasks(id), dedup_key TEXT NOT NULL UNIQUE,
 revision INTEGER NOT NULL, payload TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS evidence(
 id TEXT PRIMARY KEY, task TEXT NOT NULL REFERENCES tasks(id), payload TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS events(
 sequence INTEGER PRIMARY KEY, project TEXT REFERENCES projects(id), task TEXT REFERENCES tasks(id),
 kind TEXT NOT NULL, at TEXT NOT NULL, payload TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS leases(
 project TEXT NOT NULL REFERENCES projects(id), resource TEXT NOT NULL UNIQUE, owner TEXT NOT NULL,
 generation TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS deletions(
 id TEXT PRIMARY KEY, project TEXT REFERENCES projects(id), at TEXT NOT NULL, authority TEXT NOT NULL);
COMMIT;
"""

KINDS = {
    "universal_practice", "user_constraint", "project_profile", "architecture",
    "dependency", "decision", "discovery", "completed_work", "pending_work", "issue",
    "limitation", "procedure", "handoff", "skill", "capability", "metric", "session_context",
}
STATES = {"verified_fact", "assumption", "proposal", "outdated", "unresolved_question"}


class Store:
    def __init__(self, directory, initialize=False):
        self.root = state_root(directory)
        if initialize:
            self.root.mkdir(parents=True, exist_ok=True)
        self.path = contained(self.root, "state.sqlite") if self.root.exists() else self.root / "state.sqlite"
        if not initialize and not self.path.is_file():
            raise Problem("missing_store", "Initialize the selected state directory first.", 3)
        mode = "rwc" if initialize else "rw"
        self.db = sqlite3.connect(self.path.as_uri() + "?mode=" + mode, uri=True, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        try:
            self.db.execute("PRAGMA foreign_keys=ON")
            self.db.execute("PRAGMA busy_timeout=5000")
            self.db.execute("PRAGMA synchronous=FULL")
            self.db.execute("PRAGMA secure_delete=ON")
            existing = self.db.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_meta'"
            ).fetchone()
            if initialize and not existing:
                other = self.db.execute("SELECT 1 FROM sqlite_master WHERE type='table'").fetchone()
                if other:
                    raise Problem("foreign_store", "The destination already contains a different database.", 3)
                self.db.executescript(SCHEMA)
            versions = self.db.execute("SELECT version FROM schema_meta").fetchall()
            if [row[0] for row in versions] != [1]:
                raise Problem("schema_version", "The store needs a supported migration or recovery.", 3)
            if self.db.execute("PRAGMA quick_check").fetchone()[0] != "ok":
                raise Problem("store_integrity", "Recover a verified backup into a separate state directory.", 3)
        except BaseException:
            self.db.close()
            raise

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.db.close()

    @contextmanager
    def transaction(self):
        savepoint = "nested_" + identifier().replace("-", "") if self.db.in_transaction else None
        self.db.execute("SAVEPOINT " + savepoint if savepoint else "BEGIN IMMEDIATE")
        try:
            yield
            self.db.execute("RELEASE " + savepoint if savepoint else "COMMIT")
        except BaseException:
            self.db.execute("ROLLBACK TO " + savepoint if savepoint else "ROLLBACK")
            if savepoint:
                self.db.execute("RELEASE " + savepoint)
            raise

    def event(self, kind, data, project=None, task=None):
        self.db.execute("INSERT INTO events(project,task,kind,at,payload) VALUES(?,?,?,?,?)",
                        (project, task, kind, utc(), encode(redact(data))))

    def register(self, root, parent=None):
        profile = inspect_root(root)
        if self.root.is_relative_to(Path(profile["root"])):
            raise Problem("state_location", "Keep state outside the registered project.", 3)
        normalized = os.path.normcase(profile["root"])
        with self.transaction():
            existing = self.db.execute("SELECT id,parent FROM projects WHERE root=?", (normalized,)).fetchone()
            if existing:
                if existing["parent"] != parent:
                    raise Problem("project_conflict", "The root is already registered under another scope.", 6)
                return existing["id"]
            if parent and not Path(profile["root"]).is_relative_to(self.project(parent)):
                raise Problem("project_scope", "The subproject root must belong to its parent.", 3)
            project = identifier()
            self.db.execute("INSERT INTO projects VALUES(?,?,?,?)", (project, normalized, parent, encode(profile)))
            self.event("project_registered", {}, project)
        return project

    def project(self, project):
        row = self.db.execute("SELECT root FROM projects WHERE id=?", (project,)).fetchone()
        if not row:
            raise Problem("unknown_project", "The selected project is not registered.", 3)
        return Path(row[0])

    def put(self, project, record, expected=0):
        record = redact(record)
        record_id = record.get("id") or identifier()
        kind, state = record.get("kind"), record.get("state")
        if kind not in KINDS or state not in STATES or not record.get("author") or not record.get("sources"):
            raise Problem("record_contract", "Provide kind, epistemic state, author and source references.")
        if not project and kind not in {"universal_practice", "user_constraint", "capability", "skill"}:
            raise Problem("record_scope", "This record requires a project scope.", 3)
        if kind == "decision" and any(k not in record for k in ("rationale", "alternatives", "consequences", "approval")):
            raise Problem("decision_contract", "Provide rationale, alternatives, consequences and approval.")
        record.setdefault("observed_at", utc())
        record.setdefault("dependencies", {})
        record.setdefault("freshness", {})
        record.setdefault("scope", {})
        if any(not isinstance(record[key], dict) for key in ("dependencies", "freshness", "scope")):
            raise Problem("record_contract", "Dependencies, freshness and scope must be objects.")
        if "evidence_ids" in record and (not isinstance(record["evidence_ids"], list)
                or not all(isinstance(ref, str) and ref for ref in record["evidence_ids"])):
            raise Problem("record_contract", "Evidence IDs must be a list of nonempty strings.")
        with self.transaction():
            if project:
                self.project(project)
            current = self.db.execute("SELECT * FROM records WHERE id=?", (record_id,)).fetchone()
            self.validate_record_evidence(project, record)
            if kind == "skill":
                self.validate_skill_record(record)
            if record_id in self.recovery_catalog()["deletions"]:
                raise Problem("deleted_record", "The record has a deletion entry.", 6)
            if current and (current["project"] != project or current["kind"] != kind):
                raise Problem("record_scope", "The revision cannot change record scope or kind.", 3)
            revision = (current["current_revision"] if current else 0)
            if revision != expected:
                raise Problem("revision_conflict", "Reload the current record before correcting it.", 6)
            if current:
                self.db.execute("UPDATE records SET current_revision=? WHERE id=?", (revision + 1, record_id))
            else:
                self.db.execute("INSERT INTO records VALUES(?,?,?,?)", (record_id, project, kind, 1))
            record.update(id=record_id, project_id=project, revision=revision + 1, supersedes=revision or None)
            self.db.execute("INSERT INTO record_revisions VALUES(?,?,?)", (record_id, revision + 1, encode(record)))
            self.db.executemany("INSERT INTO dependencies VALUES(?,?,?,?)",
                                [(record_id, revision + 1, source, version)
                                 for source, version in record["dependencies"].items()])
            self.event("record_revised", {"id": record_id, "revision": revision + 1}, project)
        return record

    def validate_record_evidence(self, project, record):
        from .context import source_changes
        from .verification import SEMANTIC_GATES, evidence_is_current, proof_is_latest, semantic_status

        if record["state"] != "verified_fact":
            return
        if not record.get("evidence_ids"):
            raise Problem("missing_evidence", "A verified fact requires evidence.")
        for ref in record["evidence_ids"]:
            evidence = self.db.execute(
                """SELECT e.payload,t.payload AS task_payload,e.task,e.rowid AS position
                   FROM evidence e JOIN tasks t ON t.id=e.task
                   WHERE e.id=? AND t.project IS ?""",
                (ref, project),
            ).fetchone()
            if not evidence:
                raise Problem("missing_evidence", "A verified fact requires passing evidence in its scope.")
            proof = json.loads(evidence[0])
            task = json.loads(evidence["task_payload"])
            if proof["result"] != "PASS" or not evidence_is_current(
                self.project(project), task, proof, source_changes(self, task)
            ):
                raise Problem("stale_evidence", "Evidence must pass for the current task revision.")
            if (proof["gate"] not in SEMANTIC_GATES or semantic_status(self, self.project(project), task, proof) != "PASS"
                    or not proof_is_latest(self, evidence["task"], proof, evidence["position"])):
                raise Problem("stale_evidence", "Evidence needs current semantic acceptance and may not be superseded.")

    def validate_skill_record(self, record):
        from .coordination import validate_skill_proofs

        candidate = record.get("candidate")
        if candidate is not None and not isinstance(candidate, dict):
            raise Problem("skill_contract", "The skill candidate must be an object.")
        if isinstance(candidate, dict):
            validate_skill_proofs(self, candidate)

    def present_record(self, record):
        record["fresh"] = self.freshness(record)
        if (not record["fresh"] and record["kind"] == "skill"
                and isinstance(record.get("candidate"), dict)
                and record["candidate"].get("status") in ("tested", "operational")):
            record["candidate"]["status"] = "degraded"
        return record

    def freshness(self, record, visiting=frozenset()):
        if record["id"] in visiting:
            return False
        if record["state"] == "outdated":
            return False
        expires = record["freshness"].get("expires_at")
        if expires and datetime.fromisoformat(expires) <= datetime.now(timezone.utc):
            return False
        project = record["project_id"]
        for source, expected in record["dependencies"].items():
            try:
                if source.startswith("record:"):
                    ref = self.get(project, source.removeprefix("record:"), raw=True)
                    if str(ref["revision"]) != expected or not self.freshness(ref, visiting | {record["id"]}):
                        return False
                elif not project or hash_file(contained(self.project(project), source)) != expected:
                    return False
            except (OSError, Problem):
                return False
        try:
            self.validate_record_evidence(project, record)
            if record["kind"] == "skill":
                self.validate_skill_record(record)
        except (Problem, OSError, ValueError, TypeError, KeyError):
            return False
        return True

    def get(self, project, record_id, revision=None, raw=False):
        row = self.db.execute(
            """SELECT v.payload FROM records r JOIN record_revisions v ON r.id=v.id
               WHERE r.project IS ? AND r.id=? AND v.revision=coalesce(?, r.current_revision)""",
            (project, record_id, revision),
        ).fetchone()
        if not row:
            raise Problem("unknown_record", "No record in the selected scope.", 3)
        record = json.loads(row[0])
        if not raw:
            self.present_record(record)
        return record

    def query(self, project, *, kind=None, text="", scope=None, limit=50, include_stale=False):
        if project:
            self.project(project)
        sql = """SELECT v.payload FROM records r JOIN record_revisions v
                 ON r.id=v.id AND r.current_revision=v.revision WHERE r.project IS ?"""
        args = [project]
        if kind:
            sql += " AND r.kind=?"
            args.append(kind)
        matches = []
        for row in self.db.execute(sql, args):
            record = json.loads(row[0])
            if any(record["scope"].get(key) != value for key, value in (scope or {}).items()):
                continue
            if text.casefold() not in row[0].casefold():
                continue
            self.present_record(record)
            if include_stale or record["fresh"]:
                matches.append(record)
        matches.sort(key=lambda record: (record["observed_at"], record["id"]), reverse=True)
        return matches[:max(0, min(200, limit))]

    def export(self, project):
        if project:
            self.project(project)
        with self.transaction():
            records = redact(self._export_rows(project))
            refs = {ref for record in records for ref in record.get("evidence_ids", [])}
            task_ids = {self.proof_task(project, ref) for ref in refs}
            tasks, jobs, evidence, reviews = [], {}, [], []
            for task_id in sorted(task_ids):
                task = self.db.execute("SELECT payload FROM tasks WHERE id=?", (task_id,)).fetchone()
                tasks.append(json.loads(task[0]))
                for row in self.db.execute("SELECT payload FROM events WHERE task=? AND kind='evidence_reviewed' ORDER BY sequence",
                                           (task_id,)):
                    reviews.append({"task": task_id, "review": json.loads(row[0])})
                for row in self.db.execute("SELECT payload FROM evidence WHERE task=? ORDER BY rowid", (task_id,)):
                    proof = json.loads(row[0])
                    evidence.append({"task": task_id, "proof": proof})
                    if job_id := proof.get("job_id"):
                        job = self.db.execute("SELECT payload FROM jobs WHERE id=? AND task=?", (job_id, task_id)).fetchone()
                        if not job:
                            raise Problem("export_evidence", "An evidence job is missing or belongs to another task.", 3)
                        jobs[job_id] = json.loads(job[0])
            manifest = redact(dict(schema_version=2, project_id=project, records=records, tasks=tasks,
                                   jobs=list(jobs.values()), evidence=evidence, reviews=reviews))
        return dict(manifest, sha256=digest(manifest))

    def proof_task(self, project, ref):
        row = self.db.execute("SELECT e.task FROM evidence e JOIN tasks t ON t.id=e.task "
                              "WHERE e.id=? AND t.project IS ?", (ref, project)).fetchone()
        if not row:
            raise Problem("export_evidence", "A linked evidence ID is missing from the selected scope.", 3)
        return row[0]

    def import_proofs(self, project, manifest):
        def insert(table, key, values, statement):
            row = self.db.execute(f"SELECT * FROM {table} WHERE id=?", (key,)).fetchone()
            if row is None:
                self.db.execute(statement, values)
            elif tuple(row) != values:
                raise Problem("evidence_collision", "An imported proof relation would overwrite existing data.", 6)

        task_ids = set()
        for task in manifest["tasks"]:
            if task["project_id"] != project:
                raise Problem("export_scope", "An exported task is outside the selected scope.", 3)
            key = task["id"]
            task_ids.add(key)
            insert("tasks", key, (key, project, task["revision"], encode(task)), "INSERT INTO tasks VALUES(?,?,?,?)")
        for job in manifest["jobs"]:
            if job["project_id"] != project or job["task_id"] not in task_ids or job["active"]:
                raise Problem("export_evidence", "Only terminal jobs in the exported scope may be restored.", 3)
            key = job["id"]
            insert("jobs", key, (key, job["task_id"], job["dedup_key"], job["revision"], encode(job)),
                   "INSERT INTO jobs VALUES(?,?,?,?,?)")
        for item in manifest["evidence"]:
            task, proof = item["task"], item["proof"]
            if task not in task_ids or (proof.get("job_id") and not self.db.execute(
                "SELECT 1 FROM jobs WHERE id=? AND task=?", (proof["job_id"], task)
            ).fetchone()):
                raise Problem("export_evidence", "Imported evidence is missing its task or job.", 3)
            key = proof["id"]
            insert("evidence", key, (key, task, encode(proof)), "INSERT INTO evidence VALUES(?,?,?)")
        for item in manifest.get("reviews", []):
            task, review = item["task"], item["review"]
            proof = self.db.execute("SELECT payload FROM evidence WHERE id=? AND task=?",
                                    (review["evidence_id"], task)).fetchone()
            if task not in task_ids or not proof or digest(json.loads(proof[0])) != review["claim_digest"]:
                raise Problem("export_evidence", "Imported review lacks its original scoped claim.", 3)
            if not self.db.execute("SELECT 1 FROM events WHERE task=? AND kind='evidence_reviewed' AND payload=?",
                                   (task, encode(review))).fetchone():
                self.event("evidence_reviewed", review, project, task)

    def _export_rows(self, project):
        return [json.loads(row[0]) for row in self.db.execute(
            """SELECT v.payload FROM records r JOIN record_revisions v ON r.id=v.id
               WHERE r.project IS ? ORDER BY v.id,v.revision""", (project,)
        )]

    def import_records(self, project, manifest):
        data = manifest["records"]
        version = manifest["schema_version"]
        body = {key: value for key, value in manifest.items() if key != "sha256"}
        if version not in (1, 2) or digest(data if version == 1 else body) != manifest["sha256"]:
            raise Problem("export_integrity", "The export does not match its declared fingerprint.", 3)
        if manifest["project_id"] != project:
            raise Problem("record_scope", "Restore the export into the matching project scope.", 3)
        with self.transaction():
            if project:
                self.project(project)
            if version == 2:
                self.import_proofs(project, redact(manifest))
            deletions = self.recovery_catalog()["deletions"]
            imported = set()
            for record in data:
                record = redact(record)
                key, revision = record["id"], record["revision"]
                if record["project_id"] != project or record["kind"] not in KINDS or record["state"] not in STATES:
                    raise Problem("export_scope", "An export record does not match its scope or schema.", 3)
                if key in deletions:
                    raise Problem("deleted_record", "Restore would resurrect a deleted record.", 3)
                for ref in record.get("evidence_ids", []):
                    self.proof_task(project, ref)
                if key not in imported:
                    if revision != 1 or self.db.execute("SELECT 1 FROM records WHERE id=?", (key,)).fetchone():
                        raise Problem("record_collision", "Restore would overwrite an existing record.", 6)
                    self.db.execute("INSERT INTO records VALUES(?,?,?,?)", (key, project, record["kind"], 1))
                    imported.add(key)
                else:
                    existing = self.db.execute("SELECT kind,current_revision FROM records WHERE id=?", (key,)).fetchone()
                    if existing["current_revision"] + 1 != revision or existing["kind"] != record["kind"]:
                        raise Problem("export_revision", "Restore contains an invalid revision sequence.", 3)
                    self.db.execute("UPDATE records SET current_revision=? WHERE id=?", (revision, key))
                self.db.execute("INSERT INTO record_revisions VALUES(?,?,?)", (key, revision, encode(record)))
                self.db.executemany("INSERT INTO dependencies VALUES(?,?,?,?)",
                                    [(key, revision, source, version) for source, version in record["dependencies"].items()])
            self.event("records_restored", {"count": len(imported)}, project)
            if self.db.execute("PRAGMA foreign_key_check").fetchone():
                raise Problem("export_evidence", "Restore did not preserve foreign keys.", 3)
        return len(imported)

    def backup(self):
        with self.transaction(), closing_backup(self) as (temporary, destination):
            source = readonly(self.path)
            target = sqlite3.connect(temporary)
            try:
                source.backup(target)
                validate_snapshot(target)
            finally:
                source.close()
                target.close()
            catalog = self.recovery_catalog()
            catalog["snapshots"][destination.name] = hash_file(temporary)
            self.write_recovery_catalog(catalog)
            os.replace(temporary, destination)
            backups = sorted((path for path in self.owned_backups() if path.name in catalog["snapshots"]),
                             key=lambda path: path.stat().st_mtime)
            for expired in backups[:-7]:
                expired.unlink()
                del catalog["snapshots"][expired.name]
            if len(backups) > 7:
                self.write_recovery_catalog(catalog)
        return destination

    def owned_backups(self):
        root = contained(self.root, "backups")
        return [p for p in root.glob("state-*.sqlite") if not p.is_symlink() and p.is_file()]

    def recover_candidate(self, snapshot, destination):
        path = contained(self.root, snapshot)
        if path not in self.owned_backups():
            raise Problem("backup_scope", "Select a backup owned by this store.", 3)
        with self.transaction():
            catalog = self.recovery_catalog()
            return restore_candidate(path, destination, catalog["deletions"].values(), catalog["snapshots"].get(path.name))

    def recovery_catalog(self):
        path = contained(self.root, "recovery.json")
        catalog = read_recovery_catalog(path) if path.exists() else {"snapshots": {}, "deletions": {}}
        for row in self.db.execute("SELECT id,project,at,authority FROM deletions"):
            catalog["deletions"][row["id"]] = list(row)
        return catalog

    def write_recovery_catalog(self, catalog):
        write_recovery_catalog(contained(self.root, "recovery.json"), catalog)

    def delete(self, project, record_id, expected, authority, apply=False, purge_backups=False):
        if not authority:
            raise Problem("missing_authority", "Record the authorization source for deletion.", 3)
        with self.transaction():
            record = self.get(project, record_id)
            if record["revision"] != expected:
                raise Problem("revision_conflict", "Reload the current record before deletion.", 6)
            affected = []
            for backup in self.owned_backups():
                source = readonly(backup)
                try:
                    if source.execute("SELECT 1 FROM records WHERE id=?", (record_id,)).fetchone():
                        affected.append(backup)
                finally:
                    source.close()
            result = {"id": record_id, "revision": expected, "owned_backups": [str(p) for p in affected],
                      "applied": apply}
            if not apply:
                return result
            if affected and not purge_backups:
                raise Problem("retained_backups", "Use the preview to review affected backups before explicitly purging them.", 3)
            deletion = (record_id, project, utc(), redact(authority))
            catalog = self.recovery_catalog()
            catalog["deletions"][record_id] = list(deletion)
            self.write_recovery_catalog(catalog)
            for backup in affected:
                backup.unlink()
            deleted = self.db.execute("DELETE FROM records WHERE id=? AND project IS ? AND current_revision=?",
                                      (record_id, project, expected))
            if deleted.rowcount != 1:
                raise Problem("revision_conflict", "The record changed before deletion.", 6)
            self.db.execute("INSERT INTO deletions VALUES(?,?,?,?)", deletion)
            self.event("record_deleted", {"id": record_id}, project)
        return result


def read_recovery_catalog(path):
    envelope = json.loads(path.read_text(encoding="utf-8"))
    catalog = envelope["catalog"]
    if envelope["sha256"] != digest(catalog):
        raise Problem("recovery_catalog", "Recovery catalog checksum failed.", 3)
    return catalog


def write_recovery_catalog(path, catalog):
    handle, temporary = tempfile.mkstemp(dir=path.parent, prefix=".recovery-")
    try:
        with os.fdopen(handle, "w", encoding="utf-8") as output:
            output.write(encode({"catalog": catalog, "sha256": digest(catalog)}))
            output.flush()
            os.fsync(output.fileno())
        os.replace(temporary, path)
    finally:
        Path(temporary).unlink(missing_ok=True)


def recover_corrupt(directory, snapshot, destination):
    root = state_root(directory)
    path = contained(root, snapshot)
    if (path.parent != contained(root, "backups") or not path.is_file()
            or Path(snapshot).is_symlink()):
        raise Problem("backup_scope", "Select a cataloged snapshot in the owned backup directory.", 3)
    catalog_path = contained(root, "recovery.json")
    if not catalog_path.is_file():
        raise Problem("recovery_catalog", "The independent deletion and snapshot catalog is required.", 3)
    catalog = read_recovery_catalog(catalog_path)
    fingerprint = catalog["snapshots"].get(path.name)
    if not fingerprint:
        raise Problem("backup_scope", "The snapshot is not in this store's recovery catalog.", 3)
    return restore_candidate(path, destination, catalog["deletions"].values(), fingerprint)


def restore_candidate(path, destination, deletions, fingerprint=None):
    target_root = state_root(destination)
    if target_root.exists():
        raise Problem("recovery_target", "Choose a new state directory for recovery.", 3)
    if fingerprint and hash_file(path) != fingerprint:
        raise Problem("backup_integrity", "The backup does not match its catalog fingerprint.", 4)
    from contextlib import closing

    with closing(readonly(path)) as source, closing(sqlite3.connect(":memory:")) as target:
        validate_snapshot(source)
        source.backup(target)
        if fingerprint and hash_file(path) != fingerprint:
            raise Problem("backup_integrity", "The backup changed during recovery.", 4)
        target.execute("PRAGMA foreign_keys=ON")
        target.execute("PRAGMA secure_delete=ON")
        if target.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='execution_approvals'").fetchone():
            target.execute("UPDATE execution_approvals SET revoked_at=? WHERE revoked_at IS NULL", (utc(),))
        for key, project, at, authority in deletions:
            target.execute("DELETE FROM records WHERE id=?", (key,))
            known = target.execute("SELECT id FROM projects WHERE id=?", (project,)).fetchone()
            target.execute("INSERT OR IGNORE INTO deletions VALUES(?,?,?,?)",
                           (key, known[0] if known else None, at, authority))
        target.commit()
        validate_snapshot(target)
        validate_proof_links(target)
        target_root.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=target_root.parent, prefix=".recovery-") as workspace:
            staged = Path(workspace) / "candidate"
            staged.mkdir()
            with closing(sqlite3.connect(staged / "state.sqlite")) as db:
                target.backup(db)
                validate_snapshot(db)
                validate_proof_links(db)
            staged_deletions = {row[0]: list(row) for row in target.execute("SELECT * FROM deletions")}
            write_recovery_catalog(staged / "recovery.json", {"snapshots": {}, "deletions": staged_deletions})
            if target_root.exists():
                raise Problem("recovery_target", "The recovery destination already exists.", 3)
            staged.rename(target_root)
    return target_root


def validate_proof_links(db):
    for project, payload in db.execute("SELECT r.project,v.payload FROM records r JOIN record_revisions v ON v.id=r.id"):
        for ref in json.loads(payload).get("evidence_ids", []):
            if not db.execute("SELECT 1 FROM evidence e JOIN tasks t ON t.id=e.task WHERE e.id=? AND t.project IS ?",
                              (ref, project)).fetchone():
                raise Problem("backup_integrity", "A linked proof is missing from the restored scope.", 4)


def readonly(path):
    return sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)


def validate_snapshot(db):
    if db.execute("PRAGMA integrity_check").fetchone()[0] != "ok" or db.execute("PRAGMA foreign_key_check").fetchone():
        raise Problem("backup_integrity", "The backup failed integrity verification.", 4)
    if db.execute("SELECT version FROM schema_meta").fetchall() != [(1,)]:
        raise Problem("schema_version", "The backup uses an unsupported schema.", 3)


@contextmanager
def closing_backup(store):
    root = contained(store.root, "backups")
    root.mkdir(exist_ok=True)
    handle, temporary = tempfile.mkstemp(dir=root, prefix=".backup-")
    os.close(handle)
    try:
        yield Path(temporary), root / f"state-{identifier()}.sqlite"
    finally:
        Path(temporary).unlink(missing_ok=True)
