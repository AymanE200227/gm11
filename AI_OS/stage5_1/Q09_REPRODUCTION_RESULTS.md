# Q09 reproduction

The preserved Stage 4 Q09 setup first promoted a synthetic package with invented validation and rollback strings, then tried to edit its source. Stage 5 rejected the fabricated proof during promotion. Stage 5.1 also refuses to install an unclassified skill. Consequently the unmodified historical fixture still stops before it can mutate an operational package. Its observed setup error is retained.

The separate current fixture launches two legitimate contained Python tests after operator approval. Each test is scoped to its own task, input hashes and package. A separate reviewer records the runtime verdict for each, and the candidate uses those actual evidence IDs. The fixture confirms:

- A fabricated validation reference and missing rollback reference each block promotion.
- A genuine validation proof from the wrong package cannot substitute for the rollback proof.
- Both legitimate proofs allow the package through tested to operational.
- Changing the current entry, supporting script, or rollback package degrades the skill on retrieval.

Reproduce the corrected fixture from AI_OS/runtime:

```powershell
$env:PYTHONPATH = '../tests'
python -B -m unittest test_stage5.SkillRegressionTests -v
```

[Corrected fixture result](q09-corrected.log) · [Current historical rerun](historical-rerun.json) · [Original independent evidence](../audit/independent-results.json)
