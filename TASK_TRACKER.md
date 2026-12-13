# Moroccan Rail Runner task tracker

### 6.4.7 full-resolution correction
1. Restore original Unity pixel density and confirm original engine, data and framework hashes. Preserve gameplay and the two runner choices.
2. Install unmodified Unity files in app-private storage alongside the existing games. Verify each content-addressed part and resume after interruption.
3. Show illustrated Darija loading screens with measured percentages and retry handling.
4. Check browser rendering, Android install, package compatibility, public resources and Cloudflare update delivery.

Release evidence under `output/release647/`

1. PASS — Four original SaleTram build hashes matched (`android-check.json`). Removed the launcher density override. `stride2.log` and `stride-live.png` show 1170×2370 Unity pixels in 390×790 CSS pixels at DPR 3 with low hub preference. Both runners launched. The first cross-origin browser emulation had inconsistent host and device scale. Repeating with matching scale fixed the test viewport.
2. PASS — All 197 installed files matched SHA-256, including 22 uncompressed Unity parts. The Java cache check covered file reuse, missing and corrupt parts and stream order. Fresh install required about 525 MiB of resources. Old resource directories can take additional space.
3. PASS with limits — Illustrated progress and retry are implemented. Browser progress capture in `loading-live.png`, Android progress through 100% in `gpu-test.log`. A fresh emulator had a system UI timeout and resource failure during boot. Restarting the app once the emulator was ready completed installation.
4. PASS for deployment — 190/190 Node tests, Gradle debug build and Cloudflare checks passed. Same signer as 6.4.6. Worker 8cf56a27-95c6-4f72-9edf-fad0c6053217. Both APK paths passed full and resumed download checks (`apk-delivery-verification.json`). Public manifest, endpoints and 39 → 40 offer checked in `verified-live.json`.

Android scope — Installed the browser-downloaded APK in a disposable host-GPU emulator and launched the arcade directly from the app WebView test harness with no default network (`gpu-offline.log`). `gpu-ready.png` and `android-held.png` show the start and 23 m result. This excludes login and maintenance checks. Software emulation failed to render the Unity HUD correctly (`software-shader.log`, `android-after.png`). On the GPU emulator the system status bar overlaps the outer header. NOT TESTED on a physical phone, including frame pacing, short taps and sustained 60/90 FPS. Check those with the installed APK before accepting device performance. No Unity engine or quality settings changed.


### 6.4.6 mobile release
1. Keep the Unity Salé and original night routes. Test lobby routing, practice and existing multiplayer.
2. Remove retired scenery from new Android installs. Preserve published resources for earlier APKs.
3. Bound Unity resolution, track load progress, recover failures and verify gameplay in a mobile viewport.
4. Verify the signed upgrade, Cloudflare routes and downloaded bytes.

Published 6.4.6/code 39 on Worker 04c50b5e-0c5e-47b9-95c0-da29aa9ce9f0. Both routes passed local and live Edge portrait launch, input, advancing canvas and close tests. Night is the existing subway-runner world. Legacy assets stay available for pinned clients. Android pre-login pack decreased from 323090321 to 280558742 bytes. Unchanged Gradle rebuild skipped manifest generation. Source tests passed 190/190. Public update offer, 175 resources, APK download, resume and signer compatibility passed. Physical Android upgrade, sustained frame rate and a live two-client match remain untested. Unity still streams the existing large scene.

[Live results](output/release646/verified-live.json) · [Transfers](output/release646/apk-delivery-verification.json) · [Gameplay](output/release646/play-public.log)


## Adaptive Medina engineering pass

1. P0 — Preserve both runner routes, Medina's fixed repeating course, existing asset originals and all account services. Baseline captured at 390×844 in Edge. Existing suite passed 184 tests.
2. P1–P3 — Audit loading and geometry costs, independently inspect the asset pipeline, preserve pickup IDs and improve compact rendering. Verify transfers and frame-time distribution against the same replay.
3. P4 — Preserve the supplied sprinter mesh, maps and clips. Verify action transitions, material appearance and selection on both runners.
4. P5–P6 — Add selectable Rabat and Agdal environments using the existing modular scenery builder. Verify track clearance, full-course continuity and both orientations in gameplay.
5. P7 — Build local Android output and record device-specific evidence. Physical 30/60 FPS acceptance requires connected Android devices at both tiers.

