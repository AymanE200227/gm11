# Moroccan Rail Runner source-of-truth audit

Verified November 7, 2026. This is the Phase 0 baseline for the Imperial Medina slice. The [reference image](<reference/artwork/medina/ref/Moroccan Railway Runner Adventure.png>) remains the visual target.

## A. Current workspace, build and deployment

| Surface | Verified state |
| --- | --- |
| Workspace | The root has no Git metadata and therefore no branch or commit. The 24-file source/configuration fingerprint is `4366ed72946e79a37f326de386011f400a4ed18434c6f89d9e320d77dcc64c92`. This identifies the audited inputs |
| Local game | Label 6.3.0, build 29. Manifest `30d4d084ba0a…`. The 690,710-byte `game.js` hash is `161394124022…`. A fresh in-memory esbuild build reproduced those bytes. The local app and isolated game listener are on 3111 and 3113 |
| Published game | Both Workers answer. The main Worker reports 6.3.0, build 29. Manifest `988b48ddb481…`. The downloaded 690,481-byte public `game.js` has SHA-256 `fcf934c8c064…`, matching the live manifest. All 25 runner paths matched their expected lengths and ETags |
| Android release | The live APK is 3,036,263 bytes, SHA-256 `b4ca24820cc9…`, matching the archived package. APK Signature Scheme v2 verifies. Application ID `com.game11.hub`, version 6.3.0, code 29. ADB reported no connected devices |
| Guards | The public room endpoint rejected an unauthenticated request with 401. The legacy clone path returned 404 on the public game origin. Both runner bundles were checked for legacy loader paths |

Full hashes, provenance inputs and release comparison are in [the source and asset inventory](output/rail-recovery/phase0-source-and-assets.json). Static publication uses the main Worker and the R2-backed downloads Worker. The local Node server and the Cloudflare Durable Object remain separate data stores.

## B. Historical discrepancies

- The verified 6.3.0 deployment records a past publication. This directive requires fresh authorization for any subsequent production upload, Worker change or APK replacement.
- The current Node suite reports 166 tests, 166 passes and zero failures. The number 177 refers to manifest resources in both current builds. [Fresh test log](output/rail-recovery/phase0-regressions.log)
- The recorded 94.4-second result used the local candidate bundle against public scenery URLs. Today the public build loaded all models in 21.7 seconds in a fresh Edge session. The earlier public run lost 16 models to timeouts. The samples establish variability and an open cold-load gate.

## C. Source and generated differences

The only manifest path with a different hash is `games/moroccan-rail-runner/game.js`. The public loader starts all 18 model requests together and gives each a 20-second timeout. The local candidate starts four at a time under a shared 95-second budget. Both wait for the model set before preparing the world, compiling the scene and enabling play. The version label alone does not identify the loader.

`web/subway-clone-source.js` owns the runtime entry and the ready, Retry, pause and render lifecycle. `web/subway-clone-world.js` prepares and streams instanced draws. The deterministic simulation, 5,400-unit route, collision envelopes, pickups and score are separate contracts. `web/subway-clone-medina.js` assembles the kit using `web/subway-medina-districts.js`. The hero and effects modules provide the live rig, chaser, powers and audio. Both bundles retain the portrait stage and isolated launcher. The Moroccan build excludes the legacy asset and chaser importers.

## D. Toolchain and skills

| Workflow | Verified evidence |
| --- | --- |
| EL4CTEO Blender Skills | Clean checkout at `fb92cfb4cc5a…`. Read core routing, web export, environment, hard-surface, optimization and QA guides. Ran the optimization script against the actual coach master. It measured 17,984 triangles and five material batches and flagged both above its generic web prop budget |
| Reference-to-3D | Clean checkout at `f0ef29385a03…`. The project-local junction resolves. The headless script reimported and rendered the actual public gateway. All three embedded maps arrived. Its ground-plane check failed, which is retained in the tracker. Previous coach round-trip evidence remains available. Automatic skill-picker discovery remains unverified |
| Runtime and QA | Blender 5.2.3 LTS, Node 22.13.1, npm 11.16.0, Three.js r180 and Wrangler 4.151.0 checked. Playwright exercised Edge and the regular launcher. The installed Three.js meshoptimizer decoder is available for evaluation. An encoder pipeline has yet to be measured or integrated |

[Coach mesh statistics](output/rail-recovery/phase0-coach-mesh-stats.log) · [Gateway round-trip report](output/rail-recovery/phase0-gateway-roundtrip/roundtrip.json) · [Skills registry](SKILLS_REGISTRY.md)

## E. Active assets and visual assessment

