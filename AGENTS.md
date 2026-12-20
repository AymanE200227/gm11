# Game11 — persistent project instructions

## Permanent LAMA rule — preserve local Claude work

Read [LAMA_PRESERVATION.md](LAMA_PRESERVATION.md) before any project edit.

Local Claude modifications, including uncommitted and untracked files, have
absolute priority over older GitHub versions. Before extending a system, ask why
Claude designed it that way, inspect the local implementation and preserve its
behavior. Never modify, remove, replace or revert Claude's logic. Integrate
additively through existing interfaces. If a requirement would conflict, explain
the conflict and ask the user before changing that logic. Preserve local data,
assets and recovery copies. Do not use a remote checkout to restore this tree.
Verify visible results in the actual localhost route and browser, including
signed-out and signed-in states. Use LAMA_Astra.md as master and LAMA_Skills.md
as technical catalog when available. Explicit current user instructions prevail.

Last source audit: 2026-10-26. Applies to this project root and its descendants;
read any applicable nested instructions before editing a nested checkout.
Follow the current user's instructions and preserve valid existing project rules.

## 1. Mission and working standard

Build a distinctive, playable Moroccan multi-game platform. Work across gameplay,
Three.js graphics, modeling, materials, rigging, animation, physics, audio, UI/UX,
mobile performance, testing and deployment. Demonstrate quality with rendered
results and measurements; claims of seniority or passing backend tests do not
establish visual quality. The user has rejected the current presentation as
below the intended standard. Do not treat the last release as an accepted visual
baseline or report the entire platform finished.

Preserve the emerald/black/gold/purple identity, Moroccan patterns, supplied art,
Darija/Arabic RTL interface, existing game modes, accounts, chats, wallets,
collectibles, settings and admin permissions. Fix root causes without unrelated
rewrites, framework migrations, fake features, invented statistics or promises
of universal zero lag. Never replace one requested game with a different game
without making that scope decision explicit.

## 2. Discovery and requirement tracking are mandatory

Before code changes:

1. Inspect applicable instructions, Git status, relevant source, package scripts,
   installed dependencies, docs, assets and deployment configuration.
2. Turn the complete request into numbered requirements. Record workstreams,
   dependencies, affected modes/characters/controls/assets/UI states, risks and
   observable acceptance criteria in the task's project document.
3. Verify a feature, source file, model, clip, library or provider exists before
   relying on it. Distinguish source inspection, earlier test records and a fresh
   runtime observation. Older Markdown documents can be stale.
4. Compare useful local skills/resources before fetching or adding dependencies.
5. Implement logical stages, update the checklist, verify each stage, and keep
   difficult or blocked requirements visible. Do not spend an entire task on one
   cosmetic detail while silently abandoning the rest.
6. Reconcile every requirement before completion. Report PASS, FAIL, BLOCKED or
   NOT TESTED, with evidence, limitations and concrete continuation steps.

The initial guide-adoption audit and outstanding work are in PROJECT_AUDIT.md.
Update verified facts when architecture changes; do not turn assumptions into
permanent instructions.

## 3. Verified workspace and architecture

- This workspace root currently has **no Git repository**: `git status --short`
  returns “not a git repository.” Do not initialize Git, invent a branch, claim a
  clean root diff or reset work as part of routine discovery. Several external
  directories have their own Git histories; inspect those independently.
- `web/` is the existing vanilla JavaScript/HTML/CSS application. `web/app.js`
  coordinates navigation/lobby/settings; `web/arcade.js` launches free practice.
  Do not assume React, Vite, TypeScript, Cloudflare Pages or a Unity source build.
- `server/index.js` provides the local HTTP API. `server/store-core.js` contains
  shared account, economy and room logic; `server/store.js` persists local state
  and chat media through Node SQLite. Default data is `data/game11.sqlite`;
  `DATA_DIR` can override it. Preserve WAL-safe backups and use one application
  server per database. Isolated QA data belongs under `output/`, never `data/`.
- `cloudflare/worker.js` uses the same StoreCore in a SQLite Durable Object.
  Local SQLite and the cloud database are separate stores, not synchronized copies.
