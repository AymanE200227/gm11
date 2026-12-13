# Gameplay Quality Pass

The sections below are historical verification records. Current outstanding
requirements and the 6.2 implementation evidence are tracked in PROJECT_AUDIT.md
and IMPLEMENTATION_6_2.md. They do not establish full visual acceptance or a
physical low-end-phone performance pass.

Local app: http://localhost:3111/
This pass is not a new published Worker/APK release.

## Fixed And Tested

### Runner

- Locked the imported run/strafe clips' hip X/Z to the character bind pose,
  preserving vertical motion. The original running clip travels approximately
  three metres each loop; combining that motion with physics caused snapping.
- Shared lane spacing, narrowed matching visual/collision widths, and adjusted
  camera follow. A portrait test checks the character stays inside the viewport.
- Generated a four-region facade/train/paving atlas. Instanced city geometry,
  sleepers, decoration and coins share geometry/materials. Obstacles are reused.
- Added existing left/right strafe clips from the cloned prototype, crossfades,
  pointer-down controls, early swipe recognition, cancellation and key-repeat
  protection. Bar colliders now require crouching rather than permitting a
  standing character underneath.
- Auto/Low/High settings pass through the arcade URL without account credentials.
  Low caps DPR at one, uses a 512-pixel atlas and omits optional decoration. Auto
  reduces DPR under sustained slow frames; High retains its selected cap.
- Removed persistent drawing-buffer preservation from the full-screen renderer.
  QA has an explicit synchronous pixel-read function, not a permanent GPU cost.
- The lobby image is a capture of actual gameplay, not generated concept art.

Browser evidence: 119 samples over about 230 metres; stable hip X/Z; character
inside the portrait viewport; at most 31 draw calls, 12 geometries and four
textures in that run. Economy-mode run: 115 samples, about 233 metres, at most
27 draw calls and ten geometries. Both verify pause/resume, jump, slide and
nonblank pixels. These are desktop browser measurements, not phone FPS claims.

### Space Deduction

- Pointer and keyboard holding repeat movement; release/cancel/blur stop it.
  Movement cooldown starts after the server acknowledgement to avoid jitter
  causing valid held input to be rejected as too fast.
- Self movement has visual prediction only; server coordinates/roles remain
  authoritative. Hidden players do not interpolate from stale positions when
  reappearing. Visibility restrictions are preserved, with darkened unseen
  floor areas explaining occlusion.
- Closer camera, generated deck material, readable compact player labels,
  overlaid directional pad, and a distinct schematic map instead of zooming
  the entire gameplay view out. Character interpolation is time-based.
- Meeting UI shows cooldown/proximity state. Actual hold movement, release,
  keyboard input, meeting, voting and resumed play pass browser tests.
- A player who leaves an ongoing ship round can enter another game; the old
  participation, fees and role restrictions remain intact. Unit test added.

### Shop And Table Games

- Generated a collection banner, made deck/carpet grids roomier, and added
  drag/zoom OrbitControls to the existing on-demand 3D preview.
- Verified actual gem purchase, ownership, equipment, saved preferences,
  preview rotation, live skin switching and unchanged match versions.
- Card restoration now happens after scroll restoration. Board moves use
  captured piece positions; XO has a bounded mark-entry animation.
- Real Ronda, Carta, draughts and XO moves pass at 320, 390 and 1024 pixels.
  Suit-seven selection is included in the browser fixture rather than skipped.

### Gladihoppers

- Desktop loading and interactive training confirmed.
- Fixed an obsolete Unity mobile-warning gate hidden beneath the loader.
  Startup now checks WebGL/WebAssembly capabilities; no security policy was
  widened and the original build's compatibility checks still run afterward.
- Added coarse-pointer movement/attack pads routed to the original keyboard
  controls, plus touch-to-mouse UI compatibility. Native pointer cancellation
  releases held keys. Held-touch mobile-emulation advances the tutorial and
  visibly acknowledges movement with its green completion marker. Zero-duration
  synthetic taps were not treated as sufficient proof of Unity UI interaction.
- The provided game is a compiled Unity 2019 build, not an editable Unity
  project. Engine-loop, graphics-extension, blocked analytics and sensor
  warnings remain in its console. No claim of a completed campaign test,
  re-authored game art or internal Unity draw-call optimization is made.

## Verification And Limits

- 86 backend tests pass, including the real FBX root-motion regression test.
- Android debug assembly and Cloudflare deployment dry-run pass.
- Main data backed up under `output/data-before-gameplay61` before restart.
- Browser fixtures/evidence are in `output/playwright/runner61-*`, `ship61-*`,
  `gladi61-*`, `shop61-home.png`, and the existing cosmetics/material fixtures.
- Physical low-end Android/iOS profiling remains outstanding. Neither zero lag
  nor a universal high-FPS guarantee is claimed.
- The generated atlas is resolution-capped and reused, but has not been encoded
  to ASTC/PVRTC/KTX2. No encoder is installed here. Web GPU-compressed textures
  need a supported-format/transcoding path, not a universal native-format flag.

Primary references used alongside the installed Three.js code:
https://threejs.org/docs/pages/InstancedMesh.html
https://threejs.org/docs/pages/KTX2Loader.html
https://docs.unity3d.com/Manual/webgl-texture-compression.html
The supplied GameDev.net URL returned 404 during inspection.
