# Game11

## Moroccan Rail Runner recovery

**عدّاء السكة** is the portrait Moroccan railway runner in Free Practice. It shares the game's deterministic Three.js lane simulation and has its own Game11 scenery, courier, pickups and audio. The web app runs on port 3111 and starts the isolated game asset listener on port 3113. Start both with `npm start`, then open the lobby or `http://127.0.0.1:3113/games/moroccan-rail-runner/index.html`.

The public 6.3.1 release passed package checks and a short local browser gameplay smoke; cold asset delivery, physical-device upgrade, and reference-level visual quality remain open. Start with the [November 7 source-of-truth audit](RAIL_RECOVERY_BASELINE.md), then use the [development plan](DEVELOPMENT_PLAN.md), [task tracker](TASK_TRACKER.md), [skills registry](SKILLS_REGISTRY.md), [progress log](PROGRESS_LOG.md), [quality gates](QUALITY_GATES.md), [performance report](PERFORMANCE_REPORT.md) and [asset catalog](ASSET_CATALOG.md). The [technical record](SUBWAY_MEDINA.md) preserves earlier work.

One Android app with a Moroccan Darija (Arabic, RTL) dashboard, Hez 2, Ronda, Dama, and Tic Tac Toe. The dark teal/gold interface follows the supplied Moroccan storyboard, with colorful game tiles, game detail pages, profiles, results and online tables. The original APKs are not installed or launched. The APK contains the interface and card artwork; the shared backend controls gameplay and accounts.

## Included

Version 5.0 adds a separate private inbox, release-news feed, result-based XP,
rarity-labelled unlockable cosmetics, supplied fire GIF effects, admin self-style
controls and an atomic virtual-coin journal. Payments and cash withdrawals are
disabled until a supported provider is configured. See [Community release](COMMUNITY_RELEASE.md)
for privacy, retention, progression and verification details.

Version 4.9 rebuilds the profile and chat presentation around the supplied emerald
background and gold/silver emblems. Shared avatar geometry prevents clipping of
admin-granted frames, and six generated portrait presets replace generic glyphs.
The profile has working avatar, statistics and award tabs with real account data.
Android users must install build 14 to receive these bundled interface changes.
Visual checks cover 320px, 390px and desktop layouts; all 45 server tests pass.


Version 4.8 adds server-authorized admin moderation, player reports, private support
tickets, the supplied glossy spade coin, automatic achievement badges and premium
chat styling. Admin access is configured for the
existing MasterOgway999 login. It also includes secure owner activation, account
coin tools, expiring password-reset links, avatar/photo controls, game suspension
read-only spectating, admin audio review and a bot-filled test lab for 1v1, 2v2 and
Among-style multi-seat checks, soft tap sounds, screen transitions and coin transaction animations. See [Admin guide](ADMIN_GUIDE.md) for the full workflow.

Version 4.3 adds an independent, original-art web adaptation of the Among Us-style
rules reviewed in AI0702/Among-Us-clone. It runs through the existing Cloudflare
backend, not the upstream Python/LAN runtime. Rooms support 4-10 players, adjustable
capacity, and host-only manual start without waiting for every slot. See
[Among gameplay and verification](AMONG.md). The supplied lobby track plays at 12%
volume after a user gesture, with its own mute/volume controls; it pauses during
matches, microphone use, chat playback, and when the app is backgrounded.

Version 4.2 uses the supplied emerald frame background, a dedicated open-tables page, persistent table chat with quick replies, and a message composer that switches between text and voice recording. Voice notes use a 64kbps target with speech processing. Settings includes an update check and Android APK download. Chat voice notes expire after 24 hours; live calls remain opt-in and audio-only. See [social/audio details and TURN setup](SOCIAL_AND_AUDIO.md).

- Accounts with password login and 100 virtual coins on registration.
- Coins, wins, losses, points, and the last 50 match results on the dashboard.
- Public tables and private six-digit invitation codes.
- Carta: 2-4 players, five cards per player, stacking twos, suit selection on sevens, replay on tens, skip on twelves with 3-4 players.
- Ronda: two-player duel, capturing sequences, direct-capture and sweep bonuses, automatic pair/triple declarations, and a target of 41 points.
- Dama: two players, mandatory chained captures, backward captures, flying kings, promotion and draw detection. Movement adapted from gartz/draughtsjs.
- Tic Tac Toe: two players, circle starts, three in a row wins, full-board draws refund both entries. Winning combinations adapted from mirokrastanov/TicTacToe, with ninth-move win detection fixed.
- Entry fee of 10 coins per player, charged when a card/board table fills or the Among host starts. Card/board winners receive the whole pot. Among divides the pot among the winning team, excluding players who left. A two-player match changes the winner's balance from 100 to 110 and the loser's from 100 to 90.
- Server validation of turns/cards, private hands, version checks against repeated actions, atomic wallet/result persistence in SQLite, reconnectable matches, and 90-second turn deadlines.
- Waiting tables can be left without paying. Abandoning a running game forfeits the entry fee; in 3-4 player Carta the remaining players continue. A blocked Carta draw refunds all entries.