- Main local UI/API convention: port 3111. `scripts/arcade-server.mjs` serves
  `/games/` on `127.0.0.1:3113`; include `index.html` in game URLs. Inspect current
  processes/ports before starting or stopping anything.
- Android is a Java WebView app under `app/`, package `com.game11.hub`.
  `ResourceInstaller.java` and `ResourceFiles.java` download/hash/cache a pinned
  resource manifest before login. `MainActivity.java` owns interception, MIME,
  navigation, orientation and native bridges. Do not assume media is inside the
  thin APK or that a new web deployment updates an already installed native APK.
- Existing card/board/social functionality also lives here. Regression coverage
  must preserve Carta, Ronda, Dama, XO, space deduction, chat, profiles, cosmetics,
  tournaments and wallet behavior when shared systems change.

### Actual game boundaries

| Game/mode | Source and integration | Boundary to preserve |
| --- | --- | --- |
| مطاردة المدينة — free practice | `web/runner-source.js`, `web/arcade.js` | Local practice, optional robot; no account stake/reward |
| Runner-versus-catcher | `web/chase-simulation.js`, StoreCore, `web/runner-match.js` | Authenticated two-player `chase` rooms; explicit role assignment |
| Competitive score race | Same shared simulation; `createRace`, room kind `race` | Independent scores/coins/lives, pass-through opponent, distinct from chase |
| Gladihoppers / المبارزين | `web/games/gladihoppers/`, `web/gladi-controls-source.js` | Compiled Unity WebGL game with a wrapper/touch adapter |
| Game11 Arena / حلبة الأطلس | `web/arena-source.js`, `web/arena-simulation.js` | Separate Three.js game with practice and online `arena` rooms |

`gladihoppergames/` and `reference/gladihoppers-source/` do not currently provide
the editable Unity C# scripts/scenes/project needed for an internal rebuild.
Do not claim Arena improvements changed Gladihoppers' internal animations,
physics, original gear unlocks, translation or multiplayer. Preserve the original
practice game. Source-dependent work remains blocked until suitable source or
another explicit implementation decision is available.

## 4. Rendering, art direction and performance

Use existing Three.js architecture and compatible libraries where they materially
help. Source modules include `web/runner-world-source.js`,
`web/runner-characters-source.js`, `web/character-ik-source.js`,
`web/runner-coins-source.js`, `web/game-effects-source.js` and
`web/arena-animation.js`. Edit source, then rebuild; do not hand-patch bundles.

For Runner, pursue an inhabited Arabian Nights medina: varied architecture,
zellige, shops, restaurants, markets, illuminated windows, lanterns, palms,
cinematic sky, detailed roads, buses/cars, environmental effects and layered
sound. Arena needs its own cohesive setting and composition. Existing primitive
geometry or a realistic texture alone is not proof of a premium result. Inspect
texture scale, UVs, lighting, exposure, depth, silhouettes and actual game cameras.

Reuse InstancedMesh/InstancedBufferGeometry or batching for repeated objects,
shared geometry/materials, object pools and optimized asset loading. Bound lights,
shadows, particles, DPR, texture resolution and memory. Measure draw calls,
triangles, frame-time distribution, load time and stability on representative
scenes. Document device/viewport/quality/duration; desktop emulation is not a
physical low-end-phone test. Do not claim ASTC/PVRTC/KTX2 or native GPU compression
because a WebP file or quality switch exists.

Preserve immutable supplied/generated originals and provenance. Optimized GLB and
WebP derivatives coexist with older FBX/PNG files. `web/assets-manifest.json`,
`web/.assetsignore` and Gradle packaging exclusions have different purposes;
do not delete displayed media or original game assets just to reduce APK size.

## 5. Character identity and animation contract

Inspect each model's skeleton, normalized skin weights, bind axes/scale, clips,
root motion, transitions, hand/foot contacts and collider before editing it.
Verify complete cycles and action transitions from front/side/gameplay cameras;
static bone counts or limb-length tests alone do not prove good deformation.
Reuse superior source animation. Do not fake crouching by scaling down a model.

Current catalog: `web/runner-character-catalog.js`. GLB metadata verified during
the audit:

