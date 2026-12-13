# Stage 5 performance comparison

The paired benchmark runs the unchanged Stage 4 fixture against the archived and current source, in two fresh temporary workspaces on the same Windows environment. Each measures five runs after warm-up using the same 10,000-record corpus and known-answer assertion. The workloads ran sequentially.

| Fixture | Archived median | Remediated median | Change |
| --- | ---: | ---: | ---: |
| Scoped lexical scan | 91.118 ms | 91.197 ms | +0.079 ms |
| Known-ID lookup | 0.135 ms | 0.180 ms | +0.045 ms |
| Bounded brief | 91.737 ms | 90.414 ms | −1.323 ms |

Both brief medians are below the original one-second target. Known-ID lookup increased in this sample and remained below one millisecond. A simultaneous preliminary run produced higher values and is retained as `benchmark-after.json`. The paired results above are the comparison used for the report.

The remediated Windows supervisor completed a 30-second quiet fixture in 30.26 seconds, with 15 heartbeats and sampled working set between 31,203,328 and 31,256,576 bytes. The Stage 4 600-second result remains a historical separate workload. No new ten-minute certification, monetary savings, model quality change or token savings are inferred.

Reproduce the paired measurement with `python -B AI_OS/remediation/measure.py` from Game11. The report gives local fixture latency under the measured conditions.

[Paired baseline data](benchmark-paired-before.json) · [Paired remediated data](benchmark-paired-after.json) · [30-second supervisor evidence](supervisor-30s.json)