Coins have no cash value. There are no purchases, withdrawals, or payment integrations.

## Run locally

Requires Node 22.13 or newer (SQLite is built into this Node version).

```powershell
npm start
```

Open http://localhost:3111. Two independent browser sessions can create separate accounts and join the same table. Use the same credentials to resume an account on another device.

For phones on this computer's Wi-Fi, the current server address is `http://10.20.73.20:3111`. The address may change when the network changes. Windows Firewall and the Wi-Fi network must allow inbound TCP 3111. The server must remain running.

The Android app's settings button accepts the server address. Debug APKs allow private-network HTTP for testing; release builds require HTTPS. Once configured, register or log in, create a table, and share its code. All five games run inside Game11.

The SQLite database is in `data/game11.sqlite`. Do not delete it unless resetting all accounts and matches is intended. Back up the data directory while the server is stopped. Start only one server process per database.

## Android build

```powershell
.\gradlew.bat assembleDebug
```

APK: `app/build/outputs/apk/debug/app-debug.apk`.

`app/build.gradle` stages `web/` into generated assets with a Gradle Sync task, excluding `downloads/` so the APK never contains its own downloadable installer. The old bundled installers in `app/src/main/assets/games/` are not packaged. Microphone permission is requested when starting live voice or a voice note. Profile images use the system file picker. Android updates open the APK download in the browser; installation uses the phone's normal installer.

## Public multiplayer deployment

The configured Cloudflare Workers origin is https://broad-hall-8f9c.nomdutilisateur2q.workers.dev . See [Cloudflare setup](cloudflare/README.md) for its local runtime, authentication, and publishing commands. This uses cloud SQLite storage in a Durable Object instead of the local Node database. The current Android source defaults to this public server; a previously saved server setting still takes precedence. See [the implementation checklist](IMPLEMENTATION_6_2.md) and [current audit](PROJECT_AUDIT.md) for tested changes and remaining quality gaps; source version metadata alone does not prove a publication succeeded.

The public Worker is independent of this computer. Accounts created on the local Node server are separate from cloud accounts. The following Docker instructions are an alternative deployment option.

The included Dockerfile and Compose file run the same backend with persistent storage:

```sh
docker compose up -d --build
```

On a server with a domain, run Caddy using the included `Caddyfile` and set `GAME11_DOMAIN` to that domain. Caddy terminates HTTPS and forwards to port 3111. Keep the database volume persistent and configure the Android app with `https://your-domain` on each phone. For production, bind Docker's published port to `127.0.0.1:3111:3111` and expose only the HTTPS proxy. A release APK must be signed with the owner's signing key before distribution.

Configuration: `PORT` (default 3111), `DATA_DIR` (default `data/`), and optional `ALLOWED_ORIGIN` for a separately hosted browser frontend. The Android asset origin is already allowed. The browser frontend served by the backend uses its own origin automatically.

This is a playable initial implementation for a small group. It does not yet include email verification, anti-multi-account controls, or horizontal scaling. A player who reaches fewer than 10 coins cannot enter another paid match; no unsolicited daily coin refill is implemented.

## Gameplay reference and differences

This is a rebuild, not recovered original source code or a byte-for-byte reskin. The 40 card-face images and back were recovered from the supplied Carta archive (`res/drawable-hdpi-v4/s_*.png`). No original advertising code, analytics, account credentials, or third-party multiplayer services are reused.

Hez 2 special-card behavior was cross-checked against the developer's published rules: https://play.google.com/store/apps/details?id=com.bendev.ronda.tabbaq

Ronda capture behavior was cross-checked against https://sites.google.com/view/rondacombat/rule-en and https://www.pagat.com/fishing/ronda.html . The implemented duel variant automatically announces combinations and settles their points at the end of the three-card batch. It excludes bluff declarations, challenge rules, and 5/10-point counter-captures. These differences are also shown in the in-app rules. Four-player Ronda partnerships are not implemented; 3-4 player support is currently in Carta.

## Verification

```powershell
npm test
```

Tests cover legal moves, special cards, hidden hands, full simulated games, deck conservation, entry fees, duplicate actions, payouts, timeouts, cancellation, persistence after restart, CORS, authentication, and full matches for all four games between independent HTTP clients. New board tests cover forced capture chains, backward captures, kings, promotion, quiet draws, invalid/duplicate cells, ninth-move wins and refunded draws. Darija browser screenshots are in `output/darija-*.png`; the browser check played Dama and Tic Tac Toe between isolated accounts and checked layouts at mobile and desktop widths.

See [third-party sources and adaptations](THIRD_PARTY.md) for the two requested GitHub projects and their MIT notices. Their old local-only interfaces were adapted, not embedded as separate apps. There is no AI opponent in this online version.

Lucide icons are vendored in `web/vendor/`; their license is included there. To refresh the vendored distribution after changing its pinned version, run `npm ci` and copy `node_modules/lucide/dist/umd/lucide.min.js` and its license into that directory.
