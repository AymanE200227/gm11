# Separate Subway Surfers clone — local review, 2026-11-03

Current animation/contact correction: see SUBWAY_ANIMATION_CONTACT_FIX.md and
output/subway-contact/verification.json. The initial local results below remain
historical; the user's train/animation report exposed cases those tests missed.

User target: a NEW game named «نسخة صبواي سيرفرز», based on the actual supplied
Subway Surfers artifact rather than another Moroccan Runner approximation.
Preserve Moroccan Runner, Arena, Gladihoppers, account data and all existing modes.

Target: C:/Users/ayman/OneDrive/Documents/games for our project/com.kiloo.subwaysurf_3.70.2.apk
Never modify the supplied package. Analysis/extraction stay isolated under output/.

| ID | Requirement and acceptance | Status |
| --- | --- | --- |
| C01 | Verify package/version/hash; actual REA artifact/Android evidence; identify Unity runtime and source-recovery boundaries | PASS — package 3.70.2 / 96750, immutable APK hash and two actual REA records below |
| C02 | Extract actual city geometry, materials, textures, characters, animation and game configuration; retain provenance | PASS — six city exports retained; three cities, native Jake, themed guard/dog, hoverboard, effects and clips integrated locally |
| C03 | Render the extracted environment with correct scale, textures and gameplay camera; inspect actual output | PASS for scoped reconstruction — inspected real browser captures; original Unity shader/bend parity remains FAIL |
| C04 | Playable movement, jump/roll/roof collision, guard, coins/powers, start/pause/retry with mobile input; distinguish recovered tuning vs authored logic | PASS for implemented core — unit, production input, fixture and screenshot evidence below; complete original-game parity remains FAIL |
| C05a | Separate Arabic local catalog entry, iframe lifecycle, resource manifest; preserve old games and wallet | PASS — four local entries, actual app/CDP touch, iframe removed, wallet 100 to 100, no paid POSTs; separate 870-file local manifest |
| C05b | Public/cloud/native availability of this new game | BLOCKED — extracted asset redistribution rights not established; local-only entry and upload guard; no public pack/APK update advertised |
| C06a | Gameplay/regression/performance/build evidence; update audit | PASS for bounded local checks — see logs and explicit limits below |
| C06b | Physical Android/low-end performance and full commercial-game acceptance | NOT TESTED — no physical device/emulator or complete original-feature acceptance |

Tools/resources: existing REA CLI 6.5.0, existing JADX bridge if supported, and
CelianF/subway-assets-renderer (isolated clone, commit
aab279eb9f5e88af9a91506f9d53af371fbf3fbe). Its AGPL-3.0 viewer is an analysis tool;
AssetRipper is GPL-3.0. Do not silently incorporate those source modules into the
existing application under different licensing. Extracted game assets remain
SYBO's, supplied here by the user; local inspection is not proof of public
redistribution rights. No production upload is authorized by this checklist.

The earlier johnzieman Unity checkout is only a limited sample and is not the
target artifact. Decompilation of an Android Java wrapper does not recover Unity
IL2CPP C# gameplay source. Clearly report any engine/runtime blocker and any
remaining animation/behavior gap instead of presenting an asset viewer as a game.

## Exact source evidence

- APK SHA-256: c644822201c5c4590d8793803d3263dd339b5307a3bf0f6bae803fa8b2318ca3;
  269,309,250 bytes. Original in Documents was not modified or executed.
- `output/subway-original-rea-artifact.json`: REA inspect-artifact,
  ev_7d8ecea49f205f96d4b8415d23335a1c8799347e624b135cd0ddc32ccda401af.
- `output/subway-original-rea-android.json`: REA inspect-android-package,
  ev_9b853220d1eb61328b9db523329df6f6c8d0f94c1afcdc7a5ead070e6a7b29cf;
  package com.kiloo.subwaysurf, 3.70.2, code 96750, 39,749 Android classes.
- Self-contained AssetRipper exporter from the converter's official v1.2.0
  Windows release; downloaded archive SHA verified against release metadata:
  6b19d49ce47fa4f9455fe78d953647d5c695feb472082ed0851b0efa3013da5d.
  Installer not launched. `output/subway-original/extract.log` records success.
- Native CharacterMotorConfig: lane width 20; lane change .27s; gravity -200;
  jump height 20; roll .6s; dive velocity -90. Native Run camera: FOV 68,
  offset [0,33,-33], lane bias .75. Bind-space corrections retain original rigs:
  Jake 26 deform bones, guard 18, dog 19; no procedural replacement characters.
- Original clips include Run, jump, roll, h_run, Jetpack_forward and native
  guard/dog run/jump/catch clips. Native themed meshes/materials are resolved
  through Sydney/Transylvania/MexicoCity Config assets, not dummy UI materials.

## Implemented files and boundaries

- `web/subway-clone-{source,assets,world,simulation,chasers}.js`: independent
  Three.js runtime, native skin/clip reconstruction, native material conversion,
  shared-resource instanced scenery/pickups, fixed-step simulation and lifecycle.
- `web/games/subway-surfers-clone/`: index, CSS, built game.js, actual gameplay
  preview, three city data sets, character/guard/dog/board assets and Ogg effects.
  `assets/ORIGIN.json` retains provenance. Other extracted cities stay in output.
- `web/arcade.js`: separate «نسخة صبواي سيرفرز» tile on localhost/127.0.0.1 only;
  existing three games untouched. No new server room kind or economy path.
