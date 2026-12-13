# Stage 5 source change manifest

The archived baseline contains 67 checked files. All 57 pre-existing files outside the ten named runtime changes still match their intake SHA-256 digests. That includes the Stage 4 audit artifacts, prior specifications and all original tests. The Game11 root reported no Git repository.

| Runtime file | Reason | Archived SHA-256 | Final SHA-256 |
| --- | --- | --- | --- |
| [`__main__.py`](../runtime/uaaeos/__main__.py) | Redact CLI responses and route corrupt database recovery through the independent catalog | `f3109b24697b61558cb0ae74616a5d44d5762fe7052e8cfc8d391e5e4202a19f` | `a428ec11bd9f7b70c5d9c6c61cff070985dc0cb800e44667b1f4ddce557d5b75` |
| [`context.py`](../runtime/uaaeos/context.py) | Use effective verification state and surface outstanding reviews in resume | `56b6029b8592c793375549fd7bc56ea02fae670d55639d52e4d4993160a0d69a` | `5fb35d31707b9e6228528aa2aa9361b88677a52d714d99437040a256c316c105` |
| [`coordination.py`](../runtime/uaaeos/coordination.py) | Validate reviewed delegation returns and pin skill packages and runtime evidence | `1825eca0241104e86b8cbf070c3bf1cc31864164790012b35f782c82c02e4d1b` | `edbb8aec04670b1d49ac3181d1f79b4d8c165d7f81262ed077edce470c518c82` |
| [`execution.py`](../runtime/uaaeos/execution.py) | Enforce access, sanitize streams, handle reuse conflicts and reconcile local interruptions | `d681bf25326fd47cddebaaab0256564dd6894efeb8aa36049d3374af21732740` | `db73e8ee791a85fe1f4874ace8883d9961a8d1e552a4f40ecd2b0ea88534520d` |
| [`execution_worker.py`](../runtime/uaaeos/execution_worker.py) | Require membership in the reserved Job Object before executing the pipe payload | `9ec74ae54001c859b5af7873b1db80df67401cd1f3e21d004d301b7049763647` | `c0b83501e583a822b8e3a93cd0c3344ac5aa124483f1ce6c11c4bdbcf3f89be2` |
| [`memory.py`](../runtime/uaaeos/memory.py) | Unify evidence freshness, preserve export relations, and validate independent recovery | `101a54121525e7cb4fe7ae3e42bdc6a057ea0deb90eb476f2b317989f7201f92` | `ddbc589592ff3ac0222276144093ea203709866c3bf96070c5a1db9250cc23a5` |
| [`metrics.py`](../runtime/uaaeos/metrics.py) | Block comparisons without complete workload provenance | `17353932bbac2de44aff2726cd52c68a854925fc84fccc5fc1d90929f2adaf66` | `0f71e12c938fb47c2d06674e931a1afb073e8fff694cbf6c5eca53b99a9ce9d4` |
| [`platform_windows.py`](../runtime/uaaeos/platform_windows.py) | Track named Job Objects and check process creation identity and active membership | `a9ac579c85cc617b811eeda373c2b99c092a74b36dbbce1696b7af93b6a41192` | `824bdaf568a4ff685d324b0d1ef00cd3f828d1c27fed9900d3cd3ec1591c118a` |
| [`policy.py`](../runtime/uaaeos/policy.py) | Validate structured grants and broaden recognized redaction patterns | `18917081d6460b1b3b3c0b3794d08ee52131d16815504fc01739d0bd38fae126` | `823b26f31c159e502d127fe7f5e76608e4e06f93aa2a161045909f125d725129` |
| [`verification.py`](../runtime/uaaeos/verification.py) | Share evidence freshness and block completion while scoped reviews remain open | `9197e0aa025b2ea670630823855d16094bbbdb893f036ef5c86dda7de640d15d` | `026bdcccbd4b002851b26455283b2c001fab9114f4858b264666f99626e161eb` |

The only added test source is [test_stage5.py](../tests/test_stage5.py). The remaining additions are evidence, recovery archive, comparison and rerun helpers, and documentation in AI_OS/remediation.

The source-only archive can be extracted to a separate staging directory and verified against baseline.json. Its contents should be reviewed before any restore over a working copy.

[SHA-256 intake inventory](baseline.json) · [Archived source](source-baseline.zip) · [Verified result index](REMEDIATION_TEST_RESULTS.json)
