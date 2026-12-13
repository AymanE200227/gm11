# Stage 3 known limits and open acceptance

| ID | Status | Boundary and next verification |
| --- | --- | --- |
| KI-01 | Partial | A recovery candidate uses a readable current store to preserve its deletion ledger. Fully corrupt live storage needs an independently preserved trusted ledger or an owner-reviewed recovery procedure. Test interrupted promotion, corrupt snapshot and retention across multiple backups during audit. Logical deletion is limited to this store and scoped owned backups. |
| KI-02 | Partial | A killed local supervisor leaves a durable reservation. Windows closes its Job Object and the CLI refuses a duplicate. Automatic adjudication of the old command's side effects and release of ambiguous local reservations are unsupported. Host reservations can be reconciled from a source-bearing receipt. |
| KI-03 | Partial | Model and reasoning overrides are proposals. The parent model has no exposed switch. Child override confirmation was exercised with fixture receipts. Live entitlement, provider pricing and billable usage remain unknown and require the corresponding host evidence. |
| KI-04 | Partial | Skill lifecycle records pin source and retain revisions. The first-party skill works from the project library. A third-party executable skill install or automatic rollback needs genuine isolation and review of the selected package. Fixture testing establishes policy, not arbitrary package safety. |
| KI-05 | Partial | Shell jobs are reviewed native Windows executables inside Job Objects. Operations using any other environment or provider use host-mediated observations. The process adapter provides ownership and containment for termination. Network and file isolation rely on the host. |
| KI-06 | Partial | Specialist write leases are cooperative. Manual evidence and authorization references are supplied by the accountable host caller. Junction, hostile concurrent host write and revocation integration require additional independent cases. |
| KI-07 | Partial | Backups are explicit and capped at seven owned snapshots. Automatic daily backup cadence and 30-day log expiry are not implemented. Use the manual backup command. The audit should check retention policy fit before recommending wider use. |
| KI-08 | Blocked dependency | The installed skill-creator validator requires PyYAML, which is unavailable. The project-local discovery and realistic smoke test passed. |
| KI-09 | Partial | The measured reuse comparison covers known-ID lookup and brief assembly. The broader model and tool baseline comparison awaits consistent telemetry. |
| KI-10 | Partial | Resume flags changed instructions, stale referenced decisions and active reservations. A missing store still needs the exact approved snapshot or manual reconstruction from governing sources. Synthetic stubs cover unknown adapters. |
| KI-11 | Deferred | Graphical status remains optional and team synchronization remains deferred under P02 and P03. |

The utility is intended for the same Windows user and trusted project inputs. See [security design](SECURITY_DESIGN.md) for the trust boundary.
