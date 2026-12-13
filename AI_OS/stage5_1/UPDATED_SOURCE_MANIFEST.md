# Stage 5.1 source manifest

The intake contains 99 file digests. 87 existing files still match exactly, including all Stage 1 documents, the Stage 4 audit and Stage 5 deliverables. Only the source files listed below changed or were added. The existing test cases and assertions remain in the suite, with fixtures updated for the current approval and review contracts. The archived copies preserve their exact earlier bytes.

| File | Reason | Stage 5 SHA-256 | Stage 5.1 SHA-256 |
| --- | --- | --- | --- |
| [__main__.py](../runtime/uaaeos/__main__.py) | Expose trusted operator issue, revoke, dispatch check and separate evidence review. | a428ec11bd9f7b70c5d9c6c61cff070985dc0cb800e44667b1f4ddce557d5b75 | 90002612e457ed9b054e7bb23a6440261a67d2cfb4915af0245f8b6888c7ac27 |
| [authority.py](../runtime/uaaeos/authority.py) | Persist revocable scoped approvals with immutable reference identity. | Added | 03c3cdc0e474b15ea26492ef370bea96095c3c92b840f362fe783eb4da370024 |
| [context.py](../runtime/uaaeos/context.py) | Validate predeclared semantic check contracts. | 5fb35d31707b9e6228528aa2aa9361b88677a52d714d99437040a256c316c105 | 2d5fb2b7318694bd4ead358035da8774930a655019a2788c897d77bc99ccefb8 |
| [coordination.py](../runtime/uaaeos/coordination.py) | Constrain external package lifecycle and check current proofs and integration coverage. | edbb8aec04670b1d49ac3181d1f79b4d8c165d7f81262ed077edce470c518c82 | 0c7dddea165a36351c5da496b9a734836da726abf251a90adaab94ff461b6133 |
| [execution.py](../runtime/uaaeos/execution.py) | Bind reservation and worker release to operator approval, exact executable, inputs and request. | db73e8ee791a85fe1f4874ace8883d9961a8d1e552a4f40ecd2b0ea88534520d | a5550883ee8e0aca0299c14d88068d0cff9200c22f3423488818b80f022fa20a |
| [memory.py](../runtime/uaaeos/memory.py) | Apply semantic status, transfer reviewed claims with evidence and revoke restored approvals. | ddbc589592ff3ac0222276144093ea203709866c3bf96070c5a1db9250cc23a5 | c50b6e5b604a024845624dcbe0f8fde75d958bc3324d6ad998aaa3d317629c80 |
| [verification.py](../runtime/uaaeos/verification.py) | Recompute declared checks and enforce scoped independent review decisions. | 026bdcccbd4b002851b26455283b2c001fab9114f4858b264666f99626e161eb | da0de39a06c9f14243d02cfe544d3cff3033c76417ddc6d340d27beb5c954858 |
| [benchmark.py](../tests/benchmark.py) | Obtain a legitimate approval for the disposable supervisor workload. | bca1745346afc9b79370db37322ce2df2ead30e729c9303938f04f0c77b52d82 | ea66cb323fd4abbce00cb622d710f9dfa33aab98f29084c8386d6dd3187929f9 |
| [test_end_to_end.py](../tests/test_end_to_end.py) | Use the actual issue and review CLI paths in the original two-project flow. | 9c245d8e64c49c32fb95df5b93053ea2b8eba137d14ef35b705eec6fd9d2f7f5 | 4aa7643b3a5206168cda3742e74d3d9711e8d36ca0b498431b7d757702d43aeb |
| [test_execution.py](../tests/test_execution.py) | Preserve existing execution assertions using explicit disposable approvals. | a22ade7c563574b2458ffe3efb2cc314e31eaf0e1378cab977b610279734017b | ff8152047afcdf3146dafff37a279803edefbac5dbf76e0c400562d1b39aa7d7 |
| [test_skills.py](../tests/test_skills.py) | Declare the original fixture first-party before its existing reviewed transitions. | c70a5154121c6f15da167e2b159b5ff0229a1159af10c9502875ed36098e3901 | 6815d76323f272fff91bead9d32fdfe8531c0bc62865233a76d8204e4f69328f |
| [test_stage5.py](../tests/test_stage5.py) | Supply separate approved package and rollback runs, reviewed evidence and negative proof tests. | dda3690d15ed4658f8ad88c6b7107e3dd793dfc75203fc0a67b946551a6c591e | 775b90c905f844dd84556b9ee4086e9515f9b62d9bf8e8db5c0fb26043a558a7 |
| [test_stage5_1.py](../tests/test_stage5_1.py) | Test expiry, revocation, scope, CLI, unchecked evidence, hostile ingest and dedup. | Added | 57eaaecf332315151b4602fad5c03da6e7add1da34debc39be4bb290ffb108dc |
| [test_verification_metrics.py](../tests/test_verification_metrics.py) | Review the manual document gates before asserting weighted progress. | e163fd5f3cdb2704b5378636998ff3017b51604f2c8219dc17f435aed49790c1 | e4a8d0d302b15dc2a582c2a6bf230271e96db9577cba3728a052e8f7bff2ab45 |

[Intake digests](intake.json) · [Recoverable Stage 5 source archive](stage5-source.zip)
