# Initial master-guide adoption audit

Date: 2026-10-26. Scope: the guide's INITIAL ACTION — inspect the workspace and
establish persistent project instructions. This is not a gameplay rebuild or a
new publication. The user's rejection of the current result remains unresolved
by documentation work.

## 1. Traceable initial requirements

| ID | Requirement / acceptance criterion | Status and evidence |
| --- | --- | --- |
| D01 | Read the supplied guide and current global instructions | PASS — supplied guide read in full; its initial documentation scope governs this pass |
| D02 | Discover applicable instructions and root Git state | PASS — no AGENTS.md found at the root/checked ancestor paths; root git status reports no repository; nested repositories inspected independently |
| D03 | Verify architecture, games and deployment boundaries | PASS — package.json, local server/StoreCore, Worker configs, Android Gradle, Runner/Arena source and Gladihoppers loader inspected |
| D04 | Verify asset identities, clips and existing resources | PASS — current catalog read; five GLB JSON chunks inspected; coin/practice/texture assets located |
| D05 | Inventory existing skill candidates without duplicate clones | PASS — local remotes, commit snapshots, working-tree status, purpose and root-license findings recorded below; no new cloning/installing or external generation |
| D06 | Create durable root instructions and carry-forward checklist | PASS — AGENTS.md and this audit created; game-specific constraints, commands, evidence policy and known gaps included |
| D07 | Validate the documentation against project files | PASS — filesystem/source/manifest-reference validation recorded after authoring; no application or generated-release files changed |
| D08 | Rebuild, playtest, accept visual quality or publish a new release | NOT TESTED — outside this initial documentation task; no fresh gameplay/build/deployment claim |

## 2. Verified facts

- Vanilla JS frontend, Node HTTP/SQLite backend and a Cloudflare Workers SQLite
  Durable Object deployment. Android is a Java WebView shell with a pinned,
  pre-login resource downloader, not a Unity app build.
- Runner source is `web/runner-source.js`. Shared chase/race rules are in
  `web/chase-simulation.js`; StoreCore owns network rooms/economy. Free practice,
  optional bot play, pursuit and score-race modes are distinct.
- Original Gladihoppers is a compiled Unity WebGL build. Its touch wrapper is
  editable; its internal Unity physics/animation/scenes are not supplied here.
  `reference/gladihoppers-source` is a portal checkout, not the missing project.
- `web/arena-source.js`/`web/arena-simulation.js` implement a separate Game11 Arena.
  Do not count that as a completed internal Gladihoppers rebuild.
- Installed tools read from package files: Node 22.13.1, Three.js 0.180.0,
  cannon-es 0.20.0, Wrangler 4.151.0 and esbuild 0.28.2. Root package scripts have
  tests and builds, but no lint/typecheck task; esbuild is not a direct root
  package.json dependency despite build scripts invoking it.
- Current source metadata is 6.1.1/code 27. The pinned manifest contains 148 files,
  232,059,648 bytes. `output/release67-verified.json` records the previous live
  verification and APK SHA; it was inspected, not rerun in this documentation pass.

| Character / asset | Direct GLB observation | Meaning |
| --- | --- | --- |
| `player-rigged.glb` / Zombie | One skin, 100 joints, Run/Jump/Idle/Slide | A rig and clips exist; quality across all motion extremes still requires review |
| `classic-runner.glb` / Dark Knight | One skin, 65 joints, Run/Jump | No authored crouch in this file; current higher jump/no-slide contract is explicit |
| `moroccan-boy-red.glb` / Son of Street | No skin or animation clips | Current animation depends on runtime auto-rigging, not a supplied authored rig |
| `moroccan-boy-teal.glb` / Son of Medina | No skin or animation clips | Hidden from selections; original asset retained |
| `coin-ten.glb` | Seven meshes | Official coin geometry exists; no flat-coin substitute is required |

## 3. Candidate comparison and local snapshots

All paths below are relative to `reference/`. These are inspected local snapshots,
not a new upstream maintenance/access check. Their Git status commands returned
no working-tree changes. A root license was not identified where marked
unverified; that is not a conclusion that no license exists anywhere upstream.

| Candidate / directory | Local commit/date | Purpose and fit | License finding / action |
| --- | --- | --- | --- |
| chasexu168340-rgb/codex-skills — `skill-codex-chasexu` | `6e77230`, 2026-05-22 | Skeletal animation, state machines, blends and IK; relevant to rig work | Root license unverified; inspect references before future use; prior guidance use recorded in RUNNER_ARENA_6_1.md |
| kangyize/codex-skill-universe — `skill-universe` | `59ceee2`, 2026-05-12 | Local skill-management dashboard; not a rigging engine | MIT root license; no game integration selected |
| zhangrlll/codex-to-2d-sprites — `skill-2d-sprites` | `e7252c2`, 2026-09-14 | Blender/model-to-sprite workflow; useful only if a 2D asset output is intended | MIT; do not replace the 3D game with sprites implicitly |
| SamuelAsherRivello/ai-skills-blender — `skill-blender` | `7135ccf`, 2026-10-23 | Rig/model/export workflow for official Blender Lab MCP | MIT; sparse checkout exists; no Blender tool exposed and executable not on PATH in this audit |
| MeterLong/tripo-skills — `skill-tripo` | `ce707a6`, 2026-03-04 | Third-party remote model/rig generation proxy | Root license unverified; service not invoked; no private-asset upload or spending authorized by this audit |
| tachikomared/character-animation-creator-skill — `skill-character-animation` | `9ce98df`, 2026-05-09 | Fixed-cell pixel-art sprites | Root license unverified; not a direct 3D hand/limb fix |
| madhavsomani/animation-skills — `skill-animation` | `d2b562d`, 2026-10-25 | Remotion/video/explainer styles | MIT; not a real-time character locomotion source |
| MengTo/Skills — `mengto-skills` | `398cd41`, 2026-10-18 | Game asset/rig/QA, performance and design guidance | MIT; existing relevant guidance retained |
| Shellishack/3d-web-game-dev-skills — `3d-web-game-dev-skills` | `9eae28d`, 2026-06-07 | Models/world/lighting/controllers | MIT; inspected lighting example uses Babylon.js, requiring adaptation for Three.js |
| jerrymakes/codex-game-skills — `codex-game-skills` | `b7f62b8`, 2026-07-05 | Existing game tileset-generation skill | Root license unverified; no new runtime integration |

