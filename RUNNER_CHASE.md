# Runner, Score Race and Arena

## Latest 6.1.1 pass

See `RUNNER_ARENA_6_1.md` for the skill audit, constrained limb animation,
free Dark Knight/Atlas Knight choices, 0.32-second pickup sound, market facade
atlas and lighting, Arena animation timing/cosmetics, and optimized GLB/WebP
loading. This preserves the 6.0 rules below. The old source models and textures
remain in the project and resource archive.

## Historical 6.0 pass

Current pass: October 26, 2026. These notes supersede the historical pass below.

## Current Rules And Assets

- The optimized user-supplied Pete export retains 100 bones, with bind-space
  retargeted run/jump and separate idle/crouch clips. Originals are preserved in
  `reference/rigged-player`; the runtime GLB is approximately 6.2 MB.
- Runners: `الزومبي المعرج` and `ولد الحومة`. `ولد المدينة` is hidden, not deleted.
  Classic `فارس الليل` is always the catcher after role swaps, cannot crouch,
  and has a higher 11.5 m/s jump impulse instead.
- Chase: two 45-second legs on the same seeded course, swapped roles, survival
  and token scores. Catch requires <=1.45m gap, matching lane/height, 2 seconds
  elapsed and a 1.6-second cooldown. Collision ends the leg, not the whole match.
- Score race: separate room kind, 90 seconds, three lives per player,
  1 point/metre plus 25/token. Coins, damage and elimination are independent;
  ghost opponents have no body collision. Highest score wins, exact ties refund.
- Speed scales 1.2 per 500m, with an eight-stage safety ceiling. Obstacle density
  increases at 1,000m and 2,000m; every row retains an open lane.
- Lower lane-following cameras, night sky/crescent, lanterns, balconies, stalls,
  sidewalk figures, generated bus livery, and seven-part instanced coin GLBs.
- Four supplied MP3 soundtracks are selected globally by admins in Settings >
  Audio. The supplied pickup MP3 plays on collection; jump/step/slide/hit cues
  use Web Audio. Gesture/autoplay rules apply, and the table mic ducks music.
- Robot practice is free and has an admin-controlled UI switch. Practice never
  changes account coins/statistics. Loading uses staged progress and real model
  download progress. All files are in the first-install resource manifest.
- The provided Gladihoppers repository is another web portal, not Unity source.
  Original Gladihoppers practice is preserved. **Game11 Arena / حلبة الأطلس is
  a separate original mode**, not a translation/network patch to that binary.
- Arena: free sword/spear/axe and light/balanced/heavy armor, held movement,
  jump/block/dodge, stamina, windup/cooldowns, hit stun and 90-second rounds.
  Shared fixed-step server logic owns outcomes. Cannon-es handles cosmetic
  debris only. Body/armor parts batch into two skinned draws per fighter.
- All three modes reuse authenticated rooms, 10+10 stakes, 20-coin settlements,
  draw refunds, moderation and disconnect grace. Iframes receive no account
  tokens. Transport remains bounded HTTP polling with client prediction.

## Verification And Limits

106 automated tests cover the revised rules; browser tests exercised two independent clients
in all three real room kinds, server damage/acknowledgements, frame continuity
and forfeit settlement. Touch emulation tested simultaneous move/block, clean
release, catcher jump at 2.60m, hidden crouch, portrait/landscape and nonblank
canvas pixels. Original Unity practice reached training with held touch keys.
Admin music selection persisted through the real API. Gameplay covers are real
browser captures. Android assembly, APK signature and Worker dry-run passed.

Physical low-end phones, real WAN jitter, battery life and competitive balance
still need device testing. No AAA-quality, universal FPS or internet-scale
capacity guarantee is claimed. See `output/playwright` for reproducible checks.

## Published Release

- App Worker version: `d1062e2e-cad5-49ab-aed7-12deda501b22`.
- Asset/download Worker version: `d03a89a8-9daa-4a13-af0e-8ccc6e534584`.
- Existing account IDs, Durable Object binding/instance and migrations unchanged.
- Android 6.0, code 25, debug-signed distribution: 3,030,730 bytes.
- APK SHA-256: `7f68b6261a694979b00cb4f7ac8e6e27d9669c405d49d3d227efc3a813ff298e`.
- First-install pack: 143 files, 225,012,616 bytes (214.59 MiB).
  Manifest: `e4f57e156b6631e1395b4541ac347e094666d5493ea27ff994efb28fe7b2a29d`.
- Live verification checked all 143 resource URLs, the two game bundle hashes,
  APK hash/ranges, version response and unauthenticated API denial. Public
  browser checks launched Runner and Arena without JavaScript errors.
- Local SQLite snapshot: `output/data-before-release66/game11.sqlite`;
  29 users and 40 rooms retained. Servers 3111 and 3113 remain available.
