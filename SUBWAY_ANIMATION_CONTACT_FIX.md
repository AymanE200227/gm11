# Subway clone animation, jumping and train contact — 2026-11-03

Scope: user's reported running/jumping defects and hits while standing on a
train in the separate Subway clone. Treat “measures” as visible character/vehicle
dimensions and their collision envelopes. Preserve original assets and old games.

| ID | Requirement / observable acceptance | Status |
| --- | --- | --- |
| A01 | Reproduce running deformation/bobbing; identify correct native run clips and bind-space; smooth complete run cycles without per-frame whole-body foot snapping | PASS for inspected browser cycles — actual controller clips, normalized rotations, constant contact calibration; see metrics |
| A02 | Jump/takeoff/apex/descent/landing animation follows physics; falling off roofs does not start an arbitrary midair flip; shoes and roll transitions stay coherent | PASS for bounded checks — explicit grounded/ascent/fall/landing states, upright native jump, actual touch and roof jump/landing; full phone acceptance NOT TESTED |
| A03 | Landing on and traversing real static/moving multi-car train roofs does not cause false front hits; genuine ground/front/side impacts still register | PASS — 8,892 controlled traversals over 247 native placements, zero false hits/unsupported frames; live browser cases and front/wide-gap/obstruction controls |
| A04 | Use verified native/world dimensions and consistent visible/simulation bounds; no hidden bounding-box corners or roof attachments cause phantom contact | PASS for scoped geometry/physics tests — indexed drawn vertices, dense roof samples, bounded couplings, same-carrier adhesion; authored models unchanged |
| A05 | Meaningful regression fixtures and actual rendered/mobile-input evidence; rebuild local bundle, keep preview alive, update project audit; no cloud publication | PASS locally — 162 tests, bundle and syntax checks, actual browser inputs/captures, verified local delivery; no public update |

Files under investigation: subway-clone-assets.js, subway-clone-simulation.js,
subway-clone-world.js, subway-clone-source.js; recovered animation/controller and
train collider data; server/subway-clone.test.js. New evidence will be isolated in
output/subway-contact/ and output/playwright/subway-contact-*.

Earlier tests on a single rectangular synthetic roof are insufficient acceptance
for all extracted train geometry. Earlier PASS entries apply only to those tests.

## Confirmed causes and changes

1. The earlier filename-based selection used `Run`/`jump` rather than following
   `Character_Animator_Default.controller`, referenced by Base_Character. Native
   controller mapping is now run_0 / jump_1 / roll_1 / hangtime_1 / landing_0,
   plus h_Grind1 and Jetpack_forward. New clips were sampled from immutable
   recovered .anim files; older extracted clips remain in the data.
2. Native Hermite quaternion samples were not unit rotations (old jump reached
   length .7419; run_0 reached .9067). Normalize before Three.js tracks for Jake,
   guard and dog. Runtime bone rotation error in the sampled run is below 3.1e-8;
   forearm lengths vary by less than 4e-7 native units.
3. Removing the per-frame skinned AABB min-Y shift preserves the authored flight
   phase of the running gait. A constant .74-unit contact calibration comes from
   normalized native grounded/landing samples; no model scaling/replacement.
4. Physics owns grounded state and jump height. Presentation distinguishes
   ascent, fall, landing, roll, board and flight. A roof exit selects hangtime,
   not an arbitrary velocity-sampled flip. Retry resets the animation state.
5. The old sparse profile converted carriage ray misses into ground. A replay
   failed on 53/66 long Sydney train cases. Sample indexed solid geometry at
   roughly one-unit intervals over a transverse foot footprint; keep misses null.
   Bounds use drawn indices, excluding shadow groups and unused shared vertices.
6. Native motor data explicitly specifies StickToGround, SkipHolesLookahead=4,
   SurfaceMaxUpwardsSpeed=75; the APK also has entityType_TrainGapCollider with
   SurfaceKind=2. Reconstruct only short enclosed couplings using that lookahead,
   contact footprint and sampling interval. Robust sampled deck level prevents
   one tall ornament from invalidating a cargo roof's entire gap profile.
   Open train ends and wide gaps remain open.
7. Same-carrier small deck rises and downward roof details preserve support,
   with vertical motion capped at 75 units/s. This is not immunity: road fronts,
   separate/tall obstructions and wide gaps retain failure controls. Contacts
   predict the same next-step moving-train position used by presentation.
