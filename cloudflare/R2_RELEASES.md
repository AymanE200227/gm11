# R2 APK Hosting

The current release is recorded below. Earlier implementation notes and artifact
counts are historical; see ../PROJECT_AUDIT.md for current scope and verification.

## Current verified release — 2026-11-11

- Version 6.3.3/code 32. Main Worker `broad-hall-8f9c` deployed as
  `0ae68434-e454-453a-9ee0-fd7ee51a9dea`; the existing downloads Worker was
  unchanged.
- Pinned resource manifest: 181 files / 293,636,745 bytes,
  `007ef72eb460606c49faef46f298546a42cbd63827a16f428cc53dbe049d0dfe`.
  The APK embeds this exact manifest.
- Moroccan Rail Runner bundle: 740,143 bytes, SHA-256
  `d2b53fa87eb4cc9b6b82b3f85ead090523390984462d463447ff17f04e10ab09`.
- APK: 3,027,449 bytes, SHA-256
  `7a846f99a5b3cf0198cb933ec9077d481aa6802a0c3108ab52920e6cbd5ccf09`.
  Application ID `com.game11.hub`, version 6.3.3/code 32. APK Signature Scheme
  v2 verifies; certificate SHA-256
  `557649fc0a3db72dcd1606249375f9dcd65d6ac399b7d30996434f4655330cad` matches
  6.3.2. The previous APK remains archived at
  `../output/releases/game11-6.3.2.apk`; this APK is at
  `../output/releases/game11-6.3.3.apk`.
- Live verification checked all 181 resource URLs, the full APK hash/size,
  HTTP 206 for a 64-byte range, 6.3.3/code 32 on `/version.json`, 6.3.3 on
  `/health`, the Moroccan Rail Runner bundle hash and the unauthenticated API
  guard (401). Evidence and rerunnable checks are in
  `../output/release-6.3.3-verified.json` and
  `../output/verify-release-6.3.3.mjs`.
- Validation: 169 server tests, 6/6 Medina tests, Moroccan Rail build, Android
  build/signature/manifest checks, Worker dry-run and live resource checks
  passed. The local browser recorded a 525-unit low-power run; draw calls fell
  substantially, but the short samples do not establish lower frame time.
- This release updates the existing Medina map; it does not include the
  requested Rabat map or Hyper3D liked assets. The Hyper3D account listing
  returned an authorization error. Physical Android upgrade and first-install
  download remain untested.

## Previous verified release — 2026-11-11

- Version 6.3.2/code 31. Main Worker `broad-hall-8f9c` deployed as
  `37690e3f-2cc5-4547-aafd-49ffe82ccf40`; the existing downloads Worker was
  unchanged.
- Pinned resource manifest: 181 files / 293,615,131 bytes,
  `b1e74e59718f8d525a67702341c6f3a785aa967c88f9dcfef86b1d12c8e0c1d0`.
  The APK embeds this exact manifest. The only two changed resource entries
  since 6.3.1 are the Moroccan Rail Runner bundle and runner GLB; both were
  uploaded and hash-verified on R2 before this release.
- APK: 3,038,199 bytes, SHA-256
  `30ce26714b185fa7d22b272dbef816b1d2d11935604cedfcf883d867152d417`.
  Application ID `com.game11.hub`, version 6.3.2/code 31. The signing
  certificate SHA-256 `557649fc0a3db72dcd1606249375f9dcd65d6ac399b7d30996434f4655330cad`
  matches the archived 6.3.1 APK. The old APK remains at
  `../output/releases/game11-6.3.1.apk`; this release is archived at
  `../output/releases/game11-6.3.2.apk`.
- Live verification matched the full APK hash and size, returned HTTP 206 for
  a 64-byte range, reported 6.3.2/code 31 from `/version.json` and 6.3.2 from
  `/health`, and rejected an unauthenticated rooms request with 401. The
  Moroccan Rail Runner index returned 200 and its public bundle SHA-256
  matched `0ec33cc22dd849bd211bbd8f4215fdff632c75984b9b085026318e06c0ce1659`.
- Validation: 168 server tests, 5/5 Medina tests, Moroccan Rail build,
  Android APK build/signature/manifest checks, and main Worker dry-run passed.
  The 5,502-unit desktop gameplay sample is documented in the lighting
  baseline. Physical Android upgrade and first-install download remain untested.

## Prior verified release — 2026-11-10

- Version 6.3.1/code 30. Main Worker `broad-hall-8f9c` deployed as
  `f909ebb1-f1ae-4d8b-81a0-d71029d85533`; the existing download Worker was
  unchanged.
- Pinned resource manifest: 181 files / 302,810,742 bytes,
  `ab831881854c578c5656dc8752ed48b0186cac9317c9db0ca8edaa5b57616b2c`.
- APK: 3,027,449 bytes, SHA-256
  `96c2539c4eb533c3d699f5f110a604822905f6d55b11bc6e4e0a76cea9a9cc47`.
  Same Android Debug signing certificate as the archived 6.3.0 APK. The old
  APK remains at `../output/releases/game11-6.3.0.apk`.