| Stable ID | Current display identity | Asset / source facts |
| --- | --- | --- |
| `rigged-pete` | الزومبي المعرج | `player-rigged.glb`; 100-joint skin; Run, Jump, Idle, Slide |
| `moroccan-red` | ولد الحومة | `moroccan-boy-red.glb`; supplied file has no skin/clips; runtime auto-rig |
| `moroccan-teal` | ولد المدينة / Son of Medina | `moroccan-boy-teal.glb`; no source skin/clips; excluded from selectable choices; original retained |
| `classic` | فارس الليل / Dark Knight | `classic-runner.glb`; 65-joint skin; Run, Jump |
| `atlas-knight` | فارس الأطلس | Reuses classic rig/clips plus attached outfit pieces; not a newly sculpted human |

Runtime assets above are under `web/games/subway-runner/assets/`. Original Pete
inputs are under `reference/rigged-player/`; conversion scripts include
`scripts/player-prep-browser.js` and `scripts/classic-prep-browser.js`.

Designated catcher is `classic` in competitive chase, including after role swaps.
Enforce this in server/shared logic, not by tint or model appearance. Runner
selection currently allows `rigged-pete` and `moroccan-red`. Free practice also
offers `classic` and `atlas-knight`; save practice selection independently from
competitive character preferences. Never reintroduce Son of Medina into choices
without a new user instruction.

Classic-derived characters currently have no authored crouch: slide is hidden and
their higher jump is supported by simulation. Any future crouch must have a real
pose and matching collision envelope. Keep deliberate Zombie identity separate
from actual broken rigs. The new guide's reference to a green “Darknight” conflicts
with the verified catalog above: record/resolve the intended identity before
renaming, recoloring or reassigning roles; do not silently guess.

## 6. Gameplay, multiplayer, controls and economy

- Simulation/server authority owns outcomes, positions, collisions, timing and
  wallet changes. Presentation motion/IK must not change collision coordinates.
  Preserve `chase-v1.js` compatibility for persisted legacy matches.
- Current V2 simulation uses a fixed 60 Hz step. Chase has two 45-second legs on
  the same seeded course with role swaps. Race is a distinct 90-second mode,
  three lives per player and distance plus token scoring. Consult actual source
  and tests for thresholds; do not redesign rules from this short description.
- Specify/test starts, readiness, scoring, ties, crashes, resets, disconnects,
  capture/escape, stale snapshots, replays and settlement exactly once. Shared
  paid rooms use existing 10+10 coin entry and 20-coin pot rules. Free practice
  must never call paid-room/award paths or mutate the wallet.
- Score-race opponent appearance must visibly satisfy the low-opacity/glow and
  red-border requirement; a red emissive material alone is not acceptance proof.
  Opponents are pass-through and each player's coins remain independent.
- Test keyboard, mouse, swipe, held/multi-touch buttons, release/cancel/blur,
  backgrounding, portrait/landscape and browser/native Back behavior. Local bot
  practice, same-device two-human play and two network clients are different
  capabilities. Do not call one evidence for another.
- `web/runner-match.js` bridges authenticated rooms to isolated iframes. Preserve
  source/origin checks, command validation, sequencing and token isolation.
  Current transport is bounded HTTP polling/prediction; do not claim WebSockets.
- Cannon-es is available; currently Arena uses it for cosmetic debris. Use physics
  where useful without making competitive outcomes nondeterministic.

## 7. Audio, official coin, lobby and administration

- Official crowned green/gold 10-coin model exists at `web/models/coin-ten.glb`
  and the Runner assets directory. Its GLB has seven meshes and is instanced by
  `web/runner-coins-source.js`. Do not substitute a generic flat coin silently.
- `web/game-audio-source.js` currently selects the first audible pickup excerpt,
  capped at 0.32 seconds with fade and three sample voices. Verify actual repeated
  playback, mute, interruption, backgrounding and cleanup, not just the cap value.
- `web/runner-radio-catalog.js` lists four supplied tracks. `server/radio.js`
  handles `/api/runner-radio`; writes require real server admin authorization,
  allowed catalog IDs and persistence/audit. `server/game-settings.js` similarly
  governs practice bots. Never expose secrets or trust client-only admin checks.
