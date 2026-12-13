# Moroccan Rail Runner progress log

## November 8, 2026

- Matched the supplied PBR GLB to the animated GLB by exact geometry and UV bytes. Kept the 52-joint skeleton and ten source clips. The browser derivative normalizes four influences per vertex, and the original PNG maps stay separate. Blender reimported the ten clips and all three images.
- Added the local pre-game animation gallery and authored runner to the existing Medina launcher. Verified each preview, both gaits, keyboard jump, emulated touch slide, crash and a 43.85-second replay. A missing diffuse map preserved play with the courier and the in-menu retry loaded the supplied runner. All 166 regressions and the local game build passed. Cloudflare and the APK were outside this change.

## November 7, 2026

- Added an opt-in staged scenery path in `web/subway-clone-medina.js`, `web/subway-clone-world.js` and `web/subway-clone-source.js`. The [local preview](http://127.0.0.1:3114/staged/index.html) reached Play in 7.094–7.248 seconds across three cold boots. Its 44.289-second replay preserved the baseline score and pickup totals across a scenery handoff and the course seam.
- Compared actual opening and full gameplay captures, then aligned their gateway placement. Failure injection, results and pause handoffs, emulated touch, rotated layout and all 166 regressions passed within their tested scope. The staged code remains opt-in and the generated release assets were preserved.

- Reconciled source fingerprints, published files and the archived APK in the [Phase 0 baseline](RAIL_RECOVERY_BASELINE.md). The root has no branch. The only manifest difference is the local recovery `game.js`. Fresh regressions were 166/166. Both 44-second Edge replays and the isolated launcher failure tests passed within their sampled scope.
- Ran the Blender coach budget check and gateway round trip. The coach exceeds the generic prop triangle and material guidance. The gateway has 38 misplaced arch stones. A read-only test of centered rotation moved their minimum Z from −54.83 to +22.30 units.
- Measured a lossless transport alternative using the same game over a shaped loopback connection. Brotli reduced GLB bytes by 58.3% and readiness time from 38.31 to 18.63 seconds. The candidate remains an isolated experiment. The next gate is a smaller essential startup set and repeated validation.
- Source, bundled game, production Worker and published APK were preserved during this audit and experiment.

## November 6, 2026

- Split the public Moroccan-only runner from the APK reconstruction. Reused the deterministic simulation and replaced the borrowed chaser, board, pickups and sounds with Game11 assets. The Moroccan bundle requested 25 files and contains no legacy city loader. An intentionally failed game script recovered with Retry. A failed cargo model produced a playable fallback.
- Reproduced a carriage filling the view when the trailing camera intersected its roof during a lane change. Added camera clearance in `web/subway-clone-world.js` and applied it in `web/subway-clone-source.js`. The same move left the route visible after the fix. The exact black-grid symptom from the user's image did not recur in the replay.
- Rebuilt and shipped 6.3.0 with the existing signing identity. The two Cloudflare Workers and the APK are live. All 177 manifest paths, the 25 new game objects, APK download hash, range response and authenticated room guard passed checks.
- Completed 44-second runs on the full local assets and on the public build. Both crossed the course seam. The public run used reduced scenery because the 20-second simultaneous model load timed out. The cold-load issue remains open under MR04.
- Cloned the reference-to-3D skill into `reference/blender-game-skills` and exercised the headless round-trip workflow against the production coach. The existing asset imported and rendered. Its silhouette and material treatment remain open for revision.
- The four-request loader with a shared deadline received all 18 GLBs from the CDN in a cold Edge test. Loading took 94.4 seconds. This candidate remains local while the payload budget is addressed.
- Rebuilt the local candidate and reran the full course for 44.04 seconds. The screenshot at 25 coins and 235 points shows the exact reported score state. The performance report records the sampled draw, triangle, CPU and heap evidence. All 166 automated tests passed again.
- Recorded the new reference and acceptance gates. Next work is repeatable full-detail loading and a representative performance baseline, followed by one reviewed character, gateway and coach before broader scene expansion.
