# Runner and Arena 6.1.1

## Skill selection and implementation plan

Requested repositories are retained under `reference/`, outside release packages.

| Repository | Finding | Use in this update |
| --- | --- | --- |
| chasexu168340-rgb/codex-skills | Real-time animation systems, state machines, blend weights, retargeting and network authority | Applied the animation-systems patterns, sharp edges and validation guidance to normalized locomotion blends, constrained arm IK, and server-clock combat poses |
| kangyize/codex-skill-universe | A dashboard for managing installed skills | Inspected; no game runtime or rig solver to integrate |
| zhangrlll/codex-to-2d-sprites | Blender/motion-source to sprite production and visual QA | Inspected rig/rest-pose and cross-action QA guidance; retained real 3D rendering rather than converting gameplay to sprites |
| SamuelAsherRivello/ai-skills-blender | Blender Lab MCP modelling, rigging and export skills | Sparse clone completed after two transfer failures. Rig skill inspected. No Blender Lab MCP or Blender executable is available in this session, so no Blender operations are claimed |
| MeterLong/tripo-skills | Third-party proxy for remote 3D generation and rigging | Inspected; not invoked. Existing private models were not uploaded to that proxy and no credits were spent |
| tachikomared/character-animation-creator-skill | Fixed-cell pixel-art character sprite generation | Inspected; not a skeletal 3D animation system |
| madhavsomani/animation-skills | Remotion/explainer/video production styles | Inspected; not a game character motion source |

Existing MengTo rigged-game-assets and combat-animation guidance, Three.js, Cannon-es, the gameplay QA skill and project publishing workflow remain in use. No new runtime dependency was necessary.

## Motion and rendering contract

- Multiplayer simulation owns positions, jump height, collisions, contact times and rewards. Animation never changes those coordinates.
- The analytic two-bone solver changes rotations only, constrains reach below full extension, and preserves skin weights and bone lengths. Rigged Pete keeps its existing identity and source clips.
- Run/jump/idle/slide weights are damped and normalized. Run cadence is bounded; jump sampling follows physical vertical velocity.
- Crouch bends the pelvis, spine and knees with feet constrained near ground; models without an authored crouch keep the higher jump and hidden slide control.
- Dark Knight and the Atlas Knight outfit are free practice choices. Competitive chase continues to cast Dark Knight as catcher and the selected runner as fugitive. The new outfit reuses the original FBX rig and motion clips, with separate attached shoulder/chest pieces; it is not a newly generated human model.
- Arena pose anticipation, strike and recovery use each weapon's actual server windup/recovery clock. Guards, recoil, capes, dodge compression and KO reaction are presentation only.
- Arena's three cosmetic palettes have equal stats and are validated and synchronized on readiness. Legacy clients that omit a style receive Atlas.
- Shopfronts, warmer windows, market goods and pedestrians use instanced geometry. Buses retain geometry for glass, wheels and trim; headlights use an unlit material. A fixed front fill reveals obstacle detail without a separate light per vehicle.
- Coin sound plays the first audible transient only, up to 0.32 seconds, with a short fade and a three-voice cap. Original audio remains preserved.

## Generated asset provenance

`web/games/subway-runner/assets/medina-shopfronts-v1.png` is a new imagegen atlas: spice shop, restaurant, rug/leather artisan shop and illuminated residential windows. Generated with the built-in tool on 2026-10-26 and copied from `exec-2875ceb7-aaa9-40f2-b761-f43868d3bf59.png`. The prompt requested orthographic square 2x2 facade textures, cedar, zellige, brass, warm interiors, no people/road/text/logos. It is applied to real runtime facade instances; older texture atlases remain available.

## Verification status

This file records implementation intent. Release measurements and observed browser/device checks are added only after they actually pass. Physical low-end phone performance, WAN jitter, battery and competitive balance require additional device testing; no universal zero-lag or AAA-quality claim is made.

## Loading correction found during public review

The first public review exposed slow first loads of the original Dark Knight FBX and two animation FBXs (12,183,312 bytes combined). `scripts/classic-prep-browser.js` now exports the same rig and motions to `classic-runner.glb`: 1,564,320 bytes, 6,221 vertices, 65 bones, Run/Jump clips. The originals remain in the resource archive. Catcher clients load this GLB directly rather than first loading the unrelated Zombie model.

Three atlases also have WebP runtime encodings at quality 0.92 and their original 1254×1254 dimensions: masonry 747,672 bytes, vehicles 423,588 bytes, shopfronts 763,026 bytes. Original PNGs remain preserved. Runtime facade composition is unchanged. Android's resource interceptor and the R2 Worker explicitly serve WebP as `image/webp`.

Observed locally: 110 automated tests passed; real two-client Arena/chase/race readiness, damage/movement and settlement passed; touch movement+block hold/release passed; rigged run/jump/crouch and Dark Knight jump/no-slide checks passed. The decoded supplied pickup clip is 5.06775 seconds; the actual Web Audio source starts at 0.039208 seconds, plays 0.32 seconds, and releases its voice afterwards. Short desktop Arena samples measured median frames of 16.7–18 ms, p95 17–18.2 ms, at 41 draw calls. These samples are not a physical-phone performance guarantee.

## Published and checked

- App Worker: `6de13e21-0b27-4dfd-8251-284224d021e3`, existing `GAME11` binding and `game11-v1` migration unchanged.
- Download Worker: `fa74354a-5c9d-4409-a98b-f20aafa7a81c`, existing `game11-releases` bucket.
- APK: version 6.1.1/code 27, 3,031,691 bytes, SHA-256 `6615d1302a2166928b08b672d9b63fab560701b2ed31d133f4f58fc5cfe4774d`. Signature v2 verified, same signer as 6.0.
- Resources: 148 files, 232,059,648 bytes, manifest `5e7c267b9f90bcaf9cbc0bfa58ddbc24d831f3039b4f1a7ceab144375bd03992`.
- Public verification checked every resource's availability/size and the runtime bundle, GLB, shop texture and APK hashes. The APK was verified through resumable ranges after full-body transfers timed out on the test connection; full single-connection delivery was not established in that run. Range responses and the unauthenticated-room guard passed. See `output/release67-verified.json` and `output/verify-release67.mjs`.
- Public Runner and Arena launched and passed the state/cast/style checks. The first main-page attempts encountered transport/disconnection errors; a later fresh login-interface check passed with no JavaScript errors. Evidence: `output/playwright/runner67-public.png`, `arena67-public.png`, `app67-public.png`, and the corresponding scripts.
- A coherent local SQLite snapshot is under `output/data-before-release67/`. Before/after the local server restart, 30 users and 41 rooms remained present. No public data reset or schema migration was performed.
