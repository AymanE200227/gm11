# Semantic evidence validation

Structural checks bind evidence to a project, task revision, requirement, declared input and artifact fingerprints, and a real terminal job where applicable. Semantic checks then determine whether the observed result meets the declared condition.

| Mode | Claim adjudication |
| --- | --- |
| `text_equals` | Reads the declared UTF-8 file and compares its complete value to the acceptance plan. |
| `json_equals` | Parses the declared UTF-8 file and compares the JSON value to the predeclared expected value. Malformed content, wrong values and over-limit files fail. |
| `checked_job` | Requires a successful contained local job from the same task revision and explicitly designated target and approval reference. |
| Manual | A PASS submission awaits a separate `review-evidence` decision. The reviewer compares the source against the specific criterion. The decision is bound to the claim digest and must differ in identity label from the submitter and owner. |

Valid check kinds are declared in `acceptance.<requirement>.checks.<gate>` before the task revision is established. Manual review accepts `evidence_id`, `reviewer`, `reason`, and `verdict` under the task and project selectors. Review terms are PASS or FAIL. Task revision changes, newer evidence for the same gate, changed instructions, file fingerprints or a newer failed review remove verified eligibility. An artifact reproduction reference must resolve to prior scoped, current proof tied to a different job. Verified facts, skill promotion and integration review use the same current semantic state. Reviewed claims and their review decisions survive export/restore of that scope.

The tests exercise malformed and contradictory content, missing evidence, mismatched and nonzero jobs, unrelated task and same-submitter review attempts, later failed review, stale source, and the existing eight-gate completion and pending review scenarios. Actual judgment remains human or independent reviewer work. The runtime distinguishes identities supplied through the trusted host. It does not authenticate human identity via a provider. Subjective criteria, runtime output beyond the declared checks, and adequacy of a project's chosen tests require review.

[Observed suite](final-suite.log) · [Stage 1 acceptance baseline](../ACCEPTANCE_CRITERIA.md)