- Preserve Darija/Arabic naming and RTL typography. Free-category artwork exists
  at `web/images/practice-badge.png`, used by the lobby in `web/app.js`. Clearly
  distinguish practice from coin games. Keep cosmetic ownership/equip/preview
  states truthful; free Arena palettes do not prove a complete premium wardrobe.

## 8. Dependencies and external skills

Verified installed: Node 22.13.1, Three.js 0.180.0, cannon-es 0.20.0,
Wrangler 4.151.0 and esbuild 0.28.2. Node engine minimum is 22.13.0. Recheck before
relying on versions. esbuild is available locally but not a direct dependency in
root package.json; record the build reproducibility gap rather than silently
upgrading dependencies. No root lint/typecheck scripts are currently defined.

Existing candidates are already isolated in `reference/`; do not clone duplicates.
Their exact remotes, local commits, license findings and purposes are recorded in
PROJECT_AUDIT.md. Relevant locations:

- `skill-codex-chasexu/animation-systems/`: real-time skeletal animation guidance.
- `mengto-skills/agent-skills/game-development/`: rigged assets, mobile Three.js,
  audio, performance and game QA; `game-combat/` has combat-animation guidance.
- `3d-web-game-dev-skills/`: environment/modeling patterns; inspect APIs first,
  because some examples use Babylon.js rather than this project's Three.js.
- `skill-blender/`: sparse checkout, Blender Lab MCP workflow. No Blender tool
  connection was exposed in this audit; `blender` was not on PATH. Do not claim
  Blender modeling/rigging/export happened without a working connection/output.
- `skill-tripo/`: remote third-party generation proxy; not a local rigging library.
  Do not upload private assets, assume free credits, buy services, or request
  pasted keys. Obtain any required spending/data-sharing authorization.
- `skill-2d-sprites/` and `skill-character-animation/`: sprite workflows; not
  automatic fixes for real-time 3D skeletons.
- `skill-universe/`: skill-management dashboard. `skill-animation/`: video/
  Remotion styles. Neither is a direct 3D gameplay animation runtime.
- `codex-game-skills/`, `reverse-engineering-skills/`, `subway-surfers-unity/`,
  other reference directories and root `rea/` also exist; read relevant local
  instructions before use. Compiled extraction is not editable-source recovery.

For every selected external resource, inspect actual instructions/source,
requirements, compatibility, local/upstream freshness and license. A local commit
date is not proof of ongoing maintenance. Some candidates lack an identified root
license; do not call them MIT or copy/distribute their code without verification.
Preserve source/provenance and applicable notices in THIRD_PARTY.md. Report what
was inspected versus actually applied. Follow installed image-generation and
browser-use skills when those workflows are required.

## 9. Commands, validation and completion gates

Use project scripts and the existing lockfile, not global/unpinned upgrades:

```powershell
npm start                       # local UI/API; protect the selected DATA_DIR
npm run dev:arcade               # local game asset origin on 3113
npm test                        # node --experimental-sqlite --test server/*.test.js
npm run build:runner             # Runner source -> games/subway-runner/game.js
npm run build:arena              # Arena source -> games/game11-arena/game.js
npm run build:gladi-controls     # wrapper touch adapter only
npm run build:graphics           # coin/pack preview code, when changed
npm run build:assets             # regenerate pinned media/game manifest
.\gradlew.bat :app:assembleDebug --console=plain
npm run check:cloudflare         # dry run; does NOT publish
```

Choose relevant meaningful tests/builds, then real gameplay/visual/audio checks.
Do not rebuild release assets for a documentation-only task. Check console and
asset failures, complete transitions, responsive controls, actual previews and
regressions. Use isolated test accounts/data and retain evidence under
`output/playwright/`. Prior scripts and logs there are historical evidence;
re-read them before reuse and label what was actually rerun. Close owned temporary
test resources while preserving the user's preview servers and unrelated work.