Also found: root `rea/`, `reference/reverse-engineering-skills/`,
`reference/subway-surfers-unity/`, original extracted card-game assets and other
reference games. Their presence is not proof that their workflows were applied
in this task. No third-party code was added to production during this audit.

## 4. Open quality and engineering checklist

These items preserve the full guide's future implementation scope. Existing code
or historical tests are not relabeled as new acceptance evidence.

| ID | Requirement / affected systems | Current status | Acceptance and next step |
| --- | --- | --- | --- |
| Q01 | Cohesive premium Moroccan Runner, arena, lobby and graphics | FAIL — user does not accept the current visual result | Establish actual game-camera reference views; review architecture/material scale, silhouettes, lighting, variation and UI composition against them; inspect rendered before/after results |
| Q02 | Natural motion and character-specific rigs | NOT TESTED against the new guide's complete standard | Audit all supported characters and extremes, normalized weights, hand pose, foot slip/contacts, landing, crouch envelope, root motion and transitions; prioritize the unrigged Son of Street source and actual deformation quality |
| Q03 | Pursuit role enforcement, race scores/coins, fairness and synchronization | NOT TESTED freshly | Preserve two distinct modes; rerun deterministic, replay, independent-coin, capture/crash, tie, reconnect and settlement tests plus two-client gameplay |
| Q04 | Reliable desktop/mobile controls and multiplayer distinctions | NOT TESTED freshly | Verify hold/release, overlapping buttons, cancellation, swipes, orientation and Back on affected games; no same-device two-human mode was identified in the inspected seat-0 practice input path; do not call bots equivalent |
| Q05 | Official coin, short pickup sound, rich layered ambience and admin soundtrack controls | NOT TESTED freshly | Official GLB, 0.32-second sample logic and admin routes exist; listen to actual overlapping/ducked effects, verify cleanup and meaningful environmental layering; check server authorization |
| Q06 | Free category, premium outfits/shop states, Darija and opponent silhouette readability | NOT TESTED freshly | Confirm no wallet mutations, intended practice cast, real ownership/equip/preview flows and visible red outline/glow from both clients; existing free palettes/outfits are not a complete premium wardrobe |
| Q07 | Original Gladihoppers internal rebuild/animation/physics/multiplayer parity | BLOCKED for source-dependent changes | Supply a suitable editable Unity project or explicitly decide a different scope; continue permitted wrapper/control QA separately; preserve original practice and the Arena distinction |
| Q08 | Low-end-device frame pacing, memory, APK install/update and network resilience | NOT TESTED on physical devices | Define device/quality budgets, collect frame-time/load/memory evidence, verify resource download/resume, actual phone inputs and prolonged sessions; older browser measurements are insufficient |
| Q09 | Character naming conflict | BLOCKED only for identity-changing edits | The guide associates green coloration with “Darknight”; catalog/previous source map green Zombie to `rigged-pete` and designated catcher to `classic`. Preserve current stable IDs until the intended mapping is resolved in a focused character task |
| Q10 | Build/dependency reproducibility and documentation drift | FAIL — gaps identified | Direct esbuild declaration/clean-install build behavior needs a scoped review. README.md, ARCADE.md, GAMEPLAY_QUALITY.md and cloudflare/R2_RELEASES.md contain older version/architecture descriptions; reconcile them without erasing historical evidence |
| Q11 | External-source eligibility and modeling pipeline | BLOCKED for unverified-license code redistribution or unavailable tools | Resolve relevant license terms, verify needed upstream state, connect required modeling tools if that workflow is chosen, and obtain any paid-service/private-upload approval before use |
| Q12 | Future deployment and final acceptance | NOT TESTED / not performed in this task | Publish only with task-applicable authorization, correct account/DO/bucket, completed builds/gameplay review, live file/version/hash checks and explicit remaining limitations |

## 5. Validation and change boundary

Only AGENTS.md and PROJECT_AUDIT.md are authored in this initial pass. Source,
assets, APK, manifest, database, remote state and deployment configuration are
preserved. Documentation validation checks required policy sections, concrete
file links, all seven supplied candidate mappings, the catalog/GLB facts and
release metadata consistency. No new gameplay, visual acceptance, test-suite run,
build or cloud deployment is claimed.

Documentation validation completed successfully with Node: 46 referenced project
paths exist; all npm commands named in AGENTS.md resolve to current package
scripts; 10 policy sections, 8 initial-scope checklist items, 12 outstanding
quality/engineering items and all 7 supplied candidate mappings are present.
Current source version/code, manifest count and the saved prior release-manifest
identity agree. This validates documentation consistency, not gameplay quality.

## 6. Implemented continuation — 2026-10-28

The initial audit above remains historical. IMPLEMENTATION_6_2.md tracks the
actual implementation. Root Git still reports no repository; source and old APK
backups are under output/game68-baseline. QA accounts/database use isolated
output/game68-qa on 3112. The user's preview runs on 3111 with game assets on 3113.
No account/chat migration or production-admin identity change was made.