- `package.json`: build:subway-clone using installed esbuild/Three.js.
- `scripts/asset-manifest.mjs --local-review`: writes a separate manifest under
  output/subway-original; does not replace the production pinned pack with local
  SYBO assets. New game currently 870 files / about 80.3 MB, no file above 25 MiB,
  and all names satisfy the native ResourceFiles path contract. Regenerate after
  later asset edits. `publish-arcade.mjs` explicitly refuses this local game.
- `server/static.js`, `MainActivity.java`: Ogg MIME; static bytes/range behavior
  preserved. `app/build.gradle`, `web/.assetsignore`: build-only new modules
  excluded from thin APK/static app assets. Android compile succeeded; it is not
  evidence that this local game is in the publicly downloadable APK.
- `server/subway-clone.test.js`, `server/static.test.js`: meaningful regression
  cases for movement limits, roof/front/ramp distinction, roll/dive, shoes,
  protection, guard stumbles, one-time coins, multiplier conservation, pause,
  flight/landing, catalog boundaries and audio serving.

The browser runtime is newly implemented, not recovered original IL2CPP method
bodies. AssetRipper C# exports are stubs/type information. Course data comes from
the isolated converter's build-time layout generator, then Game11 rejects sealed
three-lane walls and reserves an opening reaction zone. Speed acceleration,
power durations/flight altitude, pickup placement and moving-train travel are
authored reconstruction rules. They are not claimed identical to SYBO code.
The AGPL layout/conversion modules are build-time tools; none is imported by the
browser game. Original models/textures/audio still have their original ownership.

## Fresh verification and observed defects fixed

- `output/subway-original/regression-final.log`: 148/148 full tests passed.
  `scoped-final-tests.log`: 14/14 affected tests rerun after final flight/camera
  adjustment. `android-build.log`: assembleDebug BUILD SUCCESSFUL; existing
  Gradle/deprecated Java API warnings remain. No release/version bump/deployment.
- `output/playwright/subway-production.log`: actual production bundle, keyboard
  right/left/jump/roll/board, pause freezes distance, three cities, portrait
  430x850 and landscape 900x430, no overflow, no page errors or bad responses.
- `subway-app.log` / `subway-app-final.log`: isolated server/database on 3112,
  real parent dialog, native CDP touch left/up/down, all four catalog entries,
  iframe removal, wallet 100 -> 100 and zero paid-room/award requests.
- `subway-fixtures.log`: output-only QA bundle (no mutation API in shipped game),
  all four collectible powers, actual roof landing at y=29.122, hoverboard
  clearing one obstacle, zero completely sealed ground lanes in sampled Sydney
  course. Twenty-second moving-scene sample: 18.18ms mean / 18.5ms p95,
  final 71 draw calls / 47,423 triangles. Desktop browser, not physical-phone proof.
- `subway-final-checks.log`: power timers actually activated, native flight clip,
  mute has zero playing voices, paused renderer stays at frame 81 for 500ms,
  and injected HTTP 503 recovers to ready through the visible retry button.
- `subway-immediate-input.log`: shipped bundle accepts the native CDP swipe
  before touchEnd (lane 1 / x=6.17 while finger remains down; settles at x=20).
  Actual Ogg decoding succeeds: coin .559s, jump .594s, roll .350s, guard 3.465s;
  paused audio has zero playing elements. This is codec/playback evidence, not
  listening or physical-device acceptance. `subway-flight-clear.log` verifies
  native Jetpack_forward pose, flight above the scenery and guard hidden in air.
- `output/subway-original/verification.json` reconciles the fresh browser/test
  records, actual bundle inputs, final local-pack hashes/native path compatibility,
  and unchanged original APK hash. It explicitly records no production update.
- Inspected actual captures: subway-final-Sydney.png, -Transylvania.png,
  -board.png, -jump.png, -roll.png, -landscape.png; subway-fixture-roof.png,
  subway-final-flight-clear.png and subway-final-gradient-*.png.
- Fixed real development failures: missing nested guard/animation export paths;
  source bind-space/vertical animation root motion; accidental train-front
  auto-climb; additive light black quads; unavoidable train walls; reused roll
  action starting mid-cycle; partial world exposed during city replacement;
  hidden city selector during pause; multiplier removing earned points; menu
  GPU churn; flight camera/ceiling obstruction. Earlier failing logs are retained
  as development history and do not establish final acceptance.

## Exact remaining checklist

1. FAIL: complete original-game parity. Inspect/reconstruct actual native route
   generation, shader bending/effects and full behavior rather than equating this
   independent core with the original executable.
2. FAIL: full original character/board wardrobe, missions, keys, events, complete
   power presentation, original intro/menu/results/catch choreography, and music
   catalog. No fake store, ads, purchases or cloud-save services were added.
3. NOT TESTED: long sessions, physical Android touch/audio, low-end GPU/thermal
   behavior and aural quality on a real phone. Browser emulation is bounded proof.
4. BLOCKED: establish distribution rights/authorized original or replacement
   assets before a public pack; then separately authorize release, rebuild the
   final pinned manifest/APK and verify real R2/Worker/download behavior.
5. Preserve all older PROJECT_AUDIT Q01/Q02/Q05/Q06/Q07/Q08 outstanding work;
   this separate game does not resolve Moroccan Runner/Arena/Unity internals.

Local review: http://localhost:3111/ -> تدريب مجاني -> نسخة صبواي سيرفرز;
direct http://127.0.0.1:3113/games/subway-surfers-clone/index.html.
