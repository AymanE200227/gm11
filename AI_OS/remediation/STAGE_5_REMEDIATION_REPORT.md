# Stage 5 remediation record

The Game11 root has no Git repository. Python 3.13.1 and its bundled SQLite support the existing CLI. The operational database is under LocalAppData in UAAEOS. The backup directory had zero SQLite snapshots at intake. Work uses disposable state. The source baseline archive contains all 67 pre-existing files with verified SHA-256 hashes. The Stage 4 record reported 17 existing tests passed and 6 of 20 independent probes passed. See [baseline inventory](baseline.json).

| Batch | Requirements and findings | Work | Status |
| --- | --- | --- | --- |
| 1 | S01/S02, F01/F02 | Native and host reservation authorization, shared credential handling | VERIFIED for scoped-grant and redaction probes. Legacy host attestation remains |
| 2 | A02/A03/B02/D02/H01/H03/R02, F03/F04 | Evidence invalidation and outstanding review | VERIFIED in Q03–Q05 and completion regression |
| 3 | E02/J01/J02, F05 | Verified skill package promotion and degradation | VERIFIED in Q08 and replacement runtime regression for Q09 |
| 4 | A04/R03, F06/F07 | Export closure and candidate recovery | VERIFIED in Q01/Q02 and integrity regression |
| 5 | G02/G03/H03/R03, F08–F10 | Orphan reconciliation and deduplication | VERIFIED in Q06/Q07/Q14 and live-job regression |
| Additional | I01/R03, F11/F12 | Metric provenance and malformed payloads | VERIFIED in Q11/Q15 |

## Verification and handoff

- Existing 17 tests and seven new regression tests passed in the same discovery run, 24 total. See [final suite](final-suite.log).
- The unchanged Stage 4 program ran all 20 probes in a disposable copy. Nineteen passed and Q09 reported a setup error. Its fixture tries to promote a skill with nonexistent evidence, which now fails before the source mutation. The new regression promotes with two successful runtime proofs, then verifies degradation for changes to the entry, script and rollback copy. The original probe and its error remain in the record. See [independent results](independent-results.json).
- The full suite initially exposed a collision in the named Job Object. The ctypes binding loop overwrote the requested job name. A direct Windows query identified the wrong registered object name, and the final runs exercised the corrected constructor. The unsuccessful runs are preserved. See [earlier suite](full-suite.log) and [earlier independent results](independent-before-worker-fix.json).
- A paired 10,000-record benchmark ran the archived and current source through the same fixture. Scan and brief medians were comparable, while known-ID lookup increased by 0.045 ms in this run. See [performance comparison](PERFORMANCE_COMPARISON.md).

Stage 5 verification covers the implemented corrections. Full re-audit readiness remains open because several original mandatory requirements still need implementation or evidence, including the legacy authorization boundary, maintenance and staged rollback operations, and broader semantic verification. The [compliance matrix](REMEDIATION_COMPLIANCE_MATRIX.md) and [remaining risks](REMAINING_RISKS.md) are the Stage 6 handoff.

Reproduce from Game11 with Python 3.13 on Windows:

```powershell
Push-Location AI_OS/runtime
python -B -m unittest discover -s ../tests -v
$env:PYTHONPATH = (Get-Location).Path
python -B ../tests/benchmark.py --soak 30
Pop-Location
python -B AI_OS/remediation/run_checks.py
python -B AI_OS/remediation/measure.py
```

The unchanged audit runner exits 1 for its retained Q09 fixture error. Its added regression runs in unittest discovery. The wrapper stores new results in the Stage 5 directory.
