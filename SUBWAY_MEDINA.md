# Moroccan medina for the local Subway Surfers clone

## Public Moroccan Rail Runner

1. P1 — Ship a Moroccan-only arcade entry and distinct asset path. Keep extracted assets outside the production manifest, APK and R2 upload.
2. P2 — Preserve portrait controls, score, train collisions, chaser feedback and all four powers using Game11 assets. Recover from a failed model transfer and allow a fresh retry if the game script fails.
3. P3 — Verify browser play, release resources, Android package and both Cloudflare targets before advertising the new version.

### Rendering follow-up

1. R1 — Reproduce the reported view obstruction and capture the same run in Edge. Separate camera clipping from any unconfirmed GPU corruption.
2. R2 — Keep the Medina chase camera outside rail vehicles as the runner passes them. Check that the visual change leaves collision and scoring intact.
3. R3 — Run at least 30 seconds through the magnet and course seam. Inspect captured frames before publishing the rebuilt release.

| ID | Status | Evidence |
| --- | --- | --- |
| P1 | PASS for the release pack | `moroccan-rail-runner` exposes only Medina. The build checks 25 allowlisted files and rejects extracted-asset loaders and external GLB dependencies. The archived clone remains outside the production manifest, APK and R2 route |
| P2 | PASS in Chromium | The launcher recovers from a blocked bundle through Retry. A cargo GLB 404 loads the procedural coach with the original collider. Portrait touch, carpet shield, pause, loss and replay were exercised |
| R1 | PASS for train obstruction. NOT TESTED for exact stripe reproduction | A left lane change at distance 240 sent the 12.8-unit camera into a 14-unit coach. At distance 261.25, coach faces filled the viewport. The reported black stripe pattern did not recur during the baseline Edge run |
| R2 | PASS for camera clearance | The same input at distance 261.25 raised the camera to 20 units and revealed the route ahead. Camera clearance reads admitted train bounds without changing the simulation. The drawing buffer also resizes once per actual size or DPR change |
| R3 | PASS in desktop Edge. Physical Android NOT TESTED | The 44.0-second run reached 5,502 units, crossed the 5,400-unit seam, collected 119 coins and scored 1,136. At 25 coins and 234 points the magnet was active and the scene was intact. No WebGL errors, failed assets or page errors were detected. p95 was 18.2 ms over the last 1,200 samples |

The baseline and fixed playthroughs are in `output/playwright/rail-render-*.log`. Captures include `rail-train-camera-260.png`, `rail-train-camera-fixed-260.png`, `rail-fixed-magnet.png` and `rail-fixed-seam.png`. The same coach can still partly hide the avatar during the immediate side-contact frame. All 166 automated tests passed.

## Local launch and portrait follow-up

1. L1 — Start the separate game asset listener with the normal local app. Verify it serves game files and respects an existing listener.
2. L2 — Verify the launcher reports service, asset and graphics failures separately. Retry through the normal game tile without changing origin isolation.
3. L3 — Keep the clone in a centered portrait stage on wide screens, with a correctly sized camera and reachable controls. Check an actual phone-sized run.

| ID | Status | Evidence |
| --- | --- | --- |
| L1 | PASS for listener behavior | Fresh loopback bind served the game, returned CORS headers, rejected app/API paths and kept an existing listener running when the port was occupied. The main server calls the shared listener on its next normal startup. Both existing preview ports returned HTTP 200 |
| L2 | PASS in Chromium | Failed the launcher connection check, then a train model request, and recovered with Retry. A separate WebGL-disabled launch showed the graphics error. The recovered frame could not access app storage. The original Runner opened with its radio track and layout |
| L3 | PASS in Chromium. Physical Android NOT TESTED | The launcher stage measured 375 × 666 on desktop, 390 × 790 on a phone-sized viewport and 189 × 336 in a rotated viewport. Direct desktop preview measured 405 × 720. Emulated touch triggered a jump in the running game. The HUD and controls fit the rotated viewport |

The portrait screenshot and checks are in `output/playwright/medina-portrait-*`. The local clone bundle and local-review manifest rebuilt successfully. All 166 regression tests passed. The earlier imperial-city art and performance findings below remain open.

## Imperial city rebuild from the November 5 gameplay reference

The latest reference calls for a city with visible streets behind the railway, varied building footprints, and a closer match between the real gameplay camera and the concept. The pasted brief ends during its city acceptance checklist. This pass follows the requirements present in the file.