| Audit / stage | Current status | Fresh implementation / evidence |
| --- | --- | --- |
| Q01 / S05 | FAIL for full premium-art acceptance; PASS for scoped material fixes | Vehicle atlas paint/glass/grille/tyre regions now use separate materials, with visible bus windshield/grille detail. Facade height variation and four Darija shop signs use instanced geometry. Actual captures inspected; buildings/crowds remain repetitive/basic. No new sculpted premium models were generated. |
| Q02 / S01,S02 | PASS for targeted fixes; NOT TESTED for comprehensive natural-motion acceptance | Son of Street has a 22-joint analytic runtime rig with wrists, shoulders, feet, normalized weights and blended actions. Original static GLBs stay untouched; no mocap/Blender export is claimed. All four selectable characters ran/jumped; Red and Zombie crouched without scale changes. Red crouch bounds: top 1.239m, bottom -0.020m; Zombie 1.184m/0.023m. Zombie boot sinking corrected. Shared crouch collider now 1.32m beneath the 1.4m bar. Full-cycle cloth, hand and high-speed foot-slip review remains open. |
| Q03 / S03 | PASS for exercised rules | Simultaneous pursuit crashes now have null leg winner. Up to four sequenced commands can be submitted atomically; malformed batches roll back. Real pursuit room 513118 completed both legs with Classic catchers after each swap, caught results and 110/90 final balances from 100/100. Real race room 350081 acknowledged four gestures and independently collected tokens [5,7]. |
| Q03,Q04 / S04 | PASS for tested clock/input behavior | Loading snapshots could leave prediction several seconds behind already advanced authority, freezing movement between polls. Large offset recovery, monotonic time and 1.5s stale bounds fix that. Latest real two-client test added 650ms polling delay: zero frozen intervals in fifteen samples. Keyboard, real CDP touch swipe/jump/slide, landscape and bot-catcher practice passed. Physical phones remain NOT TESTED. |
| Q04,Q07 / S08 | PASS for wrapper/Arena controls; BLOCKED for Unity internals | Arena tracks key/pointer owners, restores remaining direction/block and releases on cancel/blur. Mixed keyboard/touch and overlapping holds passed. Original Gladihoppers tutorial loaded and accepted touch movement; wrapper now retains keys held by another pointer and ignores unpressed canvas motion. No editable Unity C#/scenes/assets were recovered or internal rebuild claimed. |
| Q05 / S06 | PASS for playback bounds; NOT TESTED for final listening mix | The 5.06775s supplied reel plays only 0.32s from offset 0.039208s. Twenty rapid triggers keep at most three voices. Mute/suspension stop sources, rather than replaying them on resume. Browser check confirmed zero remaining voices, suspension and gesture-based resume. Footstep noise is cached; a single five-node synthetic wind layer runs behind music. Existing admin soundtrack/bot authorization tests pass. Rich recorded ambience/listening review remains open. |
| Q06 / S04,S07 | PASS for tested practice/framing; NOT TESTED for complete premium shop/wardrobe | Four intended practice choices remain, including Classic, excluding Son of Medina. Free practice leaves wallet 100 -> 100, sends no paid-room POST and removes iframe on close. Game-specific hints/free labels added. A red Fresnel rim uses deformed normals without a second skin draw; portrait race framing shows adjacent lanes. Separate rim/framing fixture is not authenticated multiplayer evidence. Shop ownership/equip previews were not re-accepted here. |
| Q08 / S09 | PASS for bounded browser smoke; NOT TESTED on physical low-end phones | Latest 3s, 412x915 desktop-emulated online race sample: median 18.1ms, p95 18.4ms, max 54.3ms, 59 draws, 50 geometries, 24 textures. Earlier loaded runs reached median 35.7ms/p95 53.9ms; universal smoothness is not established. Auto mode now drops shadows after sustained slow DPR1 frames, retaining contact blobs and lights. Long-session/thermal/native update tests remain open. |
| Q09 | BLOCKED for identity-changing work | Stable IDs/names and designated Classic catcher were preserved; no naming inference applied. |
| Q10 / S09 | PASS for scoped build/docs fixes | esbuild 0.28.2 is now an exact direct dev dependency; offline npm-ci dry run passed. README/ARCADE/GAMEPLAY_QUALITY/R2_RELEASES distinguish historical records. Worker health/header share web/version.json. There are no root lint/typecheck tasks; neither is claimed run. Gradle deprecation warnings remain. |
| Q11 | BLOCKED for unavailable modeling services/source-dependent redistribution | Existing MengTo rigged-asset guidance, local animation/IK references, playable-game/Playwright skills and Wrangler guidance informed the work. No paid service, private model upload, Blender export or unverified-license code redistribution occurred. |
| Q12 / S10 | PASS for this corrective release and remote checks | Main Worker d96e68dc-e6b4-44e0-9e1e-5de81cd9cb7d serves 6.2.0/code28; R2 bundles/APK uploaded. All 148 live resources checked, affected bundle hashes match, APK reconstructed via byte ranges matches the local SHA-256, unauthenticated guard returns 401. Public Runner and Arena smoke passed with zero page/request errors. Physical native installation remains NOT TESTED. |

Additional rendered defect: negative RAF deltas after timestamp resets could
drive damping away from its target. A fixture exposed camera Y=21.68m with
player Y=0. Both game loops now clamp deltas to [0,0.05]; corrected fixture camera
was [0,2.201,9.198], player Y=0. This was observed in rendering, not inferred from
a successful build.

### Changed files

- New source: web/runner-auto-rig-source.js, web/game-clock.js, web/held-input.js.
- Rig/gameplay: web/runner-characters-source.js, web/character-ik-source.js,
  web/chase-simulation.js, web/runner-source.js, web/runner-match.js,
  server/store-core.js.
- Graphics/audio/controls/lobby: web/runner-world-source.js,
  web/game-audio-source.js, web/arena-source.js, web/gladi-controls-source.js,
  web/arcade.js, web/app-features.css.
- Tests: server/game-timing-controls.test.js (new),
  server/runner-character.test.js, server/animation.test.js.
- Build/release: package.json, package-lock.json, web/.assetsignore,
  app/build.gradle, web/version.json, web/updates.js, cloudflare/worker.js.
- Generated: web/games/subway-runner/game.js, web/games/game11-arena/game.js,
  web/games/gladihoppers/touch-controls.js, web/assets-manifest.json,
  web/downloads/game11.apk. All original media assets remain.
- Docs: IMPLEMENTATION_6_2.md (new), PROJECT_AUDIT.md, README.md, ARCADE.md,
  GAMEPLAY_QUALITY.md, cloudflare/R2_RELEASES.md. Evidence scripts/logs are in
  output/ and output/playwright/.

### Executed candidate checks and evidence

- npm test: 117 passed, zero failed; output/game68-regression.log.
- Runner, Arena and Gladihoppers control bundle builds passed.
- npm ci --dry-run --offline --ignore-scripts passed; this is not a destructive
  reinstall or proof of a separate clean-machine build.