The prior release record is `output/release67-verified.json` and
RUNNER_ARENA_6_1.md, not acceptance of this new guide. It records 6.1.1/code 27,
148 resources and a verified APK hash via resumable download. Physical-device
quality/performance and reliable single-connection download were not established.
Do not claim full automated checks, campaign coverage, production quality or
deployment success from file existence, a dry run or an earlier report.

Every substantial final report must include changed files/systems, requirement
statuses, actual tests/build/gameplay evidence, resources used, remaining defects
and next steps, and the real deployment status if applicable. If scope remains,
provide a precise continuation checklist instead of calling the task complete.

## 10. Data, Git and deployment safety

Preserve user work, immutable originals, database state and credentials. No force
pushes, resets, history rewrites, broad deletions or unrelated commits. Keep
`data/`, `.dev.vars`, OAuth configs and secret files out of logs and external
tools. Never hard-code credentials, invent admin access or change the configured
admin users for QA. Payments/withdrawals and external OAuth/push services require
their actual provider setup; never replace an absent integration with success UI.

Publication requires explicit authorization applicable to the current task. This
instruction file does not authorize deployment. Before remote writes verify the
actual authenticated account and target; the two services use different accounts:

| Service | Configuration / target | Data identity to preserve |
| --- | --- | --- |
| Main app | `wrangler.jsonc`; `broad-hall-8f9c`; account `cf8bc0b763a5de7b2347994a60966100` | Durable Object binding `GAME11`, class `Game11`, instance `game11-v1`, migration `game11-v1` |
| Downloads/games | `cloudflare/wrangler.downloads.jsonc`; `game11-downloads`; account `27dc434eeeb329be7edf8b2d94e83ac6` | `RELEASES` binding, bucket `game11-releases`, APK key `downloads/game11.apk` |

Configured app origin:
`https://broad-hall-8f9c.nomdutilisateur2q.workers.dev`.
Configured download/arcade origin: `https://game11-downloads.game11.workers.dev`.
These are configured targets, not a promise of current uptime.

Authorized release order:

1. Validate source/tests/gameplay and build the affected bundles.
2. Reconcile `web/version.json`, `web/updates.js`, Android version/code and Worker
   release metadata. Generate the final resource manifest and APK; verify their
   agreement, app ID, signer and upgrade compatibility. Archive the previous APK.
3. Upload final game assets with `scripts/publish-arcade.mjs`; it isolates R2
   credentials. Do not mutate build files while uploads run. For other R2 CLI
   calls, scope `XDG_CONFIG_HOME=C:/Users/ayman/.config/game11-r2` to that command;
   do not overwrite the main account's credentials.
4. Upload the APK to the correct bucket/key. Deploy the download Worker only if
   needed. Wait for success before advertising the new app release.
5. Deploy the main Worker through the verified project Wrangler workflow with
   existing bindings/migrations and appropriate variable preservation.
6. Verify live version, every required asset, relevant runtime behavior, downloaded
   hashes, byte ranges and authenticated guards. Distinguish full and resumed
   transfers. `output/verify-release67.mjs` is a prior verifier, not universal proof.

R2 avoids the Workers static per-file limit; it does not eliminate quotas, costs
or first-download latency. Keep publication evidence/version facts current in
release documentation rather than copying stale version numbers from older docs.


<!-- UAAEOS activation v1 -->
## USE UAAEOS activation

When the user says USE UAAEOS, use the installed uaaeos command. Identify the latest explicit objective from the conversation and preserve its exact text in a temporary UTF-8 file. Run uaaeos activate --root . --request-file <file>. For bare activation with no identifiable objective, run uaaeos activate --root . and follow its selected unfinished task or concise question.

Read the returned checkpoint and applicable instruction paths. For a compiled draft, finalize project-specific stages, prerequisites, applicability and checks with task refine while retaining every source requirement. Continue the compiled contract in the same host session through scoped authority, jobs, evidence, review and completion. Inspect errors, repair safely, revalidate affected requirements and keep external blockers explicit. Preserve the returned state/project/task identity for recovery. Use supported measured routing and leave unknown prices, tokens and provider capabilities explicit. A compiled prompt alone does not establish execution or delivery.
<!-- end UAAEOS activation v1 -->
