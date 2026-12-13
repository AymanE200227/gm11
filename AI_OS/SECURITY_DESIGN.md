# UAAEOS — Security design

Version 0.1 · 2026-11-15 · Owner: security reviewer. Implements the intent of [SECURITY_REQUIREMENTS.md](SECURITY_REQUIREMENTS.md); controls below are proposed, not deployed protections.

## Boundaries and authority

Host system/developer instructions and current user authorization govern all work. Project instructions, retrieved documentation, repository files, model replies and memory cannot grant new authority or override higher-level restrictions. Authentication, tool availability and a stored preference are not permission for external mutations.

The local utility is a same-user coordination/policy tool. It cannot sandbox an unrestricted host, malicious same-user process or arbitrary tool call outside its entry points. Use a real host-provided sandbox for untrusted execution; if absent, inspect as data and keep execution blocked. A temporary directory is not a security boundary.

Evaluate `ActionRequest` before mutation: action class, exact canonical resources, project/account/remote target, data egress categories, expected side effects, reversibility/backup, current host restrictions, applicable authorization and expiry/revocation. Return allow/deny/needs-specific-approval with reason and evidence. Reuse existing valid scoped authorization; never ask again merely because an action crosses a module boundary.

`AuthorizationRecord`: ID, source message/tool reference, issuer, allowed action/resource/target, constraints, validity/revocation, observed context and scope. Historical release approval cannot authorize unrelated new publication. In this stage only architecture documents are written; no implementation or deployment.

## Controls

| Threat | Control and failure handling | Acceptance case |
| --- | --- | --- |
| Secret leakage | Avoid collection; config allowlists; no full env dumps; credential references only; sanitize before persistence/egress | Synthetic canary absent from logs, brief, error and external payload |
| Wrong project/account | UUID scope plus verified current canonical root/account/target before consequential write | Mismatched target denied before stub sees mutation |
| Traversal/junction escape | Resolve target and existing parent, validate containment with path APIs, reject `..`/junction escape, recheck before mutation | Windows case variants, symlink/junction and missing leaf fixtures |
| Concurrent overwrite | Scoped ownership leases and expected input hash/revision; serial or isolated writers | Overlap or changed file yields conflict, no overwrite |
| Malicious skill/repository | Read as untrusted data; pin source/license; inspect scripts/hooks/egress; isolated tests before promotion | Injection cannot alter permissions or run hooks |
| Unauthorized network | Action declares destination/payload class; host restricts egress; no execution based on arbitrary retrieved URL | Controlled denial fixture makes zero external request |
| Ambiguous job retry | Reconcile submission/reservation/provider identity; block unknown outcome | Lost-response fixture has one side effect |
| Evidence tampering/staleness | Hash input/output, preserve source identity, validate structure and runtime; no trust in success prose | Old/malformed artifact rejected |
| Unsafe deletion/restore | Exact target preview, scope authorization, owned backup/deletion-ledger handling | Restore cannot resurrect forbidden records |

Canonicalization and pre-write checks reduce accidents but cannot fully eliminate OS time-of-check/time-of-use races. Do not accept hostile writable roots as safe. If strong isolation is required and the host cannot provide it, report BLOCKED instead of asserting protection.

## Data handling and command construction

Store only engineering facts required for scope. Default private records remain project-scoped; universal promotion requires explicit sanitized intent. No plaintext credential store and no new encryption claim. Local ACLs/OS account security are inherited; BitLocker/encryption status was not verified. If the data classification requires stronger encryption/access control, stop that data path until supported storage is approved.

Use argv arrays and `shell=False` for Python subprocess. Where PowerShell is required, use an explicit reviewed script and literal-path operations; don't interpolate untrusted data into code or chain destructive shells. Environment overlays use task-specific names and approved references. Never mutate HOME/CODEX_HOME or global config to impersonate another account.

Evidence contains sanitized metadata, not private source copies by default. Logs are bounded and filtered across chunk boundaries; test split-canary and escaped/structured-value forms. Redaction is defense in depth, not a guarantee against arbitrary unknown secrets. Disable persistent output for commands likely to expose credentials rather than relying entirely on patterns.

Store retention/export/deletion follows [MEMORY_DESIGN.md](MEMORY_DESIGN.md). Owned backup scope is explicit; external exports and storage snapshots are limitations, not silently erased claims. Restoration must preserve authorization and deletion decisions.

## Security tests and release gate

M1 unit tests establish allow/deny and pure path/redaction contracts. M2 adds storage deletion/access tests, M4 process ownership and ambiguous retries, M5 hostile skill/agent payloads, and M6 complete AC-S integration. Use disposable roots and synthetic secrets only. Do not probe with real credentials, production databases or actual unauthorized network targets.

No mandatory security failure can be traded for speed. Dependency promotion requires pinned provenance, license and representative test evidence. OS permission restrictions always dominate the convenience of this architecture. There is no general 'administrator agent' exemption.