- Gradle :app:assembleDebug passed; output/game68-android-build.log.
- APK: com.game11.hub, 6.2.0/code28, minSDK24/target36, 3,032,012 bytes; v2
  signature verified, existing certificate SHA-256 preserved:
  557649fc0a3db72dcd1606249375f9dcd65d6ac399b7d30996434f4655330cad.
  APK SHA-256: 8655b2095fdff501dbeaa332d29c2c4a4e551599273c6fdc0c545fc7ddf5e711.
- Pinned pack: all 148 resources, 232,069,883 bytes; manifest
  eca59fa38e9ca26f6c24df3a289a06ebb8b153013c545d5710a33d24bd1986e6.
- Worker dry run passed with existing GAME11/ASSETS/admin bindings;
  output/game68-cloudflare-dry-run.log. Authenticated main/R2 accounts checked
  separately; no migration or resource binding changed.
- Raw browser logs: output/game68-race-browser.log,
  output/game68-arena-browser.log, output/game68-audio-browser.log.
- Fresh captures under output/playwright/: moroccan-red68-run.png,
  classic68-run.png, rigged-pete68-slide.png, both *68-crouch-envelope.png,
  rival68-framing.png, chase68-leg1-catcher.png, chase68-leg2-catcher.png,
  runner68-landscape-touch.png, practice68-lobby.png and gladi61-mobile.png.
  The last historical filename was reused for a fresh original-game tutorial
  smoke; it is not a new Unity build.

### Exact remaining checklist

1. Q01/Q02: higher-quality varied medina/Arena geometry and characters; complete
   front/side/gameplay cycle review, high-speed foot slip, cloth and hand poses.
   Current changes are not full premium visual acceptance.
2. Q05/Q06: recorded environmental/listening mix and full premium shop,
   ownership/equip previews and wardrobe inspection against outstanding prompts.
3. Q07: usable editable Unity project for internal Gladihoppers work; retain
   the original and separate Arena meanwhile.
4. Q08/Q04: prolonged sessions, reconnects and real Android touch/Back/install/
   update/resource-resume/thermal checks on representative low-end phones.
5. Q09/Q11: resolve identity wording before renaming; connect approved modeling
   tools and verify licenses before any dependent asset workflow.
6. Q12 publication checks below passed. Next release still needs task-specific
   gates and fresh remote verification; physical native updating remains item 4.

### Verified publication — 2026-10-28

- Main: https://broad-hall-8f9c.nomdutilisateur2q.workers.dev ; Worker version
  d96e68dc-e6b4-44e0-9e1e-5de81cd9cb7d. Existing GAME11 migration, Durable Object
  identity and ADMIN_USERS preserved. No production QA accounts were created.
- APK: https://game11-downloads.game11.workers.dev/downloads/game11.apk ;
  6.2.0/code28, size/hash as recorded above. Same upgrade signing certificate.
  Download Worker logic was unchanged and was not unnecessarily redeployed.
- output/release68-verified.json and output/game68-live-verification.log record
  matching live health/version, 148 resource HEAD/size checks, manifest identity,
  affected game bundle / selected model / texture SHA-256 checks, complete APK
  content downloaded in 256KiB byte ranges with If-Range, and 401 auth guard.
  This does not claim a successful single-stream APK transfer.
- output/game68-apk-validation.json additionally confirms that the APK contains
  the exact current resource manifest/version and excludes the downloaded games
  and build-only rig/clock/input source modules.
- output/game68-public-browser.log: public login rendered, published Son of
  Street has 22 bones and jumped 1.644m, published Arena retained the remaining
  held direction. Zero page errors and failed requests. Actual public captures
  runner68-public.png and arena68-public.png were visually inspected.
- Upload/deploy evidence: output/game68-r2-games.log,
  output/game68-r2-apk.log, output/game68-main-deploy.log. Existing originals,
  data and prior release evidence remain available.

Publication completes this corrective release stage. The Q01/Q02 art acceptance,
Q07 Unity source blocker and physical-device work above remain unresolved.

## Runner reconstruction stage — 2026-11-02 (local, unpublished)

This is an implementation continuation, not a new discovery-only audit. The
traceable P01–P10 checklist, exact changed files, source/runtime distinctions and
remaining requirements are in RUNNER_PARITY_WORK.md. Do not equate this stage
with full platform or commercial Subway Surfers parity.

| Audit mapping | Status | Fresh evidence |
| --- | --- | --- |
| Q03/Q04: false roof hits and road bounds | PASS for exercised mechanics | Shared swept-feet support; 18 targeted tests, rendered V2 car roof retains 3 lives at 1.05m and jumps to 2.286m; 72 ramp seed/difficulty combinations; both members bounded to road; guard follows bounded route history |
| Q02: rider drift/facing/transition defects | PASS for scoped fixes; natural-motion acceptance NOT TESTED | Four actual models, 600 pose updates each, inspected captures; restored pelvis base each sample; start-load facing reset; no new authored mocap claimed |
| Q03/Q06: coherent free-run architecture | PASS for implemented core; full feature parity incomplete | New versioned Medina simulation: guard, elevated surfaces, six real collectible powers, timers, protection, local records; old training/paid room rules retained |
| Q01: environment, camera and materials | PASS for scoped integration; broader premium target incomplete | Instanced arches/minarets/market detail, closer portrait follow camera, dimensional original pickups/carpet, textured train and bus roofs matching collision height; inspected scene captures |
| Q04/Q08: touch/lifecycle/performance | PASS for bounded browser checks; physical Android NOT TESTED | Two native-CDP touch runs plus release-displacement DOM check; short low-quality p95 16.8/18.4ms; 12 replacements plateau 83 geometries/24 textures; no universal frame-rate claim |
| Q03/Q10: authenticated multiplayer/economy | PASS for fresh race regression | Isolated two-client room 459372: [5,5] independent tokens, four acknowledged commands, delayed-poll sample with zero freezes; total coins 200 before/after (90/110 on settlement) |
| Q11: actual REA/resource reuse | PASS with explicit source limits | REA evidence ev_bc8320d5ec55379b4143d763e7041210ae974a687b1d76b9bf842a9769144761 analyzes Game11's previous bundle, not commercial source; Unity sample/official behavior evidence ledger retained; no unlicensed art copied |
| Q10/Q12: production checks/publication | PASS for local builds only; deployment NOT PERFORMED | 135 tests pass, Runner/resource/Android build and Worker dry run pass. Local debug APK 3,032,066 bytes, matching new 149-file pack; no source leaks. Version metadata remains 6.2.0/code28; new resources/APK are not published |

