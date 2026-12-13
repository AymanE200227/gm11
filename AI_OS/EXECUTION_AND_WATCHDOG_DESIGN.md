# UAAEOS — Execution, watchdog and progress

Version 0.1 · 2026-11-15 · Owner: operations owner. Proposed contracts; no daemon or job supervisor was installed. G01–G03 and F01–F03 remain runtime-unverified.

## Reuse boundaries

Prefer host `exec`/session/write_stdin or purpose-built tool identities for work already owned by the host. The utility records and reconciles those observations; it cannot impersonate an in-chat tool. A separate local subprocess supervisor is needed only for CLI-owned jobs that must outlive a caller. Start it on demand, without a visible extra Windows window, and terminate it after its job; no permanent service or cron.

The host adapter exposes `start(spec)`, `observe(identity)`, `cancel_owned(identity)` and `reconcile(identity)`. Unsupported operations return explicit capability limitations. Model dispatch, remote generation and browser jobs may have different provider IDs and cancellation semantics; never treat a timeout as cancellation confirmation.

## JobSpec and JobObservation

Spec fields: UUID, task/project IDs, adapter, action/argv (list), canonical cwd, explicit environment variable references/allowlist, inputs and hashes, expected artifacts and validators, idempotency class, dedup key, authorization, expected duration (nullable), deadline, stall policy, retry policy, log policy and owned resource leases. Sensitive argv is prohibited; use approved secret references and never serialize values.

Observation fields: reservation/submission/started UTC, host session/provider ID; local PID **and creation identity**, supervisor UUID/creation identity, last observed alive UTC, last output UTC, last meaningful progress UTC, heartbeat, exit code or null, stdout/stderr refs, output truncation counts, process_survives (true/false/unknown), state/reason, attempt, next check, evidence IDs. UTC records timeline; monotonic clock measures within-process deadlines. On restart, reconcile wall-clock deadlines and record clock anomalies rather than producing negative durations.

## Submission and duplicate prevention

1. Authorize exact action/target, validate inputs/paths/leases, and reserve a dedup key in a short SQLite transaction before launch. Key = project + canonical action/target + input hashes + explicit operation generation. Active key is unique.
2. If an existing reservation matches, return its status and reconcile, never create another process automatically. A confirmed completed deterministic result is reusable only with fresh evidence; an intentional rerun needs a new generation/reason.
3. Launch outside the transaction. Record returned identity immediately. Crash between submission and identity persistence produces `unknown_outcome` and BLOCKED pending reconciliation, not 'never started'. For local supervisor, use an owned launch token/ack record to aid reconciliation; lack of proof still blocks duplicate launch.
4. Remote side effects require provider idempotency/reconciliation where available. Lost response without either mechanism stays blocked. No generic exactly-once promise.
5. Release active reservation only after known terminal state and no owned surviving process/lease conflict. Verification completion is separate from process exit.

## States and transitions

| State | Meaning and transition evidence |
| --- | --- |
| running | Confirmed active work; valid identity/heartbeat |
| waiting | Expected external event; specify event and next check, not an unexplained sleep |
| awaiting approval | A governing rule requires approval; specify action and exact authority gap |
| blocked | Dependency, authority, ambiguous outcome or capability prevents safe continuation |
| failed | Explicit execution/verification failure with diagnostics |
| timed out | Deadline exceeded; separately report whether process survives |
| stalled | Liveness/progress contract violated; diagnosis with observations, not just quiet output |
| completed | All applicable acceptance gates passed; no unresolved owned job affecting acceptance |

Task states may return from waiting/blocked/approval to running after the cause is resolved. Failed/timed-out/stalled attempts remain immutable history; a permitted retry is a new attempt linked to the old one. Completed task reopening needs a scope/input change event. Process `exited` is an observation, not a substitute ninth task state.

## Monitoring and recovery policy

Local observer sampling defaults to 2 seconds; host/provider status polls use 2, 4, 8, 16, then 30-second intervals, capped by deadline and provider rate limits. Prefer host event notifications or blocking session observation up to 30 seconds when supported. No polling after terminal confirmation. Every wait has a wake condition, maximum duration and next action. User-visible updates target at most 60 seconds between meaningful status/heartbeat reports while active; report unchanged waits compactly without repetitive noise.

Job type must declare expected duration or unknown and an explicit deadline before potentially unbounded execution. Suggested defaults: inspection 30 seconds, local test 120 seconds, build 10 minutes; provider generation uses documented/user-chosen limits, not an arbitrary build limit. Long deadlines never require blocking the coordinator for minutes.

Silence alone does not mean stalled. A quiet job with confirmed liveness and no promised progress signal remains running until deadline. If a job promises progress every T, two missed intervals plus observed liveness/health evidence flags a stall for diagnosis. Missing liveness confirmation becomes unknown/blocked. Keep separate output and health timestamps.

On timeout: capture bounded diagnostics, request supported cancellation, wait up to 5 seconds for confirmation, then force termination only for proven-owned contained processes if authorized by the job policy. Otherwise report surviving/unknown state and block replacement. Never kill by name, wildcard or PID without creation identity. Do not close the user's preview servers.

For a Windows local adapter requiring descendant cleanup, evaluate Job Objects with suspended creation → assignment → resume and kill-on-close containment. Test nested-job compatibility, denied assignment, child spawning and reused PID before enabling. Stdlib subprocess direct-child timeout alone is insufficient. If containment is unavailable, restrict the adapter to known direct-child jobs or reuse host sessions and expose the limitation. `psutil` is not an atomic containment replacement.

Retry at most once by default, only for a classified transient failure, proven-terminated previous attempt and safe/idempotent action. No auto-retry for deployments, purchases, writes with unknown outcome or failing acceptance. Deadline includes attempts/backoff. Capture failure before retry.

## Logs and evidence-based progress

Drain stdout/stderr concurrently to avoid pipe deadlock; stream through sanitizer before persistence. Cap each stream at 2 MiB with head/tail and truncation counts; bound individual records to 16 KiB. Do not keep a hidden raw log containing secrets. Streams that cannot be safely filtered are discarded or explicitly protected under a reviewed policy. Model/tool errors are sanitized as well.

Progress = sum of weights of acceptance items with fresh PASS evidence / sum of all in-scope declared weights. Default equal weights; record rationale before execution for unequal weights. New scope increments denominator and records revision. Unknown totals use counts/status only. Starting four items is 0/4 verified, not 100%. Status includes next action, blockers, active jobs and last evidence time.

AC-G fixtures must cover normal/quiet/stalled/timed-out/surviving/nonzero/missing-output jobs, crashed coordinator, lost remote response and duplicate concurrent submit. AC-F covers every state and scope expansion. Basic direct-child timeout was exercised in Stage 2; these integrated tests were not.

Primary guidance: [Python subprocess](https://docs.python.org/3.13/library/subprocess.html), [Windows Job Objects](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects). Platform behavior must be tested locally before promotion.