| Asset | Active production path and observed gap |
| --- | --- |
| Courier | `web/subway-clone-medina-hero.js` constructs the 20-joint rig, with fabric maps from the game pack. The Blender courier export is an authoring companion. The silver ponytail and teal silhouette read in motion. Hair separation, layered fabric, boot detail and facial review remain open |
| Imperial gateway | `imperial-gateway.glb` and its LOD, under `assets/imperial-medina/`. Near GLB SHA-256 `526eae594a5a…`, 7.25 MB and 88,424 triangles. The arch and blue field read at the seam. The reimport exposed detached trim down to −54.79 Blender units and confirms the asset needs revision |
| Train | `imperial-coach.glb` SHA-256 `06bbe9acc71a…`. A material clone supplies the crimson coach. The visible height is 13.95 units and the collision roof is 14. `blue-cargo.glb` is a separate vehicle. The teal and crimson fronts read clearly, while glass depth, lights, bogies and surface finish fall short of the reference |
| Streets | Five district arrangements combine 18 GLBs, procedural rails and lighting, barriers, ramps and coins. The captured game shows distinct track lanes and warm facades. Planting, market occupancy, depth separation, skyline layering and intermediate LODs still need the reference comparison |

`scripts/model-subway-medina-kit.py` and `scripts/model-subway-imperial-districts.py` generate the kit from Blender masters. `scripts/medina_gltf.py` preserves sandstone color factors on export. `scripts/export-subway-medina-hero.mjs` produces the separate courier companion. `scripts/build-moroccan-rail.mjs` allowlists the actual public assets. `server/subway-medina.test.js` exercises the route, camera clearance, geometry/material contracts and rig behavior.

[Public magnet capture](output/rail-recovery/phase0-public-magnet.png) · [Local gateway and coach capture](output/rail-recovery/phase0-local-seam.png) · [Gateway reimport](output/rail-recovery/phase0-gateway-roundtrip/roundtrip_clay_threequarter.png)

## F. Loading and performance

Fresh Edge at 462 × 820 on Windows AMD Radeon Vega 8 and ANGLE D3D11. Both direct runs loaded all 18 GLBs, ran for about 44 seconds, crossed 5,400 units, collected 119 coins and scored 1,136. The p95 was 16.8 ms over the last 1,200 recorded frame intervals in both runs. Local readiness took 5.67 seconds and public readiness took 21.69 seconds. Neither run reported WebGL or page errors. The local full-detail checkpoints submitted 116–143 draws and about 494,000–771,000 triangles.

Downloads are front-loaded even for distant scenery. The full GLB set is about 40.8 MB. Texture and material reuse occurs after decoding, so it cannot remove repeated network bytes. The shader warm-up also touches distant meshes before play. [Local run](output/rail-recovery/phase0-local-gameplay.log) · [Public run](output/rail-recovery/phase0-public-gameplay.log)

## G. Evidence gaps

The launcher recovered after an injected bundle failure and entered playable fallback after an injected cargo 404. Touch jump, carpet shield, score, pause, loss and retry passed in the isolated browser fixture. Physical Android, thermal behavior, GPU time, VRAM, long-session disposal, all-power visual coverage, full animation contact review and reference-quality acceptance remain open. The exact black-stripe symptom remains unconfirmed. [Launcher fixture](output/rail-recovery/phase0-launcher.log)

## H. Priority and dependencies

1. Measure repeated texture bytes, compression, and which assets block ready. Keep the signed package and current route as the rollback baseline.
2. Prove a smaller first-play pack with real failure, retry and resource-disposal behavior. Preserve the physics, score and 5,400-unit route.
3. Set camera-matched geometry and material targets for the courier, gateway and coach. Correct the detached gateway trim before more decoration.
4. Verify each revised asset from blockout through Blender reimport and actual in-game approach and action views. Complete one Imperial street before extending the city.
5. Repeat physical Android profiling and release verification after the integrated slice passes. Release remains a separate approval.

## I. Proposed first implementation slice

Use the existing Imperial entry. Retain the courier, real powers, track, score, 14-unit train roof and original renderer. Separate gameplay-ready assets and the nearby visual set from far LODs and optional decoration. First measure lossless transport and texture reuse. If those alone miss the readiness budget, test deferred scenery in a local variant with immutable colliders, explicit quality state, safe visual swaps and a route-back to the current full-load path. Confirm any major visual or architectural change before integrating it.

## J. Validation plan

1. Save exact per-file hashes, fresh browser startup timings, model readiness and fallback outcomes. Run at least three cold attempts at a fixed viewport and network profile. The provisional first-play target is ten seconds at 10 Mbps and 80 ms RTT with a complete essential set.
2. Compare the same portrait lane and distance for full assets, the candidate and injected model failures. Capture startup, approach, magnet and seam. Verify truthful progress and script Retry.
3. Run the 166-test baseline and repeat a 30–60-second keyboard and touch replay through jumps, slide, train/ramp, powers, pause, loss and seam. Exercise a rotated viewport and repeat route changes to inspect disposal.
4. Capture mean, p95, max, long stalls, draw/triangle counts, CPU submission and heap. Collect GPU timings where available and then repeat on physical Android at both quality tiers.
5. For art, record dimensions, silhouette comparison, UV/wire evidence, material factors, GLB reimport and actual gameplay frames. Make the production candidate and APK diff reviewable before asking for release authorization.