Evidence: output/runner69-verified.json, output/runner69-apk-validation.json,
output/runner69-*.log, output/runner-reference-evidence.json and screenshots in
output/playwright/runner69-*.png. Broader outstanding Q01/Q02/Q05/Q06/Q07/Q08
requirements are retained; no complete-art, authored capture, full shop/events,
Unity-internal, physical-device or production-update acceptance is implied.

## Separate native-asset Subway clone — local implementation 2026-11-03

New request is tracked in SUBWAY_CLONE_WORK.md (C01–C06), independently of the
existing Moroccan Runner. User's actual Documents APK was verified by REA as
com.kiloo.subwaysurf 3.70.2/code96750. Successful AssetRipper export recovered six
cities, original geometry/textures, rigs, clips, Ogg effects and native tuning.
The original APK and prior game assets were retained. No editable original
IL2CPP gameplay method bodies were recovered or claimed.

| Requirement | Status | Fresh implementation/evidence |
| --- | --- | --- |
| C01/C02 actual REA and asset recovery | PASS | Two actual REA evidence IDs, immutable APK hash, exporter/build logs; three city exports integrated, original Jake 26-bone skin/12 clips, native themed guard/dog 18/19-bone skins, original hoverboard |
| C03 actual rendered integration | PASS for scope; full shader parity FAIL | New independent Three.js runtime; instanced city/track/train/pickup meshes, native texture/material conversion, corrected additive light quads, original camera/units, gradient sky and inspected browser captures |
| C04 playable core | PASS for implemented mechanics; complete original-game parity FAIL | Fixed-step three-lane motion, native jump/roll tuning, roof/ramp/front distinction, moving trains, coins, four powers, board protection, guard catch/stumbles, visible retry/pause/city choice; source route/power tuning boundaries documented |
| C05 local app/free-practice integration | PASS | Separate Arabic tile; production-bundle app dialog and CDP touches, removed iframe, wallet 100 -> 100, zero paid writes; old game IDs preserved |
| C06 bounded tests/build/performance | PASS locally | 148 regression tests; affected 14-test rerun; bundle/source checks and Android debug compile; 20s desktop sample mean18.18/p95 18.5ms, 71 draws/47,423 triangles, not physical-device acceptance |
| C05 public/native game distribution | BLOCKED | Native assets' redistribution rights not established; entry local-only, separate 870-file local-review manifest, explicit upload refusal. No production assets/APK update, version bump or Cloudflare deployment |
| Complete original content/services and physical-phone QA | FAIL / NOT TESTED | Missions/events/full wardrobe/keys, original native route/shader/effect/menu/catch parity and music remain incomplete; low-end Android, phone audio/listening and long-session acceptance not tested |

Precise changed files, evidence logs, observed failures/corrections, provenance,
scope boundaries and remaining checklist are in SUBWAY_CLONE_WORK.md. Evidence
is under output/subway-original/ and output/playwright/subway-*. No other
outstanding Q requirements have been closed by this stage. Main preview remains
http://localhost:3111/ and arcade origin http://127.0.0.1:3113/.

## Subway clone animation/contact correction — 2026-11-03

User reported running/jumping defects, train-top impacts and size/contact mismatch.
The earlier rectangular-roof tests missed real carriage geometry: a reproduction
failed on 53/66 long native Sydney roofs. This supersedes any broad reading of
the preceding C04 roof acceptance. Detailed requirements A01–A05, changed files,
native evidence and continuation limits are in SUBWAY_ANIMATION_CONTACT_FIX.md.

| Requirement | Status | Fresh evidence |
| --- | --- | --- |
| A01 native running/rig integrity | PASS for sampled cycles | Controller-selected run_0 and unit quaternion keys; removed per-frame min-Y body snapping; fixed contact calibration; actual full-cycle samples with forearm-length variation below 4e-7 and rotation error below 3.1e-8 |
| A02 jump/fall/landing | PASS for bounded checks | Native jump_1, hangtime_1, landing_0 and roll_1 follow explicit grounded state; normal descent/upright head, roof takeoff/landing and actual touch; bounded deck-relative camera |
| A03 real train surfaces | PASS for replay/browser scope | Fresh browser-loaded profiles: 247 placements x 3 speeds x 6 offsets x stationary/moving = 8,892 traversals; zero false collisions and zero unintended support loss. Live moving Transylvania cargo and Mexico standard/cargo cases pass without immunity |
| A04 dimensional contact | PASS for scoped checks | Native model scale retained, drawn-index bounds exclude hidden groups/unused vertices; dense roof geometry, bounded carriage coupling reconstruction, same-carrier surface adhesion at 75 units/s; true fronts, wide gaps, ends and tall obstructions remain active |
| A05 validation/local delivery | PASS locally | 162/162 full tests; 26/26 affected tests; build:subway-clone and syntax checks; normal-bundle native CDP gestures, pause/audio and viewport checks; no page errors |

Evidence is under output/subway-contact/ and output/playwright/subway-contact-*.
New files include subway-clone-geometry.js, server/subway-contact.test.js and
sampled native fixtures; existing source changes are limited to the separate
clone runtime and its derived clip/tuning data. Earlier logs/manifests are
historical; the new verification record owns current hashes. Other games,
accounts/wallet logic, immutable source APK/GLBs and configured services remain
untouched. No Cloudflare or public APK release. Physical Android, low-end/thermal
and long-session acceptance, full native shader/camera parity and other platform
outstanding requirements remain NOT TESTED/open as previously recorded.

### Local arcade presentation refresh

