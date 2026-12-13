# Stage 5 security remediation

Actual native subprocess launch goes through `run_local`, the Windows supervisor, then the contained Python shim. The same policy evaluates structured grants at reservation and before the supervisor releases the launch pipe. It checks operation, project, account, target, egress, revocation, expiry and host allowance. A task with configured allowed reference IDs rejects a different reference. Host reservation uses the same authorization evaluator. The shim checks membership in the exact reserved Job Object before consuming the approved command.

The redaction boundary covers nested maps/lists, structured variants of password/token/key fields, authorization headers, bearer tokens, quoted log fields, multiline PEM and explicit canaries. The CLI sanitizes result payloads and error text, and export sanitizes before computing the manifest digest. Logs support output discard for commands whose output cannot safely be handled by known patterns. Synthetic test values are used in the evidence.

The legacy host API retains its existing trust contract and accepts an explicit trusted-local assertion with an authorization reference when no structured decision is supplied. This preserves existing callers. Such references cannot be independently checked for revocation without a verified issuer contract. A structured denial or incomplete structured authorization never falls back to this legacy form. The same Windows account still owns the files and processes. The Job Object provides process-tree containment. Filesystem and network policy depend on the execution host.

The updated sanitization applies to values processed by this runtime. Operational history was not scrubbed or migrated. Redaction matches supported field names and text patterns and does not detect arbitrary unlabeled credentials.

[Security regression run](final-suite.log) · [Q10 and Q12 evidence](audit-Q10-Q12.json)