| ID | Acceptance evidence |
| --- | --- |
| IC1 | Capture the current playable build at 1280 × 720. Record the renderer, course scale, frame timings and resource counts |
| IC2 | Replace the paired facade rows with authored asymmetric districts. Capture the market, open court, side streets, skyline and distant layers in play |
| IC3 | Author dimensional market, terrace, court, kasbah and bridge assets with visibly distinct silhouettes. Export and inspect their GLBs and LODs |
| IC4 | Build a blue cargo carriage and retain the teal/crimson train contact envelopes. Add physical track fasteners and verify actual roof and ramp traversal |
| IC5 | Refine courier materials and composition at the gameplay distance while preserving the deformation and action contracts |
| IC6 | Measure the same playable course after integration. Check draw calls, GPU timing availability, canvas sizing, touch, loss/retry and the recycle seam |
| IC7 | Inspect final runtime captures against the supplied reference. Record visual, gameplay and device acceptance separately |

The existing game uses Three.js r180 and WebGLRenderer. It runs a 60 Hz lane simulation with separate render geometry and collision volumes. The 10.5-unit courier corresponds to approximately 1.72 m for art calibration. One world unit therefore represents about 0.164 m for this pass. Lane centers stay 20 units apart, train width is approximately 15.4 units and the carriage roof remains at 14 units. These measurements guide the art without rescaling the course.

| ID | Status | Evidence and remaining work |
| --- | --- | --- |
| IC1 | PASS for local baseline | `output/playwright/medina-city-before.png` captures the prior 1280 × 720 game. Its sampled frame submitted 117 draws and 767,655 triangles. Prior portrait course measurements are in `medina-course-streaming.log` |
| IC2 | PASS for layout | Five independently authored district plans in `web/subway-medina-districts.js`, open gaps, paved side streets, separate back lots, domes and distant roofs. The station uses side alley bridges. The principal gateway sits farther down the track |
| IC3 | PASS for authored geometry. FAIL for full asset-tier coverage | Six editable Blender assets export to the live kit. Existing facade LODs and distant palm/minaret models remain active. The new market, terrace and riad require dedicated medium and far meshes and tighter material budgets |
| IC4 | PASS for sampled contacts | The exported cargo and rounded coach use the existing lane layout and 14-unit roof. Visible rail fasteners and cargo hinges are geometry. Browser touch and roof support checks passed. Full cargo traversal on a physical device remains NOT TESTED |
| IC5 | PASS for camera and rig preservation. FAIL for final likeness | Landscape uses a 54-degree chase camera. Portrait retains the earlier framing. The six skin draws and 20 joints retain their actions. Face, hair and fabric need a further reference-matched modeling pass |
| IC6 | PASS for local gameplay. FAIL for frame-time target | All 166 tests passed. The portrait browser crossed 5,490 units in 43.6 seconds, collected 119 coins and paused cleanly. Mean 23.0 ms, p95 33.7 ms, max 85.6 ms. One additional program appeared during the run. Physical mobile, GPU timing and VRAM were NOT TESTED |
| IC7 | FAIL for reference parity | `output/playwright/medina-city-after.png` shows the staggered skyline and rounded coaches in play. The concept still has richer plaster relief, denser planting, stronger train reflections and a more refined courier. Final public release remains open |

The final 1280 × 720 captures include the train approach and the gateway street view in `output/playwright/medina-city-streets.png`. The latter submitted 139 draws and 776,752 triangles. The baseline screenshot used a different point on the course and a different camera. The 390 × 844 full course is the more useful performance comparison. Its p95 was 18.5 ms in the prior pass and 33.7 ms in this pass. The district variety currently adds draw and frame cost. Keep the city composition while building cheaper material and silhouette variants for the distant blocks. Full results are in `output/playwright/imperial-gameplay.log` and `output/playwright/imperial-course.log`.

After the course run, the exported cargo bounds exposed an incorrect brace pivot. The brace and market crate rotations now use their local centers. Both final meshes passed the Blender QA rerun in `output/imperial-brace-qa.log`. The corrected cargo vertices stay within X ±7.525 and Z ±37.985, with a roof at 14. The final browser captures loaded both corrected assets and reported zero page or asset errors.

Runtime changes live in `web/subway-medina-districts.js`, `web/subway-clone-medina.js`, `web/subway-clone-source.js`, and the Subway clone's `game.css` and generated `game.js`. Authoring changes live in `scripts/model-subway-imperial-districts.py`, `scripts/model-subway-medina-kit.py` and `scripts/medina_gltf.py`. The six new models and updated coach are in `web/games/subway-surfers-clone/assets/medina/`. Their editable scenes are in `reference/artwork/medina/`. The regenerated manifest is the local review pack in `output/subway-original/`.