### Android 6.4.3 release (2026-11-25)

- Published Android 6.4.3, version code 36, and main Worker version `7067b081-488d-4eee-a84a-06b2eaddeaff`. The new APK matches the previous signing certificate. The previous public APK was downloaded and preserved.
- Passed 184 source tests, Android assembly and the Wrangler dry run. Local Edge reached 5,411 units on Rabat across the course wrap. Public Edge runs played Rabat in portrait and Agdal in a landscape viewport with zero reported page or HTTP errors.
- Verified the complete public APK SHA-256, a 206 byte-range response, the in-app offer from code 35 to code 36, the installer and public manifest match, availability of all 200 listed resources, and content ETags for all 80 arcade files. [Verification record](output/release643/verified-live.json) · [Public gameplay](output/release643/public-play.log)
- Physical Android install, upgrade and frame-rate measurements remain open because no device was connected.

### Independent director review of 6.4.3 (2026-11-25)

| Item | Status | Owner and next action |
|---|---|---|
| Current bundle and previous APK recovery | Current pin verified · Previous cold-cache recovery failed | Sol, release engineering. Reproduce the two-version failure locally and implement immutable asset delivery and pre-login recovery before the next publication. |
| Low-tier coin draw distance | Verified GPU reduction on desktop | Sol, rendering. Preserve the 360-unit window. Prototype an official-coin distance LOD and repeat the paired replay. |
| High/low physical Android targets | Blocked on device access | QA. Collect 15-minute on-device runs at both tiers and report pacing and thermal drift. |
| District and sprinter art | Open | Reuse the inspected apartment and existing sprinter. Stage one street-corner comparison and record action transitions before expansion. |
| Independent acceptance of the next batch | Pending implementation | Return the two-version fixture, source changes, paired measurements and matched captures to the reviewer. |

[Director review, ranked corrections and acceptance criteria](RUNNER_6_4_3_DIRECTOR_REVIEW.md)

### Salé tram line · 26 November 2026

