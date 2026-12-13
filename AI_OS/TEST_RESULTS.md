# Stage 3 test results

Run on 2026-11-16 using Windows 11 build 26300, Python 3.13.1, SQLite 3.45.3 and Node 22.13.1. The [requirement ledger](TASK_LEDGER.md) distinguishes tested behavior from open acceptance.

| Milestone | Executed evidence | Result |
| --- | --- | --- |
| M1 | Fresh-process `inspect`, non-Git fixture manifests, wrong-account and expired-grant cases, path traversal and secret canary | PASS for these cases |
| M2 | Reopen the store, query by project, agent and session, correct a decision, invalidate a dependency chain, kill a writer mid-transaction, validate backup recovery and deletion ledger | PASS for these cases |
| M3 | Fresh-process brief, rejected small budget, changed instruction, deterministic reuse key, exact-model fixture, quota fallback, unsupported effort and discrepant receipt | PASS for these cases |
| M4 | Host receipt fixtures, ambiguous reservation across reopen, real nonzero command, sanitized stdout, real Windows descendant timeout with unrelated sentinel, eight evidence gates, stale output and weighted progress | PASS for these cases |
| M5 | Eight role definitions, conflicting and expired writer leases, failed child handling, staged skill promotion rejection and delegated smoke test of the first-party resume skill | PASS for these cases |
| M6 | Real Node and Python fixture outputs through the CLI, scoped decision retrieval on resume, evidence invalidation after source change and rejection of a faster failing benchmark candidate | PASS for these cases |

The complete suite ran **17 tests in 17.209 seconds**, with exit 0. Reproduce from `AI_OS/runtime` with `python -B -m unittest discover -s ../tests -v`. Game11 was also inspected through the CLI and registered in a fresh local UAAEOS store.

Final readback confirmed the operational task state is awaiting Stage 4 approval, with zero changed instructions, six model observations and the tested project-local skill. The document and source check found all 47 Stage 1 IDs, 58 valid local links, 24 parseable Python files and matching recorded runtime hashes. SHA-256 comparisons matched all seven pre-edit Stage 1 documents. The first comparison script contained a mistyped expected digest. Using the captured baseline values passed.

## Failure and correction history

- The first M4 run rejected a synthetic bearer example embedded in a command argument. The fixture source now emits that value after launch. The rerun tested actual log redaction and passed.
- The skill-creator helper `quick_validate.py` exited 1 because PyYAML is absent. The project's Python standard-library skill discovery checked the entry point and produced SHA-256 `96ffbbc559f80eaad6b59cb57f9a36451d8d1632cf623fe23818fac2a06d9401`. The realistic skill workflow was exercised separately. The helper remains unexecuted past import.

## Delegation

The coordinator invoked one actual Codex child with inherited settings, ID `01a1e1ef-41e3-7993-bc5b-281cc1cc5e2b`. The child completed its bounded Tester assignment. The tester used disposable SQLite state to run the resume skill in a fresh Python process. It recovered the original decision and active reservation, returned the same job ID on a repeated reservation, found one job row, and denied a different project ID with exit 3. Its inner host-job reservation was simulated. The child reported zero workspace changes. Actual child model and effort settings and billable usage were unconfirmed. This was a workflow smoke test. See [audit handoff](HANDOFFS/STAGE_4_AUDIT.md) for the independent review scope.

## Measurements

One warm-up and five measured repetitions per operation, 10,000 fixture records, same known-answer result for the two lookup paths. The known-ID comparison applies only when the stable identifier is already available.

| Operation | Median ms | Range ms |
| --- | ---: | ---: |
| Scoped text lookup | 113.375 | 108.286–126.42 |
| Scoped known-ID lookup | 0.288 | 0.185–0.306 |
| Bounded brief | 114.853 | 99.64–127.764 |

The quiet Windows supervisor fixture completed in **600.24 seconds**. It emitted **295 heartbeats**, with supervisor working set between **20,344,832 and 31,625,216 bytes**. The measured process was the supervisor itself. The soak and later integration run share the same `execution.py`, `execution_worker.py` and `platform_windows.py` hashes. Provider prices, charges and model tokens remain unknown.

From the runtime directory, set `$env:PYTHONPATH = (Get-Location).Path`, then run `python -B ../tests/benchmark.py` or `python -B ../tests/benchmark.py --soak 600`. The benchmark prints the environment, source hashes, timings and sample counts.

<details>
<summary>Runtime hashes from the measured lookup run</summary>

```text
707cb402f1738fac3f4bcd99acd3f585350f230bc84d84fe340f6f2fae6dcb9d  __init__.py
f3109b24697b61558cb0ae74616a5d44d5762fe7052e8cfc8d391e5e4202a19f  __main__.py
1456607db00b7de068fb5471aed95e22d12325e6a89d475897eddc829059f80e  capabilities.py
56b6029b8592c793375549fd7bc56ea02fae670d55639d52e4d4993160a0d69a  context.py
1825eca0241104e86b8cbf070c3bf1cc31864164790012b35f782c82c02e4d1b  coordination.py
0ac268b908fa1af0297f4249ec5ac3bd71e2eb843cec98024f41d4829fc693ab  core.py
d681bf25326fd47cddebaaab0256564dd6894efeb8aa36049d3374af21732740  execution.py
9ec74ae54001c859b5af7873b1db80df67401cd1f3e21d004d301b7049763647  execution_worker.py
101a54121525e7cb4fe7ae3e42bdc6a057ea0deb90eb476f2b317989f7201f92  memory.py
17353932bbac2de44aff2726cd52c68a854925fc84fccc5fc1d90929f2adaf66  metrics.py
a9ac579c85cc617b811eeda373c2b99c092a74b36dbbce1696b7af93b6a41192  platform_windows.py
18917081d6460b1b3b3c0b3794d08ee52131d16815504fc01739d0bd38fae126  policy.py
9197e0aa025b2ea670630823855d16094bbbdb893f036ef5c86dda7de640d15d  verification.py
```

</details>