The project uses Blender 5.2.3, the installed Blender QA workflows, and the existing glTF exporter. The reviewed reference workflow describes asset calibration and game-scale comparisons in [Blender Game Skills](https://github.com/majidmanzarpour/blender-game-skills). The engine keeps its fixed-step collision model. The production deployment status is local preview.

## November 5 correction checklist and evidence

This section supersedes the older first-stage measurements below. It targets the separate Subway clone at `http://127.0.0.1:3113/games/subway-surfers-clone/index.html?city=Medina`. The original runner, other games, wallet and server data use their existing paths. Full reference fidelity is still an acceptance requirement, not established by a build or mesh audit.

| ID | Workstream and observable acceptance | Implementation/evidence |
| --- | --- | --- |
| R1 | Hero house: genuine recessed architecture and imported geometry | Editable royal-house.blend; actual GLB, carved doorway and windows, open balconies, turned balusters, cornices, stepped parapets and a roof pavilion. Imported into the live world |
| R2 | Deep gateway and carved relief | Editable imperial-gateway.blend; boolean-cut passage, 20-unit vault, structural ribs, layered archivolts, separate voussoir stones, interlaced raised tile borders and gilt arabesques. High and distant meshes preserve their mating masonry surfaces |
| R3 | Side facade and dense skyline | carved-facade.blend, date-palm.blend, palace-cupola.blend and imperial-minaret.blend. Deep facade openings and balconies; real folded palm leaflets; turned dome profiles; carved minaret openings and an open crown. Three facade detail ranges and separate palm/minaret distant silhouettes |
| R4 | Detailed train with preserved contacts | imperial-coach.blend/GLB; two cab windshields, wipers, grille, lamps, wheels, bogies and physical arabesques. Existing proxy/roof/ramp simulation retained |
| R5 | Courier geometry, appearance and rig | 17 skinned meshes, existing 20 joints, nine exported actions. Continuous grooved scalp replaces intersecting scalp strips; ponytail bones and fabric joints retained. Single tailored back panel, embroidered hem, taller teal/gold footwear and adjusted face. Native mesh/rig checks and multi-angle review |
| R6 | Actual game capture, comparison and regression | Production-bundle browser flow, keyboard and CDP touch, true roof landing, loss/retry, pause and all four city loaders; final evidence below |
| C1 | Player leaves the route visible | Camera depth -26, height 12.8, vertical FOV 60; read-only projection reports 33.9% vertical coverage for the 10.5-unit body. Character scale and collider are unchanged |
| P1 | Reduce stalls and unnecessary rendering | Shared GLB materials/textures, distance variants, conservative per-part frustum rejection, bounded instance uploads, unchanged-HUD text guards, true idle RAF cancellation, shader/buffer preparation behind loading, truthful readiness only after preparation |

The actual export defect was a missing glTF baseColorFactor for Blender's textured sandstone MixRGB graph. `scripts/medina_gltf.py` now preserves that linear PBR tint while retaining embedded images and binary geometry. Asset regression tests inspect the exported factors, normal maps and baked ambient vertex colors. This corrects the white facades seen in the first browser baseline.

Portable Blender 5.2.3 LTS was verified and used. The optional skill's baking, mesh QA, rig QA and multi-angle review scripts were executed. Runtime still uses Three.js; source blends and the portable toolchain remain outside the downloadable web assets.

The first five visible differences and corrections were: oversized body blocking the route (camera composition), white walls (lost export tint), repeated flat skyline (authored minarets and cupolas), uniform gateway star dots (interlaced relief and individual arch stones), and overlapping hair/incorrect split back cloth (continuous scalp and a single embroidered panel). The first distant decimation also produced mating-surface overlaps and a detached palm triangle. Those were corrected in the LOD pipeline and rechecked, rather than suppressing the QA findings.

Performance profiling exposed a test-boundary defect: diagnostics initially entered `ready` before prewarming ended. Earlier profiler totals therefore included loading. `loading` now lasts until shader preparation completes. In the corrected profile, prepared/current programs both stayed at 24 and no shader first-use calls were sampled during gameplay. Final frame timing must be interpreted with its recorded GPU, viewport, load and competing-work conditions. Physical phones and thermal/long-session acceptance remain NOT TESTED.

Current local verification is being reconciled below after the final asset import/capture. No Cloudflare or APK publication is authorized by this document.

## Reference detail correction

The following paragraphs and M01–M06 are the retained first-stage record. Their Blender version, 13-mesh courier and earlier frame statistics are historical.

The November 4 references supersede the first visual acceptance. The next sequence is R1 one Blender hero building, R2 a deep gateway, R3 a detailed side building, R4 a train, R5 courier refinement, R6 runtime comparison and correction. Each requires actual imported meshes and a gameplay capture. Current investigation found that repeated shallow facades, sparse skyline geometry and generic character surfaces remain the limiting factors. The interrupted Blender 5.2 bake completed on CPU and wrote four maps, which still require runtime material binding.

The user rejected the first conversion's visual fidelity. V01 covers daylight, reflections and shadows. V02 covers the gateway composition, carving, train filigree and railway materials. V03 covers the courier silhouette, smooth surfaces, hair and clothing detail. V04 requires fresh rendered comparisons and gameplay regression evidence. All four are pending verification. The earlier gameplay evidence remains scoped to that earlier bundle.

The user supplied `ChatGPT Image Nov 3, 2026, 10_55_16 PM.png`. The implementation targets the Three.js 0.180 clone at port 3113.

| ID | Implementation and acceptance | Status |
| --- | --- | --- |
| M01 | Verify the runtime, playable baseline, provenance and eligible toolchain | PASS for inspection. Fresh Sydney keyboard/action/coin/loss run. Installed Blender is 5.1.0. Optional scripts declare 5.2+ and were not executed |
| M02 | Model the gate and five complementary medina sections | PASS for the integrated first stage. Original gate, relief facades, domes, towers, station canopies, platforms, market awnings and palms. Full reference-quality detail remains FAIL |
| M03 | Model rails, trains, ramp, cargo, barriers and sun pickups with valid hit volumes | PASS for implemented geometry and route. Real browser roof landing at ground 14, bounds matched, ramp connected, jump/roll barriers and collected medallions verified |
| M04 | Model and rig the reference character, integrate actions and verify deformation | PASS for sampled mechanics. Original 20-bone skinned courier. Run, jump, slide and fall inspected in browser. Full hero likeness, facial detail, baked fabric/skin maps and full-angle production art acceptance remain FAIL |
| M05 | Preserve existing cities/controller and verify seams, pickups, loss, pause, retry and touch | PASS for bounded tests. Four cities selectable, native run_0 returned for original three. Touch, roof landing, pause, retry and loss used normal controls. Cycle-seam test preserved track spacing and next-cycle coins |
| M06 | Compare captures and frame metrics, build and test, record access and limitations | PASS for local checks. 164 tests, affected bundle, syntax and local review manifest built. Physical phones, thermal runs, full-session profiling and full visual parity remain NOT TESTED |

## Runtime and editable assets

`web/subway-clone-medina.js` owns the original geometry kit, procedural zellige/stone textures, materials, sunlight, layout and asset adapter. Five districts form a 900-unit variation block. Thirty contiguous 180-unit track chunks form a 5,400-unit cycle. Obstacles pass through existing `SubwayWorld` admission and collision code. Coins use its actual collection IDs and scoring.

`web/subway-clone-medina-hero.js` builds original geometry, 20 deform bones, normalized weights and the action adapter. Legs use analytic two-bone IK. Hair and fabric use lightweight bone motion. A true lowered pose handles slide.

`web/subway-clone-source.js` selects the Medina adapter, hero, lighting and camera. It retains original loaders for Sydney, Transylvania and Mexico City. It defaults to Medina and accepts `?city=Medina` or any existing city ID. Portrait framing follows the interpolated lane position to retain the courier on outer lanes.

Run `node scripts/export-subway-medina-hero.mjs` to export `web/games/subway-surfers-clone/assets/medina/courier.glb`. GLTFLoader round-trip validation retained 13 skins, 20 bones and nine named clips. This is an editable exchange asset. The live game builds the same mesh and continuous animation from JavaScript.

`medina-menu.webp` is a compressed copy of the supplied reference. Gameplay uses the new meshes. Inherited board, chaser, sounds and powers retain the clone provenance in `THIRD_PARTY.md`.

## Verification and continuation

`server/subway-medina.test.js` covers rendered hazard dimensions, roof jump, connected ramp, slide barrier, coins, loss, disposal, cycle-seam spacing, weights, limb lengths and actions. Skinned bounds are recomputed for every check. Slide regression checks ground and overhead clearance through the settled transition.

`output/playwright/medina-visual.js` drives the production bundle. Captures include entrance, trains, jump, slide, roof and landscape under `output/playwright/medina-*.png`. The separate earlier Sydney baseline measured 5,700 ms ready time, 52 draws, 42,468 triangles and 18.4 ms short-sample p95 at 390 × 844. These desktop samples have different complexity and cache conditions.

The final short browser sample recorded 3,078 ms to ready, 123 draws, 106,909 triangles and 18.3 ms p95 across 94 frames. The structured record is `output/subway-medina-verification.json`. This measurement is limited to desktop Chromium and the sampled scene.

Remaining work includes denser carved relief, richer ballast/wood surfaces, less repetitive facades, better glazing and sun-shadow detail, closer hero proportions and finer hair. Front/side action cycles, long-run stability, memory and quality tiers need further review. The optional Blender workflow needs a verified 5.2+ toolchain. No Cloudflare or APK publication was performed.