- Reproducible live check and result: `output/verify-release66.mjs` and
  `output/release66-verified.json`. No public test accounts were created.

## Previous Pass (Historical)

# Moroccan Runner and Character Pass

Local changes, October 25, 2026. Not a production deployment or released APK.

## Characters

- Both supplied GLBs are unchanged under `web/games/subway-runner/assets/`.
- The models contain one static mesh each, no skeleton and no animation clips.
  Game11 builds 14-bone procedural rigs with normalized skin weights, independent
  actor skeletons, run cycles, smoothed jumping/crouching and lane lean.
- This is runtime auto-rigging, not hand-authored animation or cloth simulation.
  More extreme poses may need artist-authored weight painting and animation.
- Character choice is available on the practice launch screen, chase details,
  and Settings > Appearance. Practice supports switching while paused.
- Selection persists on the account. All three choices are free, cosmetic only,
  and share exactly the same movement, collision and catch rules.
- Online choices are pinned at match creation. Both clients load their models
  before the ready handshake; changing a preference does not change a live match.
- Assets are loaded lazily and cached per game instance. Geometry/textures are
  shared between actor clones. Model textures are 1024 by 1024, three per GLB.
- Credit: Mrigua Mohamed, CC BY 4.0. Source links and modifications are recorded
  in the deployed `assets/MOROCCAN_CHARACTERS.txt` and visible character credits.

## Shared Controller

`web/chase-simulation.js` defines a fixed 60 Hz metre-based simulation shared
between Node/Cloudflare and browser prediction. Lane changes take 180 ms, jumps
are ballistic, and obstacle collision uses the same course seed and dimensions.
Rigid-body impulses are intentionally not used for constrained lane movement;
the existing cannon-es cosmetic physics remains unchanged.

The prior controller mixed variable-render-time damped velocity with fixed-step
Cannon simulation, plus root-motion/strafe animation. The new controller owns
position independently of model animation. Original FBX assets remain available;
the mismatched strafe clips are retained but are not played.

## Online Chase

- Uses existing authenticated rooms, active-room restrictions, moderation and
  wallet history. The server chooses roles randomly; both players pay 10 coins
  only when the room fills. The winner receives 20. Draws refund 10 each.
- Both players acknowledge loaded assets, followed by a 3.5 second countdown.
- Police can catch after two seconds, within 1.25 m and the same lane/height.
  The catch command has an 800 ms cooldown. Both roles have identical lane,
  jump and crouch controls. Evasion increases the gap; matching closes it.
- Either player crashing loses; simultaneous crashes draw. Surviving 60 seconds
  wins for the runner. A disconnected player has a 20 second grace period.
- Client messages contain only allowlisted controls and increasing sequences.
  Clients cannot submit positions, scores, winners or coin amounts.
- The cross-origin game frame receives no account token. Only its authenticated
  parent proxies controls to the API. Input rejection clears prediction; stale
  snapshots are ignored and bounded RTT compensation smooths reconciliation.
- Transport currently uses bounded HTTP polling, not WebSockets. Internet-scale
  request budgets, real WAN latency, role balance and low-end physical phones
  still need profiling before promoting this mode as production-ready.

## Graphics and Verification

The world keeps the generated Moroccan atlas and adds geometric balconies,
parapets, awnings, lanterns and sidewalks. Pooled train meshes now have a cab,
glass, roof equipment, lamps, bogies and wheels. Vertex-colour vehicle parts
are merged; repeated city details use instancing.

94 automated tests pass. Browser checks cover all three character choices,
independent rig motion, jump, crouch, pause/switch, portrait/landscape, nonblank
canvas pixels, two actual clients with different account-selected characters,
server acknowledgement and a real catch that settled wallets +10/-10 exactly.
The Settings > Appearance > chase details > practice path also passes, including
cross-origin selection persistence and game-frame cleanup on close. This test
caught and fixed the missing chase tile in the lobby's explicit display order.
Character previews used 14 draw calls in the sampled scene; this is not an FPS
guarantee on physical phones. Evidence/scripts are in `output/playwright/`.

Android debug assembly and Cloudflare dry-run pass. Main local data was backed
up to `output/data-before-chase62`. Existing accounts/chats were not migrated.
The first-install pack includes the new GLBs; do not distribute the new debug
APK until those files and the matching manifest are published to the asset host.

## Scope Still Outstanding

Gladihoppers is still the original compiled Unity practice game. Its requested
internal Darija translation, unlock-all equipment, online 1v1 and three further
games have not been implemented by this runner/character pass. The two requested
skill repositories are cloned under `reference/`; no claim is made that their
presence alone changes a game or reconstructs an editable Unity source project.
Inspected revisions: Shellishack `9eae28dd67b146e7a0471bad382b170f76b16935`,
jerrymakes `b7f62b8ef8ae7a9ee5d6cbc6781b28628870f7b0`.