The requested new map integrates all six completed Hyper3D scenery models from the project archive. Local acceptance passed for the map selector, asset integrity, lane clearance, course wrap, portrait and landscape gameplay, and a corrupted optional GLB. The six-file pack is fetched on selection. Physical Android acceptance and publication remain open. [Asset list, measurements and footage](HYPER3D_MAP.md#salé-tram-line-integration--26-november-2026)

### Unity port and live maintenance controls · 11 December 2026

1. **Verified.** Imported all six Salé models into `SaleTramLine.unity`. The WebGL build boots and runs locally. [Local input test](output/release645/unity-local.log)
2. **Published and verified.** The Unity player boots and responds to input from the public Game11 arcade origin. The versioned Three.js Salé map has separate portrait gameplay evidence. [Public Unity capture](output/release645/unity-public-play.png) · [Three.js replay](output/release645/portrait.json)
3. **Published.** Admin settings can lock new Game11 arcade launches, room creation, matchmaking and tournament match starts. Current matches can finish. The online switch is off by default. API authorization and room/tournament regressions passed.
4. **Pending.** Owner recovery requires an authenticated admin session or a valid private owner recovery link. The execution environment rejected the command that would replace the Cloudflare owner secret. Google sign-in and recovery email require that project's Google OAuth client and an authorized email sender.

### Android 6.4.5 download repair · 12 December 2026

1. **Verified delivery defect.** The prior in-app endpoint labeled its empty 307 redirect as an APK attachment. The phone's original downloaded file is unavailable for diagnosis. The HTTP proxy attempted during repair returned 502 in production and was replaced with a redirect without attachment headers.
2. **Published and verified.** Cloudflare serves `Game11-6.4.5.apk` directly at its versioned filename. The legacy path remains available to installed clients. Full and resumed downloads and mobile-viewport browser captures from both public links match the 3,116,726-byte signed build. The downloads and main Workers are on deployments `91f255d2-767f-4022-a451-87e897550ca8` and `c9b93637-2f93-4269-a2ab-ba118b340f19` respectively. [Transfer evidence](output/release645/apk-delivery-verification.json)
3. **Install and cached bootstrap verified on emulator.** Installed 6.4.4/code 37 and upgraded in place to the public 6.4.5/code 38 APK on Android 16. With a seed of 197 hash-matched files from the 6.4.4 manifest, Android finished all 200 files in the 6.4.5 cache and rendered the Game11 sign-in page. The cold download started after the emulator network recovered and was stopped for the cached test. Cloudflare returned all 200 manifest-listed files during release verification. Passed 190 source tests. Physical phone acceptance remains open. [Android upgrade log](output/release645/emulator-upgrade.log) · [Cached fixture](output/release645/emulator-seeded-cache.json) · [Source tests](output/release645/apk-final-tests.log)

Only PASS — VERIFIED counts as complete. This audit uses the November 7 directive's statuses and separates sampled passes from complete acceptance. The [source-of-truth baseline](RAIL_RECOVERY_BASELINE.md) records current files, tools, exact test results and the acceptance decision for each open subsystem.

| ID | Priority and dependency | Status | Acceptance and current evidence |
| --- | --- | --- | --- |
| MR01 | Critical, current workspace | PASS — VERIFIED | Fresh version, manifest, bundle, source fingerprint, browser and regression evidence is reconciled in the baseline |
| MR02 | Critical, MR01 | PASS — VERIFIED | Headless Blender workflows run on the actual coach master and gateway GLB. Asset failures are separate gates. See the [skills registry](SKILLS_REGISTRY.md) |
| MR03 | Critical, MR01 | PASS WITH LIMITATIONS | Camera clears the coach in the previously reproduced maneuver. Fresh seam runs remained visible. Exact black stripes and exhaustive camera coverage remain open |
| MR04 | Critical, MR01–02 | PASS WITH LIMITATIONS | The isolated four-model opening passed the ten-second gate on three shaped desktop cold starts. Both injected model failures preserved play. The shipped loader and physical Android cold starts remain open. [Staged evidence](PERFORMANCE_REPORT.md#staged-first-play-preview) |
| MR05 | Critical, MR03 | PASS WITH LIMITATIONS | 166 tests and fresh launcher, retry, fallback and 44-second course replays passed. Complete power, landscape and physical touch coverage remains open |
| MR06 | Critical, MR04 | IN PROGRESS | Fresh desktop timings exist. Need repeated cold timing, actual GPU time, memory and isolated simulation, draw and animation budgets |
| MR07 | High, MR01–02 | NOT STARTED | Produce measured orthographic and gameplay-size comparison sheets for the selected courier, gateway and coach |
| MR08 | High, MR07 | PASS WITH LIMITATIONS | The supplied textured runner is available in local play with its original geometry, 52-joint rig and ten clips. Separate ponytail and cloth chains are absent from this asset. The 500,000-triangle cost and physical mobile gate remain open. [Asset verification](output/rail-recovery/medina-base/asset-validation.json) · [Gameplay](output/rail-recovery/medina-base/gameplay.png) |
| MR09 | High, MR07 | FAILED — REVISION REQUIRED | All 38 arch stones contact the arch in the local gateway master and both protected-detail exports passed reimport. The three-lane visual check passed for the defect. The final 44.7-second fixture differed by one coin. Reference tilework, city depth and the full gateway quality gate remain open. [Contact evidence](output/rail-recovery/phase5-gateway/contact.json) · [Before](output/rail-recovery/phase5-gateway/before-left.png) · [After](output/rail-recovery/phase5-gateway/after-left.png) |
| MR10 | High, MR07 | FAILED — REVISION REQUIRED | Existing coach round-trips and preserves roof geometry. The master has 17,984 triangles and five material batches. Front, lamps, undercarriage and silhouette are below the visual target |
| MR11 | High, MR08 | PASS WITH LIMITATIONS | All ten supplied previews played in Edge. Gameplay exercised both gaits, an airborne jump, a touch slide and collision animation. Full foot contacts, stumble and recovery visuals, powered jump coverage and physical device checks remain open. [Browser run](output/rail-recovery/medina-base/browser-play-final.log) |
| MR12 | High, MR08–11 | NOT STARTED | Implement and verify budgeted collection, dust, impact, speed and power effects plus the reference HUD treatment |
| MR13 | High, MR08–10 | FAILED — REVISION REQUIRED | Directional sun and material response work. The reference's light separation, metal highlights, fabric and atmospheric contrast remain open |
| MR14 | Critical, MR04–06 | BLOCKED | ADB reported no connected devices. Physical Android acceptance requires representative performance tiers |
| MR15 | High, published 6.3.0 | PASS — VERIFIED | The 6.3.0 public manifest, game bundle, signed APK hash and auth guard were reverified at that release; subsequent publications are tracked separately |
| MR16 | Critical, MR04–14 | FAILED — REVISION REQUIRED | The slice needs art, animation, cold-load and physical-device acceptance before city expansion and the next release |
| MR17 | High, Moroccan Rail Runner scene | PASS — VERIFIED | Dusk palette, lower fill/exposure and two broad warm facade spots verified in gameplay; 5/5 Medina tests pass; 5,502-unit run reached 119 coins with p95 16.9 ms on Vega 8; R2 bundle SHA `0ec33cc2…` verified live. The refreshed resource manifest was subsequently included in 6.3.2 |
| MR18 | Critical, MR17 | PASS — VERIFIED | Published 6.3.2/code 31. APK SHA `30ce2671…` archived and live; previous 6.3.1 APK preserved; matching signer and exact 181-file manifest verified; main Worker deployed; live version/health, 64-byte range, 401 API guard, Runner route and bundle hash checked. Physical Android upgrade remains untested |
| MR19 | Critical, MR17–18 | IN PROGRESS | Brighter lighting, pooled hot-path results, recycled BatchedMesh instances and 6.3.3/code 32 are published and live-verified. Frame-time and physical-device gates remain open. The requested Rabat map is not included because the Hyper3D account listing returned 401; no liked assets could be inspected |
| MR20 | High, MR19 | PASS WITH LIMITATIONS | Audited the real vanilla Three.js loop, removed identified recurring app-level allocations, prewarmed the authored runner before selection, tightened Medina far clipping, rebuilt and verified keyboard lane/jump gameplay. Physical-device and GC profiling remain untested |
| MR21 | High, MR20 | IN PROGRESS | Share the selectable City Runner model assets and compatible motion in Moroccan Rail Runner; use the official coin model and pickup sample; correct magnetic collection range; improve Medina color/light separation; smooth the arcade launch transition. See the current audit and acceptance gates below |
| MR22 | Critical, MR21 | NOT STARTED | Publish only after MR21 builds and runtime checks pass; reconcile the resource manifest, Android version/APK and Worker metadata; upload and live-verify exact R2 resources and release artifacts. Physical Android acceptance remains a separate gate |

**Verified progress** is 5 of 22 tracked requirements, or 22.73%, under the stricter acceptance definitions. Six tasks have sampled passes with limitations, three are active, one is blocked, four require revision and three are unstarted.

## MR17 — Dusk lighting pass (2026-11-10)

1. Make the Medina gameplay scene slightly darker without changing the existing
   emerald/gold interface or obscuring obstacles.
2. Add broad, warm facade spotlights with no extra shadow maps; keep the added
   light count small for mobile rendering.
3. Rebuild the Moroccan Rail Runner bundle, verify the live local gameplay scene
   and frame timing, then upload through the authenticated `game11-downloads`
   R2 publication workflow. Confirm the deployed game asset is the rebuilt bundle.
4. Refresh the source resource manifest so a future Android package can pin the
   new bundle hash; this task does not build or publish a new APK.

Acceptance passed: the observable before/after renders are saved under
`output/playwright/`; `build:moroccan-rail` succeeded; the 181-file resource
manifest matches the built bundle; the local course run reached 5,502 units
with 119 coins and no JavaScript errors or failed game-asset responses; pause remained stable; and
the public R2 bundle hash and byte-range response were verified. The app Worker
dry-run is packaging evidence only; the public game asset path is served from R2
through `game11-downloads`. Existing Android installs remain pinned to their APK
manifest. Physical Android lighting/performance remained outside this task;
the separate 6.3.2 APK publication is tracked under MR18.

## MR18 — Android release publication (2026-11-11)

1. Reconcile 6.3.2/code 31 metadata, pinned resources and APK signing
   continuity with the archived 6.3.1 package.
2. Archive the new APK without replacing the prior rollback copy; upload it
   to `game11-releases/downloads/game11.apk` using the isolated R2 account.
3. Deploy the main app Worker with variable preservation; keep the existing
   Durable Object binding and migration.
4. Verify public version and health metadata, complete APK hash/size, byte
   ranges, unauthenticated API rejection, and the published Runner route/hash.

Acceptance passed: the 3,038,199-byte APK is version 6.3.2/code 31 with SHA-256
`30ce26714b185fa7d22b272dbef816b1d2d11935604cedfcf883d867152d417`; its signer
matches 6.3.1 and its embedded manifest is the current 181-file,
293,615,131-byte manifest. The R2 download matches the archived APK, `/version.json`
and `/health` report 6.3.2, a 64-byte request returns 206, the rooms API guard
returns 401, and the published Runner index and bundle hash pass. The main
Worker deployment is `37690e3f-2cc5-4547-aafd-49ffe82ccf40`. Physical-device
upgrade and first-install download testing remain outstanding.

## MR19 — Moroccan Rail City rendering/performance audit

### User requirements and boundaries

1. Correct the previous lighting interpretation: preserve/increase scene
   brightness and improve material/texture/environment fidelity toward a
   convincing HDR-lit endless-runner look; do not darken the overall image.
2. Audit and improve fixed-size segment/prop recycling rather than mounting
   and unmounting city chunks during play. Preserve lane movement, collision
   surfaces, course length, pickups, and fixed 60 Hz simulation behavior.
3. Keep shader/material preparation out of gameplay; verify shader variants
   and geometry are prewarmed before controls enable.
4. Consolidate repeated architecture and track draws; retain appropriate LOD
   and camera/horizon culling. Evaluate texture atlas/UV-instance variants
   and KTX2 only where the actual source assets, quality and measured savings
   justify conversion.
5. Remove avoidable allocations from the game/render hot paths. Simulation
   must remain headless and independent of Three.js presentation; update HUD
   only when displayed values change.
6. Measure mobile resolution/material settings and runtime draw calls, triangles,
   CPU/frame timing, memory/load behavior. Validate actual visuals and gameplay,
   not only source patterns or unit tests.
7. Assess a custom vortex shader and mediump/half-float precision against the
   existing game. Intended visual placement is not identified yet; validate
   precision and GPU behavior before adopting it.
8. Assess the request for a new map made from the user's selected assets.
   The existing asset inventory and the meaning of “all liked assets” must be
   reconciled. Hyper3D generation/import is blocked until the map/asset selection
   and any credit/data-sharing use are authorized. The user explicitly requested
   a new Cloudflare release; deployment still requires final release validation.

### Source audit (2026-11-11)

- Runtime: `web/subway-clone-source.js` is the authoritative Moroccan Rail
  Three.js entry point. The repository has no React, R3F, Zustand, or `useForm`
  implementation; those hooks cannot be edited or responsibly introduced into
  this vanilla JavaScript game.
- Visual construction/materials: `web/subway-clone-medina.js` procedurally
  merges static parts per material; the public scene uses a generated Sky/PMREM,
  MeshStandard materials for procedural geometry and existing supplied GLB
  models. `medinaLights()` and scene setup currently control the brighter HDR
  direction. No user-provided image/texture reference was attached.
- World/spawning: `web/subway-clone-world.js` already owns preloaded, instanced
  prefab geometry. It updates instance matrices/counts and frustum/detail-culls
  without per-frame scene-object mounting. It does not currently use a fixed
  segment ring buffer; placement iterates the prebuilt course and up to three
  course cycles. Prefab-part keys determine separate InstancedMesh draw batches.
- Simulation: `web/subway-clone-simulation.js` is already renderer-independent
  and runs at a fixed 60 Hz. Keep its controls and collision calculations intact.
- Existing preparation: `web/subway-clone-source.js` calls `renderer.compileAsync`
  and renders prepared scene variants under the loading screen before input.
- Observable baseline: the supplied public-page diagnostics returned a completed
  low-power-profile sample (deviceMemory 4, DPR 1.2): 134 draw calls, 121 active
  world batches, 405 world instances, 778,893 rendered triangles, reported
  p95 33.3 ms over 140 samples. This is a browser-profile sample, not a physical
  Android measurement.
- Available assets: 18 existing Imperial Medina GLB models (about 40.8 MB),
  including gateway/facade/palm LODs, train, market, terrace, palace, courtyard,
  kasbah, cargo and bridge. Existing app code already uses these; there is no
  verified list of which assets the user means by “liked.”
- The game uses Three.js 0.180.0; local basis transcoder files exist. There is no
  evidence of KTX2-converted project assets or R3F. The root is not a Git repo.

### Implementation and verification checklist

- [x] Raise Medina exposure/environment illumination, retain textured PBR GLBs,
  add exponential fog and capture gameplay. The image is brighter, but no
  external HDR image or texture atlas was introduced.
- [x] Pool contact/pickup result arrays and result records, cache repeated cycle
  IDs, hoist simulation lookup arrays, and drain events in place. The collision
  route/controls remain covered by the existing simulator fixtures.
- [x] Preserve the prebuilt route instead of adding dynamic chunk mounting.
  BatchedMesh now owns three recycled instance slots per visual part/cycle;
  the existing InstancedMesh path remains for unsupported materials/devices.
- [x] Batch compatible material/attribute layouts when WEBGL_multi_draw is
  available and retain explicit LOD/detail and camera culling.
- [x] Disable antialiasing and cap DPR at 1.5 (1.2 in the observed low-power
  profile); keep the prewarm stage ahead of input and expose its program count.
- [x] Publish the user-authorized 6.3.3/code 32 update to the existing Medina
  game. Cloudflare release verification passed; the new Rabat map is not part
  of this release.
- [ ] Reconnect the Hyper3D MCP account or export the user's liked models into
  the workspace, then inspect them before mapping a Rabat route. The list
  request returned HTTP 401; no generation, credits or external asset upload
  were used. The vortex remains omitted as requested.
- [ ] Compare repeatable same-distance/same-quality runs with GPU/memory
  profiling, then test on a physical low-end Android device. The current short
  browser samples are not a complete performance certification.
- [ ] Decide whether to convert materials/atlas/UV variation or KTX2 after
  measuring actual model/material savings. No conversions were made.

### Implementation evidence (2026-11-11)

- Changed sources: `web/subway-clone-world.js`,
  `web/subway-clone-simulation.js`, `web/subway-clone-medina.js`,
  `web/subway-clone-source.js`; regression coverage:
  `server/subway-medina.test.js`.
- Medina tests pass 6/6; the full `npm test` suite passes 169/169. The
  `npm run build:moroccan-rail` build succeeds with the 29-file allowlist.
- A fresh local low-power browser run at DPR 1.2 reached 525 units with 9 coins
  and no collision/control errors. It reports `WEBGL_multi_draw`-enabled
  BatchedMesh mode, 40 draw calls, 35 active world batches, 310 active world
  instances and 545,748 triangles; mean 22.26 ms / p95 33.8 ms over 176
  samples. The gameplay capture is
  `output/playwright/moroccan-rail-optimized-gameplay.png`.
- On a fresh ready-state reload, shader diagnostics reported 15 prepared and 15
  current programs before play; the loaded scene was not compiling an additional
  program after controls became available.
- Earlier low-power sample: 134 draw calls, 121 active world batches, 405
  instances, 778,893 triangles and p95 33.3 ms over 140 samples. The new
  snapshot has fewer active instances and is not a controlled same-state
  comparison. Draw-call/batch counts fell substantially, but frame-time
  improvement is not demonstrated and must not be claimed.
- The game still uses its existing headless 60 Hz simulation and GLB/PBR
  materials. No R3F, React state, Zustand, `useForm`, vortex effect, KTX2
  conversion, Hyper3D generation, Rabat map or physical-device test was
  performed.
- The authorized 6.3.3/code 32 release is live. Main Worker deployment
  `0ae68434-e454-453a-9ee0-fd7ee51a9dea`; manifest 181 files /
  293,636,745 bytes; APK 3,027,449 bytes with SHA-256
  `7a846f99a5b3cf0198cb933ec9077d481aa6802a0c3108ab52920e6cbd5ccf09`.
  All live resources, bundle/APK hashes, byte range and API auth guard passed;
  see `cloudflare/R2_RELEASES.md` and
  `output/release-6.3.3-verified.json`. Physical Android upgrade remains
  untested.

## MR20 — Moroccan Rail City hot-path optimization (2026-11-11)

### Numbered requirements and acceptance

1. Audit scene, route recycling, batching, shader setup, and frame updates.
   Identify any React rerenders and draw-call hotspots from actual source and
   runtime evidence; do not introduce React, R3F, Zustand, or a new framework.
2. Keep the prebuilt route, lane controls, fixed-step simulation, collisions,
   pickups, and current mobile DPR/antialias policy behaviorally unchanged.
3. Remove avoidable recurring JavaScript allocations from the game frame path,
   including per-frame presentation-state objects, HUD temporary arrays, and
   rolling performance-sample shifts.
4. Preserve shader prewarming, three-cycle visual recycling, batching/fallback,
   culling, and the camera/fog relationship. Do not trade away the supplied
   PBR city materials or route visibility without measured, reviewed evidence.
5. Rebuild from source and run the focused gameplay/regression checks. Report
   source changes and the actual scope of performance evidence; do not publish
   a Cloudflare or Android release under this task.

### Initial audit — before edits

- Runtime/source architecture: vanilla Three.js in
  `web/subway-clone-source.js`, `web/subway-clone-world.js`,
  `web/subway-clone-medina.js`, `web/subway-clone-medina-hero.js`, and
  `web/subway-clone-medina-effects.js`; simulation is isolated in
  `web/subway-clone-simulation.js`. No React, R3F, Zustand, `useFrame`, or
  React-state update path exists.
- The source already has a prebuilt course, three recycled visual-cycle slots,
  instanced pickups, a `BatchedMesh` path when Three.js reports multi-draw
  support, an `InstancedMesh` fallback, distance/frustum culling, exponential
  Medina fog, DPR cap, antialias disabled, and `renderer.compileAsync` plus a
  pre-input render pass.
- Source-level remaining recurring allocations: `jake.update` receives a new
  options object every frame; the Medina guard creates another options object
  per visible frame; power HUD `filter`/`map`/temporary arrays run per frame;
  performance samples use `Array.push` and repeated `shift` after capacity.
- The shared local browser page is a low-power-profile sample (device memory 4,
  DPR 1.2) at a paused distance of 5,552.5. Its old loaded bundle reports 134
  draw calls and 122 batches, but its diagnostics omit fields present in the
  current source, so this is not accepted as a fresh-build baseline. A fresh
  source build/runtime check is required.
- `web/subway-clone-world.js` and `web/subway-clone-medina.js` are batching and
  scene construction surfaces; `web/subway-clone-source.js` and
  `web/subway-clone-medina-effects.js` contain the identified hot-loop
  allocations. No shader compile, route spawn, or architecture mount occurs
  from React during gameplay because there is no React runtime.

### Implementation and fresh verification

- [x] Reuse presentation-state objects for the player and guard, update numeric
  and power HUD text only when displayed values change, and record frame times
  in a fixed-size typed-array ring buffer rather than pushing/shifting arrays.
- [x] Compile/render the asynchronously loaded authored runner in a temporary
  scene before enabling its selection. A fresh low-power browser run reported
  18 prepared / 18 current programs before play and still 18 / 18 while playing.
- [x] Tighten the Medina camera far plane to 850 while its visual-ahead limit is
  720; non-Medina routes retain the 1,100 far plane. Existing exponential fog,
  BatchedMesh/InstancedMesh paths, 3-cycle reuse, PBR assets and lane/collision
  simulation remain.
- [x] `npm run build:moroccan-rail` succeeded; `npm test` passed 169/169; focused
  Medina tests passed 6/6. A fresh local low-power browser run at DPR 1 reached
  distance 486, collected 8 coins, switched keyboard lanes in both directions,
  and jumped the first center barrier. It reported 35 world batches, 42 draw
  calls, 18/18 shader programs, mean 19.62 ms and p95 33.4 ms over 182 frames.
- This is one browser-profile run, not a controlled before/after test or
  physical low-end Android measurement. The app-owned recurring objects/arrays
  identified in the audit were removed, but a GC/allocation profiler was not
  run and this is not a claim that browser/Three.js internals allocate zero.
  The local browser's earlier 134 draw-call snapshot used a stale bundle and is
  not a valid comparison. Material atlasing/KTX2 and PBR downgrades were not
  made; shader/fidelity/performance tradeoffs need measured review.
- The source bundle is rebuilt locally; no resource manifest, APK, Cloudflare
  upload or deployment was changed by MR20.

## MR21 — Shared runner presentation and launch polish

### Numbered requirements and acceptance

1. Audit City Runner and Moroccan Rail Runner character loaders, simulation and
   asset packaging. Reuse the same selectable GLB assets and motion logic in both
   games; do not copy large model files into a second package or add the excluded
   Son of Medina character.
2. Replace Rail City's generated coin appearance and synthesized coin pickup
   with the existing crowned official coin GLB and the same pickup sample used by
   City Runner. Make the active magnet collect coins across a documented wider
   longitudinal range while preserving ordinary pickup, collision and free-play
   wallet behavior.
3. Improve Medina's realistic texture readability and color separation with
   controlled layered lighting informed by City Runner's light stack. Do not
   darken the overall image, flatten materials, or claim a physical-device FPS
   gain without measurement.
4. Animate arcade dialog entry and fade the loading cover when the iframe signals
   ready. Keep loading/error/retry states reliable and honor reduced-motion
   preferences; do not replace the game-card DOM during launch.
5. Rebuild, run focused magnet/character tests and the existing full project test
   suite, then inspect an actual local game session for controls, coin pickup,
   character appearance, launch transition, console errors and render metrics.
   Record desktop/browser evidence separately from physical Android evidence.
6. Publish only after the above gates pass, with resource and Android release
   metadata aligned and exact live hashes checked. This is a separate MR22 gate.

### Initial audit — before edits

- The project is vanilla Three.js, not React/R3F/Zustand. The Rail City app frame
  uses fixed-step simulation plus preallocated render instances; the dashboard
  uses one delegated launch handler. There is no per-frame React card rerender.
- City Runner's canonical selectable models are `rigged-pete` (supplied
  100-joint skin with Run/Jump/Idle/Slide) and `moroccan-red` (static mesh with
  the existing runtime auto-rig). `moroccan-teal` is intentionally excluded.
  `runner-characters-source.js` can load from an asset base, so Rail City can
  reference the existing `/games/subway-runner/assets/` files without a second
  copy.
- Rail City currently uses a separately modeled courier; it already has an
  optional authored Medina runner. Its public build allowlist currently omits
  City Runner's coin files. The seven-mesh official GLB and `coin-pickup.mp3`
  exist in the Runner asset folder.
- `stepSubway` gates all pickups by the ordinary close-Z window before the
  magnet's cross-lane/height check, preventing attraction from a useful range.
  City Runner's comparison uses local directional/hemisphere lighting and
  texture atlases; Rail City already has warm spotlights and PBR textures, so
  edits must improve hue/contrast rather than raise exposure or replace assets.
- Arcade launch is delegated in `app.js`; `Arcade.open()` creates the dialog and
  loading cover in `arcade.js`. The ready message hides that cover immediately,
  which can reveal the iframe in one abrupt frame. This is the transition surface;
  board-card motion is unrelated.
- The source version is 6.3.3/code 32, with an existing verified release and
  signing certificate. No source, manifest, APK or remote deployment has yet
  changed for MR21.

### Implementation and verification

- [ ] Share exact selectable Runner assets and animation-compatible actor
  updates with Rail City; verify both supported model IDs and clip/rig paths.
- [ ] Use the official coin model/sample, correct magnet range, and confirm
  pickup still does not affect an account wallet.
- [ ] Refine light color balance and show a fresh local gameplay render.
- [ ] Fade dialog/loading transitions, including reduced-motion and failure
  behavior.
- [ ] Rebuild and run focused tests, `npm test`, and local browser gameplay; record
  exact results and physical-device limitations.
- [ ] Reconcile and publish through the MR22 release gate only after MR21 passes.
