# Performance and endurance

The benchmark used the same archived Stage 5 script and 10,000-record data fixture for both implementations. Four pairs of runs alternated which version ran first. Each subprocess performed a warm-up and five measured repetitions with a known-answer assertion. The comparison ran without the suite or a supervisor soak running.

| Median of per-trial medians | Stage 5 | Stage 5.1 |
| --- | ---: | ---: |
| Known-ID lookup | 0.1555 ms | 0.1460 ms |
| Scoped scan | 92.241 ms | 92.091 ms |
| Bounded brief | 99.282 ms | 95.054 ms |

The earlier known-ID regression did not reproduce under this comparison. Both medians are below one millisecond. No lookup optimization was added. The raw samples are available for independent review and do not establish model-token or monetary savings.

The final-source Windows supervisor completed a 600-second quiet-job fixture in 600.51 seconds with 294 heartbeats. Sampled working set was 20,803,584–31,961,088 bytes. The harness verified exit zero, no surviving job, expected output and heartbeat gaps below six seconds. The earlier authorization-enabled run also passed in 600.35 seconds.

[Paired samples](benchmark.json) · [Initial endurance run](endurance.json) · [Final-source endurance](endurance-final.json) · [Final-source endurance event log](endurance-final.log)
