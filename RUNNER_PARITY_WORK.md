# Runner reference reconstruction — 2026-10-30

Implements the clarified request: guard pursuit, complete run loop, obstacles,
powerups including jumping shoes, camera/physics/environment and Moroccan art.
Extends PROJECT_AUDIT Q01–Q06/Q08. No claim of original commercial source/assets
or exact undisclosed numerical constants. Existing competitive chase/race rules,
accounts, wallets, characters and original assets must remain available.

| ID | Implementation / observable acceptance | Status |
| --- | --- | --- |
| P01 / Q11 | Read current REA workflow/README; retain clone provenance, source lines and official reference evidence; distinguish source/runtime/design choices | PASS: reference ledger and actual REA evidence ev_bc8320d5ec55379b4143d763e7041210ae974a687b1d76b9bf842a9769144761; see summary JSON |
| P02 / Q03 | New deterministic free-run state: intro guard, first stumble/recovery, repeat stumble/catch, hard collision, retry; no wallet mutation | PASS for exercised rules; authored capture/stumble animation remains incomplete |
| P03 / Q03,Q04 | Responsive lanes and midair switching, buffered jump, real roll/fast descent, grounded/roof contacts, ramps and moving traffic | PASS in pure tests and rendered roof fixtures; both players clamped to the three-lane road |
| P04 / Q03,Q05 | Actual collectible shoes, magnet, jetpack and x2 with timers, expiry/stacking; board protects one crash and double-tap activates; spring launch | PASS for six real pickup crossings, mechanics, expiry, protection and touch activation; no online power-up migration claimed |
| P05 / Q01,Q06 | Original dimensional Moroccan pickup/accessory art, visible effects, usable HUD/timers/controls; no decorative-only features | PASS for bounded integration and inspected boots/pack/carpet/rider states; comprehensive premium art acceptance NOT TESTED |
| P06 / Q01 | Moroccan minarets, horseshoe arches, market details and banners; composed chase/flight cameras, readable roadway and trains | PASS for integrated geometry/cameras/vehicle materials and inspected captures; full environmental variety/art target remains incomplete |
| P07 / Q06 | Persist real local run records/challenges clearly scoped to free practice; preserve old practice and robot/catcher option | PASS for record idempotence, catalog and preserved mode branches; records are device-local, not account currency/XP |
| P08 / Q02,Q04,Q08 | Actual model/animation transitions, touch gestures, portrait/landscape, bounded resource lifecycle and performance evidence | PASS for exercised browser/fixture matrix and 12 replacement cycles; physical Android and comprehensive natural-motion acceptance NOT TESTED |
| P09 / Q03,Q10 | Full regressions and affected builds; preserve old versioned matches and paid 10+10 settlement; update evidence/audit | PASS: 135 tests, Runner/resources/Android builds, Worker dry run and real two-client race; production deployment NOT PERFORMED |
| P10 / Q01,Q06,Q11 | Full commercial-game asset/feature parity, exact original tuning, events/store/social catalogue | BLOCKED for literal source/asset equivalence; broader feature inventory retained below |

Primary evidence: SYBO Help Center /faq/206-pro-tips/, /faq/209-power-ups/,
/faq/208-hoverboards-their-powers/, /faq/154-boosts/ and the licensed Poki game
page. Unity clone commit e1e7c50e6df080ef648ef7a9071b111ff0f66f29 is a limited
movement/Starter Assets sample, not the commercial game. It has unresolved reuse
rights; no new clone code/art will be copied into production.

Design choices (not recovered SYBO constants): seeded pickup spacing, durations,
jump forces, stumble grace/recovery and difficulty cap are explicit and tested.
New free run uses its own versioned rules. Paid modes retain their established
rules until separately balanced; a single-player guard is not a network player.

Broad parity still includes authored catch/stumble/board/flight animation clips,
complete alternate-biome geometry, shop upgrade durations, headstarts, revives,
word hunts, daily/event catalogue and physical-device acceptance. None may be
silently called implemented by the core run-loop work. Local practice records
cannot masquerade as account coins/XP or authenticated rankings.

Evidence and backups: output/runner69-baseline/, output/playwright/,
output/runner-reference-evidence.json. Local preview remains 3111/3113.

## Implemented and verified — 2026-11-02

The current user clarified that "limit race" means road boundaries, not a time
or distance cap. This stage fixes that and false impacts when standing/landing
on cars, buses, trains or crates. Shared swept-foot contacts distinguish landing
from front/side impacts, retain support while invulnerable, permit jumping from
roofs, and fall to ground after the edge. Legacy V1 dispatch is unchanged. V2
race/pursuit receives the roof fix on both client and server; rules remain the
same 90-second race / two-leg pursuit and 10+10 entry, 20-coin pot.

New free-run rules are V3 Medina, selected by default in free practice. Guard
warning/recovery/catch, six collectible powers, rooftop ramps, moving trains,
independent local scoring/challenges, expiry/protection and input share a single
deterministic run loop. The existing three-life training and robot pursuit remain
selectable. These new powers are NOT enabled in paid multiplayer rooms. Rates,
durations, ramp geometry and difficulty cap are explicit Game11 tuning, not
claimed recovered commercial constants. No account XP or wallet rewards are
invented for free practice.

