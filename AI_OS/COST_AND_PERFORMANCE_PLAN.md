# UAAEOS — Cost, efficiency and measurement plan

Version 0.1 · 2026-11-15 · Owner: metrics owner. Numbers below are proposed operating budgets/acceptance thresholds, not measured speed or savings. Actual provider costs, token limits and comparative model quality are unknown.

## Alternative comparison

| Choice | Selected initial approach | Why / trigger to reconsider |
| --- | --- | --- |
| Python stdlib vs Node/service framework | Python 3.13 already installed; SQLite, unittest, subprocess built in | Avoid added package/runtime service. Node is valid for project adapters; current Node SQLite is experimental. Reconsider if a deployment environment lacks Python |
| SQLite vs JSONL/files vs service database | Local SQLite with transactions and typed records | JSONL is good for append logs but needs custom correction/index/recovery; remote DB adds cost/auth/availability. Reconsider only for approved multi-user scope |
| Lexical/scoped lookup vs vector store | Deterministic scope/IDs/tags/paths, bounded text ranking | Lower dependencies and easy relevance oracle. Add embeddings only if measured critical-retrieval misses remain after simpler fixes |
| Host sessions vs custom orchestration framework | Reuse tool sessions, small optional local supervisor | Framework doesn't establish permissions, ownership or acceptance. Add adapter only for a demonstrated host gap |
| Same host vs many specialist calls | Serial current model; deterministic scripts first | Eight roles do not justify eight paid calls. Delegate disjoint work only when authorized and total accepted-work measurements justify it |
| On-use maintenance vs scheduler | On-use/version-triggered review | No always-on CPU/service/auth burden. User-requested recurring work belongs to real host automation features |
| CLI/text vs dashboard | Structured status + concise handoff | P02 optional; no UI maintenance before demonstrated need |

## Initial budgets

| Resource | Proposed default | Enforcement / limitation |
| --- | --- | --- |
| Context assembled by utility | 48 KiB total; 12 brief / 24 evidence / 12 current results; warn at 80% | Critical content cannot be silently truncated; bytes are not model tokens |
| Parallel work | One writer; zero children by default; maximum two authorized disjoint children | Shared schema/docs sequential; explicit override authority required |
| Model escalation | At most one justified escalation per scoped task | No automatic premium tier/max reasoning; missing access stays blocked/fallback |
| New paid probes | None in Stage 2; implementation only within explicit task/provider budget | Unknown price is unknown, not free; existing valid authorization reused |
| Discovery | Start with brief + applicable instructions and relevant manifests; target <=8 targeted reads before a first plan | Soft budget; documented completeness need overrides it, not omitted requirements |
| Polling | 2/4/8/16/30-second remote backoff, local 2-second observations | Provider limits and deadlines override; avoid duplicate polling after terminal state |
| Coordinator wait | <=30 seconds per blocking observation | Keep user progress interval <=60 seconds during active work |
| Retry | One eligible transient retry by default; zero ambiguous-write retries | Total deadline includes retry/backoff; previous owned attempt must be reconciled |
| Log volume | 2 MiB per stdout/stderr; 16 KiB record cap | Preserve head/tail/truncation counts; redact before persistence |
| Data retention | Seven daily owned backups; logs 30 days unless pinned | User-adjustable; deletion ledger applies to restore and owned backups |

An execution with unknown expected duration still declares its deadline before an unbounded wait. See [execution design](EXECUTION_AND_WATCHDOG_DESIGN.md) for job-class defaults. Budgets are versioned task policy, never silent global configuration edits.

## Metric schema and accounting

`Metric`: ID, task/workload/run ID, name, value or null, unit, source, collection method, measured/estimated/unknown classification, timestamp, model/effort requested and confirmed, environment, sample count, limitations. Record time to **accepted** result, execution and review/rework time, command/tool/model calls, retries, repeated research, bytes retrieved, cache hits, failures and escaped defects. Count only the scope observed: tool calls outside the adapter are not magically measured.

Use monotonic elapsed time; UTC for correlation. Tokens from provider usage are measured only if exposed; estimates need the exact tokenizer/assumption. Charges require price/version/currency and usage evidence; do not guess from model names. No hidden use of host internal databases to extract billing. Store unknowns as null, not zero. Parallel durations cannot simply be summed to claim wall time.

## Benchmark protocol (P01)

Define fixed versioned workloads: W1 bounded source discovery and handoff; W2 Node browser-project test failure/recovery; W3 Python data-output validation/recovery; W4 repeated known-project context retrieval; W5 timeout/duplicate/secret-canary adversarial checks. Record accepted oracle, fixture hashes, hardware/OS/runtime, cold/warm state and policy version. A benchmark fixture is not an application feature release.

Before claiming savings, run baseline and candidate on equivalent inputs with all quality gates; record at least five measured repetitions for deterministic timing after one warm-up. Retain every failed run and rework time. Report median, range and sample size; do not claim a meaningful p95 from five samples. Live model comparison needs actual authorized calls/settings and an adequate separately declared sample; no ranking from mocked providers.

Proposed engineering targets on the recorded development machine: simple status/record lookup median <=250 ms at 10,000 small records; bounded brief median <=1 second at that corpus; idle utility has no process; one active supervisor should show bounded memory across a 10-minute fixture. These are targets to measure, not acceptance waivers for slower hardware. Investigate >20% median time regression on equivalent repeated runs, or >10% measured extra billed cost, before promotion. Reproducible correctness/security failure always rejects promotion regardless of speed. If cost is unknown, no cost-saving claim is allowed.

Avoid optimization work until measurements identify a real bottleneck. Prefer a smaller context, cached fresh discovery, script or fewer retries over another framework. Retain the previous accepted policy/version and reversible migration. Stage 2 provides the protocol only; no benchmark results or savings have been produced.
