# Stage 6 independent audit plan

Scope: read implementation, run disposable tests, write only new Stage 6 audit artifacts. No implementation edits, historical evidence edits, migration, model dispatch or deployment.

1. Verify original 47 requirements, architecture and historical fingerprints.
2. Rerun all existing tests; reproduce the original 20 audit probes separately.
3. Build separate compatibility cases for each of nine historical setup errors.
4. Exercise authorization, revocation, evidence contradictions, skill provenance, recovery and scope adversarially.
5. Rehearse portability in disposable trees without migrating live state.
6. Inspect A-J engineering capabilities and measure actual performance; preserve unknown tokens/costs.
7. Write all ten required reports with 47 statuses, severity-ranked findings and remediation criteria.
8. Verify original source/evidence hashes unchanged and report one final decision.

Dependencies: requirement/source inspection precedes new probes; tests and measurements precede classifications; completed evidence precedes final decision. Risks: same-user runtime is not an OS sandbox; old test setup may bypass now-required approval; historical report labels are not verification. Evidence: stage6/*.json and *.log; commands and timestamps retained.
