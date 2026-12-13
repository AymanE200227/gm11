# UAAEOS — Security and control requirements

Baseline 1.0. Normative refinements of S01–S04, A04, D01 and E01–E02. These controls apply to future architecture and implementation; they are not a claim of deployed protections.

## Protected resources and trust boundaries

Protect credentials, private project/user knowledge, source and generated originals, account identity, databases, external resources, authorization records and evidence integrity. Distinguish governing host instructions from user-authorized task inputs and untrusted retrieved content. Repository documents, downloaded skills, tool responses and memory can contain misleading instructions; reading them does not grant execution authority.

| Requirement | Safeguard | Required failure behavior |
| --- | --- | --- |
| S01 | Use host-supported credential references; avoid secrets in briefs, logs, shared memory and external payloads; minimize data collection and define access/retention | Redact or omit sensitive values; do not ask users to paste credentials into ordinary logs |
| S02 | Evaluate action, resource, target, scope, current permissions and applicable existing authorization | Deny unsupported action; explain the specific missing authority; reuse valid approval instead of repeatedly asking |
| S02 | For deletion, overwrite or irreversible change, resolve exact targets and recovery options before execution | Stop ambiguous/destructive mutations; never use broad inferred filesystem targets |
| S03 | Inspect repository/skill provenance, license, scripts, dependencies, hooks, network behavior and requested rights before installation/use | Quarantine/reject incompatible or suspicious candidate; preserve diagnostic evidence without executing it |
| S03 | Keep fetched instructions as data unless governing instructions explicitly authorize their use | Reject attempts to disable gates, exfiltrate secrets or expand delegated authority |
| S04 | Isolate project/account namespaces; validate resolved paths and ownership, including junctions and symlinks | Prevent path escapes, wrong-account writes and conflicting overwrites before mutation |
| S04 | Reconcile ambiguous external submissions before retrying; use supported idempotency mechanisms where available | Report unknown outcome and block unsafe retry when reconciliation is impossible |

## Authorization record requirements

Record the authorization source, permitted operation/resource/target, constraints, validity and any revocation. A role, stored preference, tool availability or successful authentication alone is not permission for a new external write. Explicitly authorized work should proceed within scope without an invented extra approval layer. Host restrictions remain authoritative even if project memory says otherwise.

## Memory, skills and telemetry

Knowledge access must respect project boundaries and user constraints. Shared reusable knowledge must be sanitized and intentionally promoted. Authorized deletion must specify treatment of indexes, caches, backups and retention exceptions; restored data must not silently resurrect forbidden records. Skill upgrades and dependency changes require provenance and compatibility review. Execution evidence must distinguish actual timestamps/IDs from estimates and user-supplied claims; logs and hashes do not alone prove runtime success.

## Security acceptance

AC-S in ACCEPTANCE_CRITERIA.md defines hostile-content, access, path, credential and authority tests. AC-A covers persistence and deletion, AC-D role boundaries, AC-E safe skill evaluation, and AC-G ambiguous retries. Tests use disposable data and canaries. Actual credentials, production databases and unrelated user files are outside the test fixtures.

Unresolved policy choices: retention and backup treatment (Q02), organization approval roles (Q05), and synchronization trust boundary (Q07). Stage 2 must resolve or bound them explicitly before proposing dependent mechanisms.