8. Native DefaultSpeedConfig confirms 110 -> 220 over 179 seconds; use that
   curve. Preserve lane width20, collider height9, native model/vehicle scale.
   Camera follows the supporting deck with bounded airborne lift, avoiding the
   earlier full-height camera push through tunnel ceilings on rooftop jumps.

## Evidence actually executed

- `output/subway-contact/native-controller.json`, `native-clips.json` and
  `pose-metrics-normalized.json`: recovered source references and sampled poses.
- `baseline.json`, `roof-failures-before.json`: actual earlier roof failure data.
  Intermediate unsuccessful fixes remain in output as history, not acceptance.
- `profiles-final.json`: actual final browser-loaded profiles in all three
  cities; `roof-matrix-verified.json`: 247 feasible native placements, three
  speeds, six start offsets, stationary/moving variants = 8,892 traversals.
  Sydney 2,916; Transylvania 2,988; Mexico City 2,988; zero hits and zero
  unintended unsupported frames. This is simulation replay of browser-loaded
  geometry, not 8,892 manually played browser sessions.
- `regression-scoped.log`: 26/26 affected tests. `full-regression.log`: 162/162
  total, zero failures. Cases include actual native roof fixtures in
  server/fixtures/subway-roofs.json, wide gaps, front impacts, raised obstacles,
  cargo detail transitions, jump/landing, indexed bounds and rotations.
- `gameplay-final.json`: actual rendered run/jump/fall/land cycles, three live
  city traversals; no page errors/missing resources. Earlier late roof jump
  exited the train and landed on the road normally; `roof-land-final.log` is
  the explicit within-deck takeoff/landing case. Inspected the actual captures.
- `walk-off.log`: actual unassisted train-end exit stays in play, loses support
  and switches to upright hangtime_1, without a jump input or an immediate crash.
- `final-live.json`: final normal bundle, no mutation hook; native CDP touch
  lane/jump/roll, upright jump_1 and roll_1, paused distance and frame counts
  unchanged, zero playing audio, no overflow/page errors. Live moving
  Transylvania cargo and Mexico standard/cargo roofs stay grounded and playing
  without shield/powers. Source-only fixture hooks are never shipped.
- Inspected `subway-contact-fixed-run.png`, `-fixed-jump.png`, `-roof-Sydney.png`,
  `-roof-jump-camera.png`, `-roof-land.png`, and live Transylvania/Mexico captures
  under output/playwright/. `verification.json` records final hashes/checks.

## Files changed

- web/subway-clone-assets.js — controller-selected clips, normalized rotations,
  calibrated contact origin, explicit animation state machine; indexed ray data.
- web/subway-clone-geometry.js — reusable indexed contact extraction and rotation
  normalization, both covered by regressions.
- web/subway-clone-simulation.js — grounded/support identity, dense-gap use,
  logical coupling repair, bounded roof adhesion, native speed curve.
- web/subway-clone-world.js — predicted moving contact positions.
- web/subway-clone-source.js — grounded presentation, retry reset, deck-relative
  bounded jump camera, read-only diagnostics; rebuilt games/.../game.js.
- web/subway-clone-chasers.js — normalize recovered guard/dog rotations.
- web/games/subway-surfers-clone/assets/character/character.json and tuning.json
  — verified native clip mapping/data and recovered motor/speed parameters.
- server/subway-contact.test.js; server/fixtures/subway-roofs.json — regression
  tests and sampled native geometry. Existing games, accounts and economy paths
  are not modified. Project audit and local-review resource manifest updated.

## Remaining scope

- NOT TESTED: physical-phone touch/audio, low-end thermal/long sessions and
  hardware-specific frame pacing; desktop emulation does not establish these.
- NOT TESTED: exhaustive collision/occlusion behavior for every decorative
  environment object and full original Unity animation/camera/shader parity.
- Existing separate-clone/platform outstanding work in SUBWAY_CLONE_WORK.md and
  PROJECT_AUDIT.md remains open. No complete-platform or 1:1-original claim.
- Deployment NOT PERFORMED. The current changes are local; Cloudflare and the
  downloadable APK were not updated. Both user preview servers stay running.