## First investigation result

The controlled browser experiment measured 38.31 seconds for the raw GLBs and 18.63 seconds for lossless Brotli at 10 Mbps and 80 ms RTT. All models decoded and both runs reached the same magnet checkpoint. The first-play target still needs a smaller startup set. Separately, the Blender source confirms that 38 gateway arch stones rotate around the scene origin. The read-only centered-rotation check raises their minimum Z from −54.83 to +22.30 units. Neither experiment changed the release. [Transport measurements](PERFORMANCE_REPORT.md#november-7-transfer-investigation) · [Gateway pivot result](output/rail-recovery/phase0-gateway-pivots.json)

## K. Moroccan Rail Runner lighting revision

Verified November 11, 2026. `web/subway-clone-source.js` now uses a more muted
Medina sky, darker atmospheric fog, lower scene exposure/environment fill, and
`web/subway-clone-medina.js` lowers the sun/hemisphere contribution and adds two
broad warm facade spotlights. The spotlights do not cast shadows. Geometry,
materials, collision, course and controls were unchanged.

| Gate | Fresh result |
| --- | --- |
| Source build | `npm run build:moroccan-rail` succeeded: 29 release files, embedded GLB resources, Game11-only loaders |
| Resource manifest | `npm run build:assets` succeeded: 181 files, 293,615,131 bytes, manifest `b1e74e59718f8d525a67702341c6f3a785aa967c88f9dcfef86b1d12c8e0c1d0`; manifest entry matches the 718,529-byte game bundle |
| Regression | `node --experimental-sqlite --test server/subway-medina.test.js`: 5/5 passed |
| Gameplay | Local 462 × 820 browser run on AMD Radeon Vega 8; 4 GB low-power tier, DPR 1.2, shadows off. Reached 5,502 units, 119 coins, score 1,136; final sample mean 17.49 ms / p95 16.9 ms, 134 draw calls, 607,327 triangles. No JavaScript errors or failed game-asset responses; paused state remained stable. One run only; not a physical phone result |
| Visual evidence | [Historical bright baseline](output/rail-recovery/medina-base/gameplay.png) · [Local gate](output/playwright/moroccan-rail-lighting-gate-20261110.png) · [Local late course](output/playwright/moroccan-rail-lighting-late-20261110.png) · [Live Cloudflare render](output/playwright/moroccan-rail-lighting-cloudflare-20261111.png) |
| Cloudflare | Uploaded changed `game.js` (SHA-256 `0ec33cc22dd849bd211bbd8f4215fdff632c75984b9b085026318e06c0ce1659`) and runner GLB (`3cf03c82fc79218197bf17c765ad6b957f5c370b05c778cea4c5f994107e01ac`) to the configured `game11-downloads` R2 bucket. Live GET hashes match; index is 200 and a 64-byte range returns 206. The 6.3.2 Android release and main app Worker deployment followed under MR18 below |

At the end of MR17, the Android APK had not yet been rebuilt or uploaded; its
refreshed web resource manifest was awaiting a separate release. MR18 below
records that publication. No physical Android lighting/performance test was
performed.

## L. Android release publication

Verified November 11, 2026. Version 6.3.2/code 31 was built with the refreshed
181-file resource manifest (293,615,131 bytes; manifest version
`b1e74e59718f8d525a67702341c6f3a785aa967c88f9dcfef86b1d12c8e0c1d0`). The APK
is 3,038,199 bytes with SHA-256
`30ce26714b185fa7d22b272dbef816b1d2d11935604cedfcf883d867152d417`; its
signing certificate matches the preserved 6.3.1 APK. The release archive is
`output/releases/game11-6.3.2.apk`; rollback package
`output/releases/game11-6.3.1.apk` was retained.

The APK was uploaded to the configured downloads R2 bucket, and the main app
Worker was deployed as `37690e3f-2cc5-4547-aafd-49ffe82ccf40`. Live checks
matched the full APK hash/size, a 64-byte range response (206), `/version.json`
version/code, `/health` version, the unauthenticated rooms API guard (401), and
the public Moroccan Rail Runner index and bundle hash. The existing Durable
Object binding/migration were retained. Node tests passed 168/168 and the
Moroccan Rail regression passed 5/5. Physical Android upgrade and cold
first-install download remain untested.
