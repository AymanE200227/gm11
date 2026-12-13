# Android asset packaging

## Current 6.1.1 Distribution

Android 6.1.1/code 27 is a 3,031,691-byte debug-signed APK. It uses the same
application ID and signing certificate as 6.0/6.1, so it can update that installed
test build. The pinned resource archive contains 148 files (about 221.31 MiB),
including preserved originals and the lighter runtime GLB/WebP encodings.
These resources download before login; the APK does not embed the media archive.
Physical-phone installation/performance is unverified. Public verification is
recorded in `output/release67-verified.json` after the final check succeeds.

## Historical 6.0 Distribution

Android 6.0/code 25 is a 3,030,730-byte debug-signed APK with the runtime and a
SHA-256-pinned first-install manifest. All 143 media/game files (214.59 MiB) are
downloaded before login and reusable across matching resource versions. Game
files come from the R2 download Worker; the remaining media comes from the app
Worker. Displayed avatars, frames, legacy skins and original practice assets
remain in the manifest/project. No resources were deleted to shrink the APK.

All resource URLs and the public APK hash were checked after publication.
Physical-device installation is not part of the browser/emulation verification.
The older packaging notes below describe previous distributions, not 6.0.

The APK uses `app/build/generated/gameWebAssets`, synchronized from `web/`
by `syncWebAssets`. Exclusions affect the APK only; original files remain
in the project for future work.

## Kept in the APK

- All current avatar portraits, gold/silver/VIP/animated frames and stickers.
- Both card designs, the emerald table, coin PNG and animated GLB.
- Active sound effects, lobby music and fire-message GIF.
- Runtime JavaScript, styles, and the bundled coin renderer.

The fire-message GIF previously used the public server on Android. It is
now bundled and addressed locally, like the other visible assets.

## Excluded

- `downloads/**`: prevents recursively embedding the APK itself.
- `coin-source.js`: build input; `coin-view.js` is the runtime bundle.
- `images/recovered/carta-table.png`, `ronda-table.png`, `ronda-back.png`:
  replaced by the current emerald table and selectable card backs.
- Unwired Ronda sounds: `_broom`, `araaachra`, `hawahed`, `shufflecards`,
  `snapsarraq`, and `zidekhadi`.

The exact allowlisted exclusions are in `app/build.gradle`. Do not remove
new game assets with broad folder exclusions. Restore the relevant entry
before using an archived file in a game.

`node_modules`, reverse-engineering repositories, original APK/ZIP files,
and server sources are not Android assets. Deleting these development
inputs would not shrink the APK.

## Verification, 2026-10-20

- Clean `:app:assembleDebug` build succeeds.
- APK signature verifies using Android `apksigner`.
- SHA-256 comparison confirms all 110 bundled web files match the sources.
- 56 application tests pass.
- Full-assets APK: 49,724,870 bytes (47.42 MiB).

This is a debug-signed distribution build, not a Play Store release.
No physical-device installation was tested in this packaging pass.

## Hosting limitation

Cloudflare Workers static assets have a 25 MiB per-file upload limit in
the current deployment workflow. This is not an Android APK size limit.
The full-assets APK must not be uploaded through that workflow.

Unused-file removal alone does not bring this build below the limit.
Distribution requires a separate APK download host or a separately
approved media optimization pass. Do not silently drop visible assets
or turn them into network-only resources to satisfy the upload limit.