Rendered tests caught and corrected pelvis translation accumulating during rider
poses, a load-transition facing reversal, portrait edge cropping, obsolete pause
selectors, a ramp/train seam hit, high-speed ramp tolerance and roof mesh/collider
height disagreement. Pete/Red/Classic/Atlas riders each underwent 600 pose updates;
normal run/jump and imported clip transitions remain in use. Board/flight overlays
are procedural IK, not new authored motion capture. All source models/IDs remain.
The guard now samples a bounded 16m route history at its own trailing distance,
rather than floating toward the runner's current height. The final rendered
train fixture confirms both the player's feet and guard support at 3.20m.

Fast touch input now resolves final displacement at pointerup and tracks the
primary pointer. Two full native-CDP gesture runs passed after the change. A
separate release-only DOM contract passed. Earlier gesture trials and the first
release fixture failed; the latter used an out-of-viewport coordinate after
landscape testing and was corrected. No claim about a physical device's event
coalescing behavior is made from these tests.

### Evidence and limits

- output/runner69-verified.json records machine-readable results and bundle hash.
- server/runner-medina.test.js: 18 targeted tests; output/runner69-regression.log:
  135/135 passed. Includes 72 ramp seed/difficulty combinations, roof/front/edge
  distinctions, lane bounds, all pickup crossings, guard rules, deterministic
  30/60/144 Hz stepping and device-local records.
- output/runner69-fixtures-browser.log: actual source, simulation, GLBs and renderer
  through an output-only fixture bundle. No production mutation hook is included.
  Car roof y=1.05m, three lives retained; jump sample y=2.286m. Visible bus/train
  roof tops measured 2.80/3.20m. Fixtures are not authenticated gameplay evidence.
- output/runner69-normal-browser.log: ordinary production bundle collected shoes,
  switched lane midair, descended and activated the carpet. No page/request errors.
- output/runner69-controls-browser.log: four stable riders and rendered V2 car roof.
  output/runner69-lifecycle-browser.log: 12 actor replacements; after warm-up,
  geometry/textures plateau at 83/24 in the fixture. No sustained heap/thermal test.
- output/runner69-touch-browser.log and runner69-touch-repeat-browser.log:
  320x740 portrait, 740x320 pause layout, native CDP gestures and zero page/request
  errors. Final 150-frame low-quality browser samples: median 16.7/17.8ms,
  p95 16.8/18.4ms, maxima 16.8/18.8ms, 85–86 draws, 76 geometries, 22 textures.
  These are short desktop-emulated samples, not physical low-end-device proof.
- output/runner69-online-browser.log: two real authenticated clients on isolated
  localhost:3112; race room 459372, independent tokens [5,5], four acknowledged
  inputs, zero frozen intervals in 15 delayed-poll samples (650ms injected delay),
  no page errors. On leave, balances 100/100 became 90/110, total 200, pot 20.
- output/runner69-lobby-browser.log: authenticated free-practice launch from the
  actual lobby, Classic selected, iframe closed/removed; coins stayed 100/100,
  no paid-room requests and no page errors.
- output/runner69-android-build.log: assembleDebug succeeded. APK validation JSON:
  3,032,066 bytes, embedded manifest matches, no new build-only source leaks.
  Candidate resource pack: 149 files / 232,108,373 bytes, hash
  c439049532028993f2a50a509c6f3589639c285997f1f0ef6b031fbfe944c668.
- output/runner69-cloudflare-dry-run.log: compile/package dry run succeeded with
  existing bindings; no upload/deployment. APK/version metadata is still 6.2.0/28.
  The debug APK is a local validation artifact: its new pack is not on production,
  so it is not advertised as an installable public update.

### Precise implementation files

New: web/runner-medina-simulation.js, web/runner-surfaces.js,
web/runner-practice-records.js, web/runner-powerup-visuals-source.js,
web/runner-medina-details-source.js, web/games/subway-runner/medina.css,
server/runner-medina.test.js.

Modified: web/chase-simulation.js, web/runner-source.js,
web/runner-characters-source.js, web/character-ik-source.js,
web/runner-auto-rig-source.js, web/runner-world-source.js,
web/runner-coins-source.js, web/arcade.js, web/games/subway-runner/index.html,
web/.assetsignore, app/build.gradle, web/games/subway-runner/game.js,
web/assets-manifest.json, THIRD_PARTY.md, PROJECT_AUDIT.md and this checklist.
QA scripts, screenshots and logs are retained in output/; earlier release APKs,
source originals and production data were not overwritten or replaced by QA.

### Exact continuation checklist

1. Inspect complete front/side/gameplay animation cycles, foot contacts at all
   speeds and every power combination. Authored stumble/catch/board/flight clips
   and final high-quality deformation/art acceptance remain incomplete.
2. Extend inhabited medina variety/biomes and vehicle/environment detail; the new
   original batched geometry is not full Subway Surfers asset parity.
3. Implement the retained upgrades, headstarts, revive, word hunts and event
   catalogue as real systems; do not treat these as covered by local challenges.
4. Deliberately balance/version online power-ups if that mode is requested;
   preserve the existing two-player rules and economy while doing so.
5. Physical Android touch/rotation/Back/resource-download/update, sustained load
   and listening checks remain NOT TESTED. Arena and Unity-source blockers from
   PROJECT_AUDIT remain open; no internal Gladihoppers work is claimed here.
6. Before a future authorized release: reconcile versions/code, revalidate final
   pack/APK/signature, upload R2 resources/APK, deploy verified Worker targets,
   then check live resources, hashes, download and authenticated gameplay. This
   stage performed no Cloudflare publication.
