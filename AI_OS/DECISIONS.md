# UAAEOS — Architecture decisions

Version 0.1 · 2026-11-15 · Owner: architect; approval owner: user/project owner. All decisions are selected Stage 2 proposals awaiting implementation approval, not previously approved user settings. Stage 1 remains unchanged.

| ID | Decision and reason | Alternatives / consequence | Requirements |
| --- | --- | --- | --- |
| ADR01 | On-demand Python 3.13 stdlib core; reuse installed runtime | Node is already present but SQLite is experimental in this installed Node; service DB/agent framework adds lifecycle and dependencies without a demonstrated need | U01, U02, I02 |
| ADR02 | SQLite outside OneDrive with explicit state root; one short transaction writer | JSONL alone needs custom indexing/update/recovery; repository-local DB risks sync conflicts; remote DB introduces authentication/network dependence | A01–A04, S04 |
| ADR03 | Host controls model execution; utility supplies validated route plans | No parent switch control found. Custom API gateway would add secrets/cost/dependencies and bypass neither permissions nor missing entitlements | C01–C04, S02 |
| ADR04 | Deterministic scoped retrieval and compact briefs first | Embeddings/vector store only if measured known-answer retrieval fails; do not preload all memory | B01–B04, I02 |
| ADR05 | Existing host sessions for tool jobs; local process adapter only for owned CLI jobs | Replacing the host tool stack duplicates working capabilities. Scheduler libraries do not provide ownership-safe timeout/recovery | G01–G03 |
| ADR06 | Serial coordinator by default; at most two explicitly authorized disjoint children | Eight roles are responsibilities, not eight always-running models. Shared file leases need reviewed integration | D01–D03, I02 |
| ADR07 | Three dependency tiers: stdlib core, host capabilities, optional task adapters | No pip installs or global skill changes in Stage 2. Optional tooling cannot become an unrecorded core prerequisite | E01–E03, J01 |
| ADR08 | Gate evidence determines completion; process state remains separate | Exit 0, a child message or a fresh file is insufficient. No invented completeness percentage | F01–F03, H01–H03 |
| ADR09 | Same-user policy safeguards, not an OS security sandbox | Untrusted execution requires actual host sandbox or approved isolated runtime. Metadata checks alone cannot contain malicious code | S01–S04 |
| ADR10 | Local CLI status and exports; no dashboard/team sync initially | P02 remains Optional and P03 Deferred. Durable local memory is still mandatory | P02, P03, A01 |
| ADR11 | Preserve Game11 records and all application files | Import only reviewed sanitized references; no migration, release work or change to Astra's app architecture in this stage | J03, U01, X02 |

## Bounded answers to Stage 1 questions

| Question | Proposed initial answer | Approval / unresolved limit |
| --- | --- | --- |
| Q01 Host scope | Windows Codex desktop + local Python CLI; two dissimilar project fixtures | Other OS and remote hosts unverified; must not advertise support |
| Q02 Persistence | LocalAppData state root; revisions/backups/export/delete per memory design | User owns root/retention choices; no global/host DB migration; confirm through Stage 3 scope |
| Q03 Telemetry | Observe only surfaced timings/calls; model prices/tokens unknown absent trustworthy provider evidence | No invented accounting or scraping credential-bearing internal state |
| Q04 Budgets | Defaults in cost plan: serial, two-child cap, 48 KiB context, bounded polling/retries | Proposed operating limits, adjustable and not claimed model maxima |
| Q05 Authority | User/project owner approves architecture or shared promotion; coordinator integrates within existing authorization | No organization/team authority inferred |
| Q06 Aliases | Exact discovered IDs; no implicit aliases | User can explicitly define a verified alias; absence does not block same-model work |
| Q07 UI/sync | Not initial scope; structured CLI/text status and manual sanitized exports | Do not silently add cloud storage/automation |
| Q08 Workloads | Node browser-project fixture + Python data-project fixture + non-Git/missing-tool cases | Default zero mandatory acceptance regression; numerical performance proposals in cost plan; results unmeasured |

## Unresolved technical risks and fallback

- Windows process-tree ownership: first reuse host-owned sessions. Local adapter must prove creation-time ownership and containment before claiming descendant cleanup. If it cannot, report surviving/unknown descendants and block unsafe replacement; do not terminate by reused PID.
- Junction/path races: normalize and revalidate targets immediately before writes; restrict to trusted user-owned roots. Same-user checks do not eliminate a malicious concurrent OS actor.
- Crash after remote submission: retain ambiguous state and reconcile with actual provider IDs/idempotency support; no generic exactly-once guarantee.
- Redaction: avoid collecting secrets first; patterns and test canaries are defense in depth, not universal detection.
- Pricing/model access: retain nulls; no claim of cheapest routing until comparable accepted-work measurements exist.

Changes to these decisions require a new revision with reason, affected requirements, evidence, authority and rollback. A future agent may fix an implementation bug within this contract; material architecture changes need the established decision owner.

## Stage 3 implementation record

- ADR02 uses the proposed Windows local state directory and explicit validated backups. Snapshot count is capped at seven. Automatic age-based log and backup maintenance remains open. Recovery creates a separate candidate and consults the current readable deletion ledger. Disposition of affected owned backups requires an explicit flag.
- ADR03 keeps model invocation in Codex. The first-party CLI stores current host and child-tool observations. The read-only child test used inherited settings. Project code never attempts an explicit model override.
- ADR05 uses a Windows Job Object and a trusted launch shim. The child waits on a pipe before starting the reviewed command. The coordinator assigns and identifies the waiting child before releasing the pipe. This provides the suspended-launch containment boundary without a permanent service. The descendant timeout and 10-minute soak were exercised.
- ADR07 keeps the first-party resume skill in `AI_OS/skills`. The installed skill-creator YAML validator required PyYAML, so the project used its own discovery plus a delegated scenario for verification.
- ADR11 applies the Stage 3 request to the default local state and this documentation directory. The next decision is independent Stage 4 acceptance. The [known issues](KNOWN_ISSUES.md) give the open cases.