| Requirement | Acceptance | Status |
| --- | --- | --- |
| UI01 cover art | Separate illustrated covers based on the Medina, Atlas Arena and local Subway gameplay and earlier Game11 artwork | PASS. Three 1152 × 768 WebP covers, 669,916 bytes total. Earlier Game11 artwork guided the palette and each game's screenshot guided the subject |
| UI02 catalog and launch | Load the covers in their game cards and preparation views. Preserve all practice entries | PASS for local catalog and sampled launch. Four catalog covers decoded, including the existing Gladihoppers cover. The Subway launcher showed the new cover during loading and dismissed it on ready |
| UI03 Subway screens | Clear loading, start, pause and results states. Verify city selection, controls, sound toggle and retry | PASS in Chromium. Emulated touch and keyboard lane changes, shared mute state, paused distance held, results matched 298 points and 33 coins, retry reset distance, and the city selector loaded Transylvania |
| UI04 regression | Rebuild the local game and inspect portrait and landscape browser gameplay and art | PASS locally. 162/162 tests, bundle and local review manifest rebuilt. Inspected 390 × 844 portrait, 320 × 568 narrow portrait and 844 × 390 landscape. No page errors or failed assets in the final browser pass |

The catalog and launch shell changed in `web/arcade.js`, `web/app.js` and `web/platform.css`. The local Subway menus and controls changed in `web/subway-clone-source.js` and its `web/games/subway-surfers-clone/` HTML, CSS and generated bundle. The three new images use the `cover-v1.webp` suffix. Previous screenshots, game simulation and character animation source remain available.

Browser checks and screenshots are in `output/playwright/arcade-polish-*`. Physical-device acceptance and an independent playthrough of every arcade game were NOT TESTED in this pass. This is a local preview. Cloudflare and the public APK still use their current releases.

### Subway medina conversion from supplied design

This conversion targets the separate Subway Surfers clone. Requirements M01–M06, source boundaries, QA and remaining art requirements are tracked in SUBWAY_MEDINA.md. The local clone defaults to Medina, with its original three cities selectable. Original procedural environment and a skinned courier were integrated through the existing world, simulation and action interfaces.

164 tests passed after the new route/deformation regressions. Browser flow checked coins, real loss, touch lane change, roof support at 14 units, pause, retry, four-city loading and portrait/landscape. No page errors or failed assets were recorded. Reference fidelity and physical-device acceptance remain open. Artifact and screenshot paths are in SUBWAY_MEDINA.md. No public deployment or APK release.

### Imperial city rebuild stage

See IC1–IC7 in SUBWAY_MEDINA.md for the current source and evidence. PASS for the asymmetric district layout, separate architectural meshes, sampled camera and collision behavior, and 166 regression tests. Browser play crossed the full course seam and confirmed roof support at 14 units. FAIL for full reference fidelity, complete new asset LOD coverage and consistent frame timing. The measured portrait course p95 was 33.7 ms, with a maximum gap of 85.6 ms. Physical phone and GPU memory checks are NOT TESTED. The active preview is local on ports 3111 and 3113.

### Local Subway launch and portrait

See L1–L3 in SUBWAY_MEDINA.md. PASS for loopback asset service, retry after interrupted connection and missing asset, WebGL failure messaging, origin isolation and portrait play in Chromium. The original Runner launcher regression and all 166 automated tests passed. Physical Android remains NOT TESTED. Local build only.

### Moroccan Rail Runner 6.3.0 and recovery

PASS for Game11-only public pack, 166 regression tests, the reproduced train camera clearance, the 44-second Edge run and the signed APK deployment. Both Workers are live. The verification record is `output/moroccan-rail-cloudflare-verified.json`. FAIL for cold full-detail loading in the shipped bundle. A candidate loaded all 18 GLBs from the CDN in 94.4 seconds and remains local. The exact black stripes were not reproduced. Physical Android remains NOT TESTED. See `TASK_TRACKER.md` for the current reference and production gates.

### November 7 source-of-truth audit

The [November 7 baseline](RAIL_RECOVERY_BASELINE.md) reconciled the then-live 6.3.0 APK and runner with the local candidate. The public and local manifests had 177 resources and differed in the runner bundle only. All 166 regressions and two fresh 44-second replays passed within their sampled scope. Cold-start reliability, gateway geometry and reference art remain open. The authorized 6.3.1 publication below supersedes that live release; future publications still require authorization.

## Handover discovery checkpoint — 2026-11-10

This is a discovery update, not a feature implementation, visual acceptance, or
new release. `DOCUMENTATION_INVENTORY.md` records reviewed project documents
and explicitly leaves the full external/vendor Markdown sweep incomplete.
`PROJECT_ARCHITECTURE.md` records the source-verified runtime map.

### Freshly verified

- Root Git status still reports that the workspace is not a Git repository.
  No branch/clean-diff claim applies.
- `npm test` was freshly run: 167 tests passed, zero failed, in about 25.9 s.
  The prior November 7 baseline records 166; investigate this test-count
  discrepancy before using 166 as the current count.
- Installed versions read from the current environment: Node 22.13.1,
  npm 11.16.0, Three.js 0.180.0, cannon-es 0.20.0, esbuild 0.28.2,
  Wrangler 4.151.0, and portable Blender 5.2.3 LTS.
- Contrary to older wording in this file, the current `package.json` directly
  declares esbuild 0.28.2 as a dev dependency.
- The current `.agents/skills/` contains only `blender-image-to-3d`; the
  `.codex/skills/` path referenced by the older skills registry was not present
  in this workspace scan. The current arcade catalog has four entries, not the
  three stated in older `ARCADE.md` wording.
- At this discovery checkpoint, local `web/version.json` and Android Gradle
  metadata said 6.3.0/code 29. Live status had not been rechecked and no release
  had been published during that checkpoint. The authorized release below
  supersedes it.
- `web/arcade.js` currently lists Gladihoppers, `subway-runner`,
  `game11-arena`, and `moroccan-rail-runner`. `moroccan-rail-runner` is built
  from `web/subway-clone-source.js` with the public Medina build flag by
  `scripts/build-moroccan-rail.mjs`; `subway-runner` is a separate
  `web/runner-source.js` practice game. The extracted Subway-assets
  reconstruction is separate and local-review-only.
