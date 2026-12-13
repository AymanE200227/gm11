# UAAEOS — Persistent memory design

Version 0.1 · 2026-11-15 · Owner: memory owner. Proposed storage contract; no UAAEOS database has been created. Python/SQLite compatibility probes are distinct from implementation acceptance.

## Location and scope

At explicitly authorized initialization, resolve `%LOCALAPPDATA%\UAAEOS` or the supplied `--state-dir`; validate local ownership and reject known cloud-synchronized/network roots. Store `state.sqlite`, owned `jobs/` logs and `backups/` there. Tests always override to disposable directories. No state in Game11 `data/`, no host-internal Codex SQLite access, no automatic writes to Codex memory files. The existing memory notes mechanism remains governed by host authorization rules.

UUID project identities are independent of paths. `projects` stores canonical root, optional parent project ID and discovery fingerprint. A move requires explicit rebind with provenance; similarly named paths do not merge automatically. Every query accepts a scope object: project/subproject, task, session, agent and model where relevant. Include ancestor project facts only explicitly; never retrieve sibling projects by textual similarity. Universal/user records require intentional promotion and sanitization. Logical scopes isolate compliant callers, not hostile code running as the same OS user.

## Minimal relational schema (v1)

Use SQLite foreign keys, explicit transactions, `busy_timeout=5000`, rollback journal and `synchronous=FULL`; one writer, short transactions, no transaction across a model/tool call. Begin mutations with `BEGIN IMMEDIATE`. Reject unsupported future schema versions. Verify JSON payload types in Python; indexed relational columns carry identity/scope/status rather than depending on JSON queries.

| Table | Required fields / constraints |
| --- | --- |
| `schema_meta` | integer version, migration ID, applied UTC, implementation hash |
| `projects` | UUID PK, canonical root UNIQUE, parent FK nullable, label, created UTC, revision |
| `records` | UUID PK, project FK nullable, scope_kind, kind, current_revision, deleted flag |
| `record_revisions` | `(record_id,revision)` PK, task/session/agent/model refs nullable, epistemic_state, payload JSON, author, observed UTC, source_refs JSON, freshness JSON, authority_ref nullable, supersedes revision nullable |
| `dependencies` | dependent revision FK, source kind/ref, expected fingerprint; indexed by source ref |
| `tasks` | UUID PK, project FK, objective, lifecycle state, reason, owner, acceptance JSON, next_action, brief record FK, revision |
| `jobs` | UUID PK, task FK, dedup_key, active reservation nullable UNIQUE, spec JSON, observation JSON, revision |
| `evidence` | UUID PK, task/job FKs, requirement IDs, gate, result, timestamp, input/output fingerprints, method, sanitized artifact refs, limitations |
| `events` | monotonic sequence PK, project/task refs, event kind, UTC, actor, sanitized payload; append-only except authorized purge |
| `leases` | canonical resource key PK, owner task/agent, generation token, input hash, issued UTC, expiry UTC |

Capabilities, skills, issues, decisions, procedures, metrics and handoffs use typed `records`, not separate databases. Their required typed payloads live in the corresponding designs. Valid `kind` values cover universal practice, user constraint, project profile, architecture, dependency, decision, discovery, completed/pending work, issue, limitation, procedure, handoff, skill, capability, metric and session/agent context. Tests seed every category, not just generic notes.

Epistemic states: `verified_fact`, `assumption`, `proposal`, `outdated`, `unresolved_question`. Decision payload additionally has alternatives, rationale, consequences, approval state/source and supersession. Freshness is `{source_hashes, observed_version, expires_at|null, invalidation_conditions}`. A hash is for source identity, not a proof that a statement is true. No floating confidence score replaces these states.

## Writes, retrieval and invalidation

`put` requires the caller's `expected_revision`; mismatch returns CONFLICT, never last-writer-wins. Validate authorization/scope, payload, provenance and evidence before a single atomic revision/current-pointer/event transaction. Corrections append a revision and retain rationale. Supersession does not erase the old decision. Verified facts require applicable evidence IDs; deleting or losing evidence removes verified eligibility, without asserting the fact false.

Source changes invalidate only dependent records, including transitive derivations with cycle protection. Preserve old versions for history, exclude stale facts from authoritative briefs, and surface conflicts instead of selecting the most recent text blindly. Revalidate on use; a time-to-live alone never makes a changed source safe.

Retrieve by explicit scope, requirements, resource paths, kind, tags and stable IDs first, then bounded lexical matching within that set. Return reasons, freshness and omitted counts. Initial retrieval needs no embeddings. [CONTEXT_ENGINEERING.md](CONTEXT_ENGINEERING.md) defines brief precedence and limits.

## Recovery, export and deletion

1. On open: validate path/schema, run `quick_check`, inspect unresolved job reservations and prior unclean marker. Never auto-retry an ambiguous job.
2. On corruption: stop writes, preserve the failed store, verify the newest owned backup and restore into a separate candidate. Promote only after integrity and reference checks; never overwrite the only copy.
3. Backup with SQLite's backup API, not a blind live-file copy. Snapshot before schema migration, explicit deletion and significant import; at most once per day on mutation otherwise. Proposed retention: seven daily backups plus pre-migration backup until migration acceptance. No always-on timer.
4. Export a versioned JSON manifest plus selected sanitized records/evidence and SHA-256 hashes. No credentials/raw environment. Restore into a temporary database, validate schema/FKs/hashes/scopes, then explicitly import/replace; default import never merges colliding IDs silently.
5. Authorized delete takes exact IDs/scope and a preview of revisions, dependent caches, owned logs and owned backup copies. Purge sensitive payloads, invalidate dependent evidence and retain only minimal deletion identity/time/authority tombstones where allowed. Rebuild or remove affected owned backups before reporting logical deletion complete. Backups under legal/owner retention stay BLOCKED with reason; no silent exception.
6. Restores apply the current deletion ledger before promotion. User-managed exports and external backups cannot be recalled by the utility; list that limitation. SQLite free-page cleanup/`secure_delete` plus controlled VACUUM may reduce recoverable DB data but cannot promise SSD, filesystem snapshot or cloud physical erasure. Do not retain a pre-deletion backup containing the very data authorized for purge.

Proposed raw diagnostic retention is zero by default: stream sanitized bounded logs only. Job logs expire after 30 days unless explicitly pinned to active acceptance; stable evidence summaries/hashes remain. Deletion, migrations and cleanup run on explicit commands or initialization maintenance, never background surprise writes.

## Acceptance and dependency evidence

AC-A/AC-S must test fresh-process reopen, interrupted transactions, CAS conflict, all categories/scopes/states, targeted invalidation, backup restore, corrupted backup rejection, export collisions and deletion resurrection prevention. The Stage 2 temporary probe passed only basic commit/reopen/rollback/backup; these scenarios remain NOT TESTED.

Primary references: [Python sqlite3](https://docs.python.org/3.13/library/sqlite3.html), [SQLite deployment guidance](https://www.sqlite.org/whentouse.html), [SQLite public-domain status](https://www.sqlite.org/copyright.html). Selection avoids a database service; concurrency and recovery still require application tests.
