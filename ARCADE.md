# Game11 Arcade

Current architecture (2026-10-28): three free-practice games are available:
original compiled Gladihoppers, Three.js Medina Runner and separate Game11 Arena.
Paid `chase`, `race` and `arena` rooms use shared deterministic simulations;
Runner collisions use metre-based fixed-step kinematics, not cannon-es. Arena
uses cannon-es for cosmetic debris. The original Unity game's internals remain
source-blocked. All three game paths are served from R2 and included in the
pinned installer manifest. See PROJECT_AUDIT.md and IMPLEMENTATION_6_2.md for
fresh evidence and limitations. The text below records the earlier arcade pass.

Lobby includes Gladihoppers and Subway Runner as solo games with no wallet
stake or multiplayer claim. The existing five online games remain available.

Gladihoppers comes from the user-supplied gladihoppergames checkout. The loader
restores the original Unity SDK bridge, including its ad-blocked startup path.
Failed SDK reward calls return false. The compiled game itself is unchanged.

Subway Runner adapts the supplied johnzieman Unity character prototype for the
browser. It uses the Akai model, running and jumping FBX animations, Three.js
rendering and cannon-es collisions. Its new loop includes lanes, jump, slide,
trains/barriers, collectible coins, pause, retry and a per-device best distance.
It is not an official Subway Surfers build or an unchanged Unity export.

Games are hosted from the existing R2 release bucket on the separate
game11-downloads.game11.workers.dev origin. Frames have no access to the app's
authentication storage. The public route only serves the two named game paths.
App camera/microphone access remains restricted to the main application origin.

The APK's pinned first-install manifest includes both game packs. Android
downloads, hashes and caches these before login; game-origin requests are served
from that verified cache. Unchanged files can be copied from the previous
verified version rather than downloaded again. Browser games use HTTP caching.

Local preview: npm run dev:arcade serves game files on 127.0.0.1:3113. The normal
start-local.ps1 starts it automatically when that port is free.

Build runner with npm run build:runner. Upload game packs with
node scripts/publish-arcade.mjs (or append subway-runner/gladihoppers). This uses
the already configured isolated R2 account; it does not change backend bindings.
Deploy its route through cloudflare/wrangler.downloads.jsonc. The main app and
account/chat data retain their original Worker/Durable Object configuration.

Verification: real embedded launch for both games, runner movement and scoring,
pause/resume/touch commands, Gladihoppers tutorial interaction, wallet unchanged,
Back cleanup, 81 backend tests, route/range checks and Java cache-reuse checks.
Native first-install and physical phone controls still need device QA.
