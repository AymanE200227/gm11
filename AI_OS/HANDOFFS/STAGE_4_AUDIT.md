# UAAEOS Stage 4 audit handoff

Stage 3 implementation and author testing are documented as of 2026-11-16. Start an independent audit only when authorized for Stage 4. The bounded child smoke test covered the resume skill and is not a full audit.

## Exact first action

Read the [implementation status](../IMPLEMENTATION_STATUS.md), [requirement ledger](../TASK_LEDGER.md), [test results](../TEST_RESULTS.md) and [known issues](../KNOWN_ISSUES.md). From `AI_OS/runtime`, run `python -B -m unittest discover -s ../tests -v` in a fresh process. Reconcile failures against the original [acceptance criteria](../ACCEPTANCE_CRITERIA.md). Tests create disposable state. The registered local state is available for scoped readback.

Prioritize independent negative cases for backup recovery with a corrupt live file, interrupted local execution, conflicting job reservations, stale evidence, symlinks and junctions, typed security boundaries and malformed skill returns. Verify that the observed exit and evidence verdict change for every intentionally failing case. Keep proof from a starting state distinct from proof after any remediation.

## Ownership and verification

The implemented source is under `AI_OS/runtime/uaaeos`. Tests and measurements are in `AI_OS/tests`. The first-party skill lives at [uaaeos-resume](../skills/uaaeos-resume/SKILL.md). [DECISIONS.md](../DECISIONS.md) records implementation choices and deviations. The [Stage 2 handoff](STAGE_3_IMPLEMENTATION.md) is historical design context.

The audit should independently classify every Mandatory ID, test accepted fallbacks where available, record remaining conditions and verify operating instructions and recovery. Use the named host tools for actual provider observations. Model settings are confirmed only by a source-bearing host response.