- Live verification checked all 181 resource URLs, 29 Moroccan Rail Runner
  resources, full APK SHA-256, HTTP range response, unauthenticated API guard
  and exclusion of the local-only Subway clone. Evidence:
  `../output/moroccan-rail-cloudflare-verified.json`.
- Validation: 167 server tests, Moroccan Rail build, Android build, Worker
  dry-run, and a short local browser run (78 points / 10 pickups). Cold
  288.78 MiB first-install download and physical Android upgrade remain untested.

## Verified corrective release — 2026-10-28

- Version 6.2.0/code28; APK 3,032,012 bytes, same existing v2 signing certificate.
- SHA-256: `8655b2095fdff501dbeaa332d29c2c4a4e551599273c6fdc0c545fc7ddf5e711`.
- All 148 downloadable resources retained (232,069,883 bytes); pinned manifest
  `eca59fa38e9ca26f6c24df3a289a06ebb8b153013c545d5710a33d24bd1986e6`.
- Main Worker version `d96e68dc-e6b4-44e0-9e1e-5de81cd9cb7d`;
  download Worker unchanged, updated game bundles/APK uploaded to existing bucket.
- Live version/resources/hash checks, complete resumed APK content and public
  Runner/Arena smoke passed. See `../output/release68-verified.json` and
  `../PROJECT_AUDIT.md`. Single-stream transfer and physical Android upgrade were
  not established; broad premium art acceptance remains open.

## Historical 5.9 record

Updated on 2026-10-23:
https://game11-downloads.game11.workers.dev/downloads/game11.apk

The dedicated download Worker serves the private `game11-releases` bucket in
account `27dc434eeeb329be7edf8b2d94e83ac6`. Only GET/HEAD of the APK are exposed;
uploads and bucket listing are not public. Downloads stream with byte ranges.

## Published Artifact

- Source: `web/downloads/game11.apk`
- Version: 5.9, versionCode 24 (first-install resource downloader, debug signed)
- Size: 2,969,809 bytes
- SHA-256: `8f2e63b141f11f9cbe58d4d02ae373a7dbeb40377f3979456e890d1e96624d3b`

The APK downloads and hash-checks 114 media/game files (136.11 MiB) before login.
The 5.9 Android build, Cloudflare dry run and all 81 server tests passed.
Games are fetched from the isolated R2 origin; verified unchanged assets are
reused from the prior cache. Java cache reuse/corruption/path checks passed.
Both arcade games launched inside the app with Back cleanup and no coin charge.
Main screens were checked at 320/390/768/1440. Runner WebGL pixels, movement,
pause/resume and touch commands passed; physical Android QA remains pending.
Real tournament registration, consent, game play and champion flows passed in
the isolated local QA server. Landscape/fullscreen, zoom/fit and 4/8/16/32-player
bracket geometry passed. Physical Android rotation remains untested.
Responsive profiles, frame selection, settings, chat navigation and synthetic
two-browser video were checked. The full public APK was downloaded and its hash
matched after upload. Real-device camera/notification QA remains outstanding;
the emulator has an unrelated System UI ANR. Closed-app push requires Firebase;
reliable video across restrictive networks needs TURN. See UI_OVERHAUL.md.

## Upload and Deploy

Use the isolated new-account credentials, not the original game's profile:

```powershell
$env:XDG_CONFIG_HOME='C:/Users/ayman/.config/game11-r2'
npx wrangler r2 object put game11-releases/downloads/game11.apk --config cloudflare/wrangler.downloads.jsonc --remote --file web/downloads/game11.apk --content-type application/vnd.android.package-archive
npx wrangler deploy --config cloudflare/wrangler.downloads.jsonc
```

Verify HEAD, byte ranges and the full downloaded SHA-256 after replacing an APK.
R2 avoids the Workers static per-file limit; it does not remove usage quotas
or potential R2/Workers charges.

## Existing Game

The game backend, accounts and chats remain in the original account
`cf8bc0b763a5de7b2347994a60966100`. The game backend and web assets were updated
without changing the Durable Object binding, instance name, or migration tag.
The download service works while the PC is off.

The root Worker configuration is pinned to the original account and its local
download route redirects to the separate download service. This redirect is live.
Game deployment: `2a908177-2c26-4e8f-b448-d223cd2f26b5`.
Download/arcade Worker deployment: `1de420b9-1b09-4baf-96c2-1353b016a8d1`.
Previous game deployment (5.8): `5d597377-a4aa-4d2f-ab7c-0029d5bd40ff`.
Previous APK retained locally at `output/game11-5.8-before-publish.apk`.
`.assetsignore` excludes APKs from future Workers static asset uploads.

References:
- https://developers.cloudflare.com/r2/get-started/
- https://developers.cloudflare.com/r2/api/workers/workers-api-reference/