- The runner asset library has the supplied/compressed courier model and three
  PBR maps plus the authored Medina environment kit. A separately extracted
  `jake_zombie_joker.glb` exists under `output/subway-original/`; it belongs to
  the inspected third-party Subway artifact and is not evidence of a Hyper3D
  generated or distribution-cleared Game11 Joker.
- Hyper3D MCP read-only preset access succeeded. `rodin_list_uploads` returned
  no saved model or image uploads for the connected account. No upload or
  generation was requested or performed.
- VS Code's user `mcp.json` contains `servers.hyper3d` with HTTP transport and
  `https://api.hyper3d.com/api/mcp`; OAuth tokens are not stored in that entry.
  The user completed browser authorization and the current chat exposes the
  Hyper3D tools. No restart is required for this already-working chat session;
  restart/reload the MCP server only if another VS Code surface has not picked
  up the saved configuration.
- Neither port 3111 nor 3113 was listening before the fresh local preview.
  The isolated arcade server was started on 3113, served the Moroccan Rail
  Runner entry/bundle, and was stopped after testing. The browser loaded
  Darija practice, started a run, reached 78 points/10 collected coins before
  collision, and exposed pause/retry. This was a short desktop browser smoke,
  not a long-run, complete control, audio, mobile, or visual-acceptance test.
  Evidence: `output/playwright/handover-runner-canvas.png`.

### Current requirement statuses

| Requirement | Status | Evidence and remaining work |
| --- | --- | --- |
| Application architecture and game boundaries | PASS for source mapping | Local Node/SQLite and Cloudflare Durable Object persistence are separate; the WebView downloads a pinned resource set; arcade games use isolated iframes. See `PROJECT_ARCHITECTURE.md`. |
| Maintained documentation inventory | PASS WITH LIMITATIONS | 31 root and two Cloudflare maintained docs were listed and reviewed selectively. A recursive scan found 1,249 Markdown files; 930 under `reference/` alone were not read individually. Do not call the exhaustive documentation audit complete. |
| Skills and tools | PASS WITH LIMITATIONS | Project-local image-to-3D skill and selected reference instructions reviewed; Blender 5.2.3 verified; Hyper3D read-only access works. Other reference skill repositories and their documents still need per-task review. |
| Asset availability and provenance | PASS WITH LIMITATIONS | Local courier/PBR/Medina files exist; Hyper3D saved image/model library is empty; recovered Joker is third-party extracted material. Complete per-model geometry/UV/rig/clip audit remains open. |
| Runner technical smoke | PASS WITH LIMITATIONS | Local browser entry and one short practice run executed; generated screenshot is recorded above. Long replay, mobile, performance, audio, complete actions and cold-load targets were not tested in this checkpoint. |
| Visual reference/UI acceptance | NOT TESTED | The Medina reference file exists. No ten-page UI-reference PDF was attached/shared; the only discovered PDF is unrelated Unity Starter Assets documentation. Do not infer UI reference acceptance. |
| Physical Android, live services, and new release | NOT TESTED | No device tests, current live verification, build, upload, or deployment were performed. |

### Continuation order before implementation approval

1. Complete the path-by-path Markdown inventory/read checklist, prioritizing
   project-owned and selected skill documentation; preserve the explicit
   unread status for generated/vendor docs until actually reviewed.
2. Resolve and document stale architecture/version statements across
   `AGENTS.md`, `README.md`, `ARCADE.md`, `GAMEPLAY_QUALITY.md`, and older
   release records without erasing their history.
3. Finish the asset-level courier, environment, train and character inventory:
   source/provenance, geometry, UV/materials, rig, weights, clips, export and
   runtime acceptance. Keep extracted Subway material separate.
4. Re-run the runner's required cold-load, 30–60-second gameplay, input,
   pause/retry, audio, camera, disposal and performance matrix with captured
   device/browser/viewport/DPR/quality details. Add physical Android only when
   a representative device is available.
5. Inspect the complete supplied UI reference set when it is actually shared,
   then propose a scoped implementation order. Wait for user approval before
   feature/code changes or any publication.

## Controlled Cloudflare release — 6.3.1 / code 30

User-authorized release request: “upload to cloudflare new release” (2026-11-10).
The live release was checked before publication: 6.3.0/code 29, manifest
`988b48ddb48123e041e5ee9b2b22e129a19f7ce917a7805b54d98a854f32244c`, 177
resources. Local release metadata already said 6.3.0/code 29, but the APK and
resource manifest predated the Nov 7–8 app/Medina asset changes. Publish those
changes as patch version 6.3.1/code 30, not as an in-place replacement.

| ID | Requirement and acceptance evidence | Status |
| --- | --- | --- |
| C01 | Reconcile web version, Android version/code, generated resource manifest and APK | PASS — 6.3.1/code30; 181-file manifest embedded byte-for-byte in the APK; same signing certificate as 6.3.0 |
| C02 | Rebuild changed game bundles and validate server/build/release gates; exclude the local-only extracted Subway clone | PASS — Moroccan Rail bundle rebuilt and smoke-played; 167 server tests; Android build and Worker dry-run; clone excluded |
| C03 | Upload only approved game folders to the separately authenticated R2 account; preserve current APK archive | PASS — changed Moroccan Rail resources and APK uploaded; prior 6.3.0 APK archive hash confirmed |
| C04 | Deploy the pinned download Worker if needed and the main Worker without changing existing DO/resource identities | PASS — main Worker deployed; existing download Worker reused; DO binding/class/migration and R2 bucket preserved |
| C05 | Verify live release metadata, pinned-resource availability, APK bytes/hash/range, auth guard and legacy-route exclusion | PASS — all checks in `output/moroccan-rail-cloudflare-verified.json` |

Known risks/gates: the new manifest covers 181 files / 288.78 MiB; first-time
Android resource download and physical-device upgrade are not established by a
successful upload. The workspace root has no Git repository. The intended app
account is `cf8bc0b763a5de7b2347994a60966100`; R2/downloads account is
`27dc434eeeb329be7edf8b2d94e83ac6`. Preserve Durable Object `GAME11`, class
`Game11`, migration `game11-v1`, the existing `RELEASES` bucket and the public
APK key `/downloads/game11.apk`. Do not publish `games/subway-surfers-clone`.

