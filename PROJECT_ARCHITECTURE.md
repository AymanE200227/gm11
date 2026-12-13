# Game11 architecture map

Verified from source and workspace state on 2026-11-10. This is a source map,
not proof that every configured remote service is currently available.

## Runtime and data flow

```text
Browser
  web/index.html + web/app.js + web/*.js/CSS
       |
       +-- local: server/index.js -> Store -> StoreCore -> data/game11.sqlite
       |                       \-> server/local-arcade.js (port 3113)
       |
       +-- deployed: cloudflare/worker.js -> Game11 Durable Object
                                             -> StoreCore -> Durable Object SQLite
       |
       +-- free-practice iframe via web/arcade.js
             local: http://127.0.0.1:3113/games/<id>/index.html
             deployed: separate game/download origin

Android
  app/src/main/java/com/game11/hub/MainActivity.java
       -> ResourceInstaller fetches and verifies the pinned manifest
       -> WebView serves app resources from its local app origin
       -> MainActivity handles navigation, Back, orientation and native bridges
       -> API target is configured separately from the cached game assets
```

The local SQLite database and the Cloudflare Durable Object database are
independent stores; there is no implicit synchronization. `StoreCore` is shared
logic, but persistence, deployment, and account data are not shared. The
Cloudflare Worker serializes state through a SQLite-backed Durable Object. The
current network game transport uses bounded HTTP polling/prediction, not
WebSockets.

## Game and mode boundaries

| Surface | Entry/source | Server and asset boundary |
| --- | --- | --- |
| Hez 2 / Carta, Ronda, Dama, Tic Tac Toe | `web/app.js`; shared rules in `server/games.js` and `server/boards.js` | Authenticated rooms and server-owned settlement through `StoreCore` |
| Among-style ship game | `web/among.js`, `server/among.js` | Authenticated, server-authoritative `among` rooms |
| Competitive chase and score race | `web/runner-match.js`, `web/chase-simulation.js` | Authenticated `chase` and `race` rooms; distinct rules and settlement |
| Game11 Arena | `web/arena-source.js`, `web/arena-simulation.js` | Separate Three.js practice/runtime and authenticated `arena` rooms |
| مطاردة المدينة / free practice | `web/games/subway-runner/index.html`, `web/runner-source.js` | Local practice path; does not award account coins or use paid-room settlement |
| عدّاء السكة / Moroccan Rail Runner | `web/games/moroccan-rail-runner/index.html`; built from `web/subway-clone-source.js` by `scripts/build-moroccan-rail.mjs` | Public-safe Game11 Medina assets, forced Medina layout, separate-origin free practice |
| Gladihoppers | `web/games/gladihoppers/`, `web/gladi-controls-source.js` | Original compiled Unity WebGL build with an editable wrapper; no internal editable Unity source is present |
| Separate Subway Surfers reconstruction | `web/games/subway-surfers-clone/`; local build from `web/subway-clone-source.js` | Local-review-only. Extracted third-party assets are excluded from the public asset manifest and upload path pending rights clearance |

`web/arcade.js` currently lists Gladihoppers, `subway-runner`,
`game11-arena`, and `moroccan-rail-runner`. The separate
`subway-surfers-clone` is not that public catalog entry. The Moroccan Rail
Runner and local Subway reconstruction share a source module but use separate
build flags, asset directories, manifests, and distribution rules.

## Build and release surfaces

- `package.json` defines the Node test suite, game bundle builds, local servers,
  Android-adjacent asset scripts, and Cloudflare dry run/deploy commands.
- `scripts/build-moroccan-rail.mjs` builds the Moroccan Rail Runner with
  `__MEDINA_PUBLIC__=true`, checks its release allowlist, and copies only the
  approved Game11 assets.
- `package.json` currently declares esbuild as a direct dev dependency. Older
  instruction text claiming it is not direct is stale.
- `web/version.json`, `web/updates.js`, Android Gradle version fields, resource
  manifest, and Worker release metadata must agree for a release.
- The main app Worker and the R2-backed arcade/download Worker have different
  configured accounts and targets. A dry run is not publication evidence.

## Discovery limitations

The local root is not a Git repository. The current Android/game version fields
read as 6.3.0/code 29, but the latest inspected live verification is the dated
November 7 record; no live deployment was rechecked in this audit. No app,
server, database, or release configuration was changed for this architecture
review.
