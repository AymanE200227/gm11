# Stage 5 root causes

| Findings | What allowed the failure | Correction |
| --- | --- | --- |
| F01 | The pure authorization function was absent from the launch and reservation paths. Worker stdin was sufficient to reach subprocess execution | Evaluate structured grants before reservation and again at launch. Bind the internal worker to the exact named Job Object. Keep the existing host-attested integration visible |
| F02 | Exact field regexes missed common compound names, and logs treated split PEM data as independent lines | Normalize sensitive field aliases recursively, handle bearer/header/quoted strings and PEM, sanitize report/exports, and support discarding sensitive command output |
| F03 | Verified fact lookup checked local fingerprints independently of governing instruction state. Resume displayed the persisted task status | Share freshness logic with progress, invalidate superseded observations, render effective status in resume |
| F04 | Completion checked active jobs and blockers but omitted open delegation events, especially read-only assignments with no lease | Include scoped outstanding assignments. Closing a successful reviewed assignment requires scoped current proof and coordinator acceptance |
| F05 | Promotion checked whether proof references were nonempty and only checked the entry digest at promotion | Resolve both runtime proofs, bind package contents to observed successful jobs, verify an independently preserved rollback package, degrade stale records on retrieval |
| F06 | Manifest contained record revisions without the evidence, tasks or jobs they reference | Export the linked proof history and its owning task/job rows in a versioned, checksummed payload. Import transactionally and reject broken relations |
| F07 | Recovery could read the deletion ledger only after opening the damaged database | Preserve snapshot fingerprints and deletion tombstones in a separate atomically written recovery catalog. Validate a staged copy before publishing the candidate directory |
| F08 | A dead supervisor could leave an active row with no way to prove it was safe to release | Record supervisor and worker creation identity and Job Object name. Check Windows state before adjudicating the cancellation |
| F09/F10 | Dedupe returned earlier job payloads without task ownership or output freshness checks | Return a scoped dependency for another task's prior operation, and block reuse when current output differs |
| F11/F12 | Two missing benchmark fields compared equal, and malformed record containers passed loose checking | Require nonempty benchmark identity and validate record maps and proof IDs before writes |

The failed integration run identified an implementation error introduced during remediation. The ctypes constructor reused the variable holding the requested Job Object name while configuring Windows API functions. That accidentally named every job after an API function. The corrected constructor uses a distinct variable. Both the failed and passing suite logs are retained.
