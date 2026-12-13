# Authorization compatibility

The legacy reference used to pass merely because it was present. The JSON request could also carry its own grant. The new path resolves an operator-issued record outside the request payload. The approval binds the registered project, task revision, exact request, working directory, declared input fingerprints and, for local execution, the resolved executable fingerprint and argument vector. The persisted record stores the scope digest. Expiration, revocation, unknown references and mismatches fail closed.

| Entry point | Enforced behavior |
| --- | --- |
| Native API and CLI `job run` | Checks stored approval in reservation and immediately before releasing the contained worker. The launch check and pipe release hold the store's transaction against concurrent revocation. |
| Host API and CLI `job reserve` | Checks stored approval in the reservation. `authority check` is provided for the authenticated host adapter to repeat at its dispatch boundary. UAAEOS's host reservation records intent and has no provider dispatch implementation. |
| Direct launch shim | Stage 5 containment membership guard still applies. No CLI protocol bypass was introduced. |
| Observation/reconciliation | Observes existing identity or records a scoped receipt. It cannot launch a native process or submit a remote request. |
| Routing and agent preparation | Plans, leases and records only. External tool execution remains governed by the host. |

Untyped legacy references cannot authorize execution. A legitimately reviewed caller can keep the reference field and operation shape, issue a scoped approval, then submit the unchanged request. Use a new reference for a revised command, input, task revision or rerun generation. Issued references cannot be reissued over a revoked row. Restored databases revoke copied execution approvals before publication.

Operator commands use the same project/task/state selectors as the job commands. `authority issue --input -` accepts an object with `spec`, `ttl_seconds` and `reason`. `authority check --input -` accepts the exact job spec. `authority revoke --ref <ref>` uses the project and state selectors. Separate issuance must run under trusted operator control. SQLite and the CLI share the host account. They cannot enforce identity separation against arbitrary code with the same account's write access. Revocation prevents future launch and does not terminate already-running work.

Tests covered native marker blocking, CLI host dispatch checks, invalid and missing references, expired and revoked approvals, changed scope, changed inputs and a real worker assigned before revocation. The launcher did not send the command to the worker in that last case.

[Final authorization tests](final-suite.log) · [Portable restore revocation result](migration-final.json)
