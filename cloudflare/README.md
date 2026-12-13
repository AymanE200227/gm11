# Cloudflare deployment

Target: `https://broad-hall-8f9c.nomdutilisateur2q.workers.dev`

Version 4.8 adds moderation, private support, admin audio review, the bot-filled
test lab, automatic achievement badges, premium chat styling, tap sounds, screen transitions and coin transaction animations. `ADMIN_USERS` in the Wrangler configuration authorizes the existing
`masterogway999` account; display names do not grant permissions. A one-time
`OWNER_SETUP` secret activates its password. See [Admin guide](../ADMIN_GUIDE.md).
The 45-test suite, local browser account tools/spectator/audio/test-lab checks and
Android 4.8 build pass.

Published 4.4 as `55670ed0-bac3-4f6f-ab44-21dd99a74f60`. Public checks confirm
backend/release 4.4, new assets and APK availability, non-admin API rejection, and
private support retrieval. Positive admin actions were tested locally with test
accounts; the owner's production password was neither requested nor used.

Version 4.3 adds the Among-style game with host-start 4-10-player rooms, landscape gameplay and soft lobby music. It retains the 4.2 emerald artwork, combined text/voice composer, table previews, tables page and update flow. Android 4.3 uses this server by default. Voice notes expire after 24 hours; live calls still need TURN for the most restrictive mobile networks. See [social and audio details](../SOCIAL_AND_AUDIO.md) and [Among rules](../AMONG.md). The existing Durable Object namespace and `game11-v1` identity preserve cloud accounts and balances.

The 4.3 local suite passed 30 tests; a four-account browser game passed movement, tasks, meetings, chat and team payouts. Portrait/landscape/desktop layouts and canvas pixels were checked. Debug APK 4.3 builds successfully. The earlier 4.2 public gameplay/social checks passed, but its last full WAV-download check was interrupted by a connection reset; do not treat that download as verified.

The Worker serves the game UI and API together. A SQLite-backed Durable Object holds the shared account/match state, serializes moves, and schedules persistent alarms for turn deadlines. No external database credentials or D1 setup are required. SQLite-backed Durable Objects are available on Cloudflare's free plan, subject to its daily compute, request, and storage limits.

## Commands

```powershell
npm ci
npm run check:cloudflare
npm run dev:cloudflare
```

Local Cloudflare URL: `http://localhost:8787`. The original Node server remains available with `npm start` on port 3111.

Run the HTTP integration suite against the local Cloudflare runtime in another terminal:

```powershell
$env:GAME11_TEST_BASE = 'http://127.0.0.1:8787'
node --experimental-sqlite --test server/http.test.js
Remove-Item Env:GAME11_TEST_BASE
```

The suite creates three test accounts and completes all four games, checking private hands, entry charges, duplicate requests, and coin conservation.

## Publish

Before publishing an Android update, align the version in `app/build.gradle`, `web/version.json`, `web/updates.js` and the Worker health response, then build and copy the installer:

```powershell
.\gradlew.bat assembleDebug
Copy-Item -LiteralPath app/build/outputs/apk/debug/app-debug.apk -Destination web/downloads/game11.apk
```

The Settings update button reads `/version.json`. Android opens `/downloads/game11.apk` in the browser for installation; the web version offers a page refresh. Downloaded APKs are excluded from Android assets by the build's staging task.

```powershell
npx wrangler login
npx wrangler whoami
npm run deploy:cloudflare
```

Sign into the Cloudflare account that owns the target Worker. Deployment changes that Worker's root URL from the previous APK response to the Game11 application. The configuration creates its `GAME11` binding and SQLite namespace through a migration. Cloudflare keeps deployed Worker versions; local account data in `data/game11.sqlite` is not automatically imported into the new cloud database. New cloud accounts receive 100 coins.

Verify `/health` returns JSON with `runtime: "cloudflare"` and `storage: "durable-object-sqlite"`, then test account creation and a two-player game. In the Android app's settings, use the HTTPS target address after deployment succeeds.

For version 4.3, confirm `/health` includes `version: "4.3"` and five game IDs including `among`. Worker assets and Durable Objects can finish deployment at different times. Run `node cloudflare/among-smoke.mjs https://broad-hall-8f9c.nomdutilisateur2q.workers.dev` for the new four-account host-start, hidden-role, movement and team-payout flow plus music/APK metadata and prefix checks. The broader `cloudflare/smoke.mjs` tests the original four games and social features; its final full WAV downloads can be slow on limited connections.

## Operational limits

This implementation keeps accounts and matches in one serialized object and one state document, suitable for small-group testing. It is not sharded for large concurrent audiences. The UI polls the API, so active players consume the free request quota. Free-plan limits are not a promise of unlimited hosting. Finished rooms and expired sessions currently remain in the state document; add retention/archival and database normalization before sustained public use.

Sources: https://developers.cloudflare.com/durable-objects/platform/pricing/ and https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/