Completion evidence (2026-11-10): live app version is 6.3.1/code30; manifest
`ab831881854c578c5656dc8752ed48b0186cac9317c9db0ca8edaa5b57616b2c` contains
181 resources / 302,810,742 bytes. APK is 3,027,449 bytes with SHA-256
`96c2539c4eb533c3d699f5f110a604822905f6d55b11bc6e4e0a76cea9a9cc47`. Main
Worker version ID: `f909ebb1-f1ae-4d8b-81a0-d71029d85533`. The 167 server tests,
Android build, Worker dry-run, 32 staged CDN resource checks, and full 181-resource
live verification passed. A short local browser run ended at 78 points / 10
pickups. The app is deployed; physical Android install/upgrade and the cold
288.78 MiB first-install download remain NOT TESTED. This release does not close
the broader visual-quality or platform-completion requirements.

## Moroccan Rail runtime performance and lighting pass

User request (2026-11-10): restructure/optimize game logic and rendering for
steady 60 fps on lower-end mobile, cull invisible world objects, use cheaper
distant scenery, animate only the selected player actions, and improve evening
lighting while keeping textures readable; do not make performance worse.

| ID | Requirement and acceptance evidence | Status |
| --- | --- | --- |
| PFM1 | Preserve the fixed-step simulation, course, collisions, scoring, controls, powers, pause/loss/replay and resource ownership | PASS — simulation source/rules unchanged; 5 focused Medina tests and all 168 server tests passed; local run reached normal obstacle loss |
| PFM2 | Reduce measurable render/CPU overhead without increasing visible batches, draw calls or triangles for the same camera/view | PARTIAL — per-batch bounds recalculation removed on manually-frustum-culled Medina frames; authored runner reduced from 500,000 to 90,000 triangles (82%) and 14.81 MB to 5.61 MB. A clean local 390×844, DPR 1 low-power browser run sampled 605 frames at 17.91 ms mean / 19 ms p95, 132 draw calls and 723,477 rendered triangles. This is not stable 60 fps or a matched before/after camera comparison. |
| PFM3 | Ensure off-screen instances and empty batches do not enter rendering; preserve detail/far LOD thresholds and collider data | PASS — focused camera test verifies visible batches, hidden empty batches, legacy no-camera culling and unchanged collision contacts; low-power detail LOD is enabled without changing course entries |
| PFM4 | Bound high-DPI/mobile rendering cost and disable expensive real-time shadows only on explicitly low-power conditions | PARTIAL — automatic low-power detection selects capped DPR, disables antialiasing and real-time shadows, and uses closer LOD transitions; browser diagnostics confirmed this path at 390×844. Physical Android/low-end-device performance is NOT TESTED. |
| PFM5 | Create a warm, legible evening look that leaves supplied PBR textures and facade details readable | PASS — warm lower sun, sky, fill light and fog inspected in the saved local gameplay capture; supplied runner PBR textures remain unchanged |
| PFM6 | Keep player animation selection lazy and only update selected/transition actions during gameplay; keep preview controls working | PASS — browser preview created one selected action, changing the preview created only that action, and gameplay diagnostics showed one running action with preview actions removed |
| PFM7 | Build and test locally only; no Cloudflare/APK publication without a new request | PASS — no remote publication or APK build; published 6.3.1 remains untouched |

Scope: `web/subway-clone-source.js`, `web/subway-clone-world.js`,
`web/subway-clone-medina.js`, `web/subway-clone-medina-runner.js`,
`scripts/optimize-medina-runner.py`, focused `server/subway-medina.test.js`
tests, generated Moroccan Rail bundle/resource manifest and this evidence
record. Blender 5.1.0 generated the runner LOD; the original compressed GLB is
preserved at `output/medina-runner-source.glb.gz`. The LOD retains its 52-bone
skin, all 15 animation names and the three original external texture files.
The gameplay capture is `output/playwright/moroccan-rail-lowpower-gameplay.png`.
Preserve the
separate original `runner-source.js`, other arcade modes, asset provenance,
published resources, game rules, character/collider contracts, and the published
6.3.1 release. Known risks: warm lighting can wash out textured materials;
automatic device-tier detection can incorrectly downgrade a capable phone;
turning off batch frustum culling is safe only while per-part frustum tests stay
active; desktop emulation is not a low-end physical-mobile measurement. Stable
60 fps remains unverified; the measured local frame-time p95 is above 16.67 ms.

## Authorized phone-test release — 6.3.2 / code 31

User-authorized request (2026-11-10): upload the new update to Cloudflare so it
can be tested on a phone. The changed Moroccan Rail Runner model and render
bundle must be pinned in the APK's resource manifest; therefore this release
includes an incremented Android debug APK, not only a live game-folder upload.
The low-power browser run was evidence, not physical-device acceptance.

| ID | Requirement and acceptance evidence | Status |
| --- | --- | --- |
| U01 | Reconcile version metadata, Android version code, pinned resource manifest and APK | PENDING |
| U02 | Run regression tests, game build, Cloudflare dry run and Android APK build; preserve signing certificate and previous APK | PENDING |
| U03 | Upload only approved Moroccan Rail Runner resources and APK to existing R2 account/bucket/keys | PENDING |
| U04 | Deploy the main Worker with existing Durable Object identities; leave download Worker unchanged unless required | PENDING |
| U05 | Verify live release metadata, pinned resources, APK bytes/hash/range, API auth guard and legacy-route exclusion | PENDING |
| U06 | Provide the phone download/install path and report physical-device checks as NOT TESTED until actually performed | REQUIRED |

Targets remain `broad-hall-8f9c` in account
`cf8bc0b763a5de7b2347994a60966100` and R2 bucket `game11-releases` in account
`27dc434eeeb329be7edf8b2d94e83ac6`; preserve GAME11/game11-v1 and
`/downloads/game11.apk`. Do not upload the local-only Subway clone.
