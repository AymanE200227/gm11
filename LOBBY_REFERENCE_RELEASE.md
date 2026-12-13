# Reference lobby and release — 2026-11-12

The user supplied `file_0000000018e4820a98f44fb44b8f9379.png` and requested its lobby, routing into the existing rail game, comparison and release. This authorizes this release. No replacement of accounts, economy, games or database is intended.

1. **LR01 — reference lobby**. Reuse the exact supplied raster artwork as a CSS atlas, with functional semantic controls, live account/profile/balances, original landscape proportions and a usable portrait adaptation. Preserve every existing game through a dedicated games page. Compare captures at the 1027×505 reference panel size. Static sample statistics and unavailable dice games must not be represented as real features.
2. **LR02 — navigation**. Play Now opens the existing Moroccan Rail Runner preparation/game page. Games opens the complete catalog, other navigation reuses the actual friend, tournament, shop, news, collection, settings and profile destinations. Verify exit/back, keyboard focus and touch-sized portrait controls.
3. **LR03 — gameplay and regression**. Verify the inherited sprint/admin configuration/audio/lighting changes against current files. Run node tests, relevant game build, actual 30–60 second game, asset/console checks and responsive lobby checks. Separate runtime observations from historical records.
4. **LR04 — release**. After applicable checks pass, preserve prior APK and signer, bump consistent version metadata, build resources and Android package, upload game resources and APK to the existing R2 account, deploy the app with existing bindings, verify actual public bytes and gameplay. No new payment/OAuth providers or data migrations.

## Status before implementation

- Root has no Git repository. Existing work is retained. Local reference image is 1672×941 and its lobby occupies approximately 1027×505 pixels. Account data and translated/live labels will differ from the sample.
- Latest source and prior verified release are 6.3.3/code 32. Earlier 6.3.0 records are stale. Current source already contains new animation catalog and soundtrack plumbing. Prior log records 167 passed tests but fresh checks are still required.
- LR01 NOT TESTED; LR02 NOT TESTED; LR03 NOT TESTED; LR04 NOT TESTED.

## Verified implementation and handoff

| Item | Status | Evidence |
| --- | --- | --- |
| LR01 artwork and responsive layout | PASS for retained artwork and controls, with intentional differences | Edge capture `lobby-landscape.png` is 1027×505. The logo, Play Now artwork, left menu, and Ronda/Hez tiles match the corresponding reference regions pixel for pixel. About 88.7% of the entire screenshot matches exactly. The rest includes the signed-in account, actual balances, notifications, Dama and XO, and accurate shortcut labels. Portrait reflows the same artwork. |
| LR02 navigation | PASS in desktop Edge and emulated portrait touch | `play-lobby.log` records ten destination checks, 22 portrait touch targets at least 44×44 CSS px, touch launch, and return via the arcade close button. The existing native Back handler also navigated out of the tested app destinations. |
| LR03 local regression | PASS for tested scope | 170 node tests and `build:moroccan-rail` passed. Authored Medina Sprint and 15 selectable previews were present. Real play lasted 44.36 s and reached 5,502 distance, 123 coins and 1,156 score. The soundtrack paused, resumed and muted. No observed page, asset or graphics errors in the passing test. Physical Android and native HDR display output remain NOT TESTED. |
| LR04 release | IN PROGRESS | Confirmed production baseline 6.3.3/code 32 and OAuth accounts for both configured targets. Bumped candidate to 6.4.0/code 33. Manifest adds one PNG and updates two rail files. No resources removed. |

`web/royal-lobby.js` renders the controls using actual account state and existing app routes. `web/royal-lobby.css` positions the artwork and provides the portrait layout. The first capture found that inline style attributes were blocked by the existing content security policy, so all sprite coordinates moved into CSS. The next capture exposed a global navigation transform, now reset inside the lobby. The main app integrates the lobby and keeps the old dashboard as the full games catalog. The PNG is the user's unchanged attachment.

The signed-in review uses a separate SQLite database under `output/lobby-reference-20261112/`. The local preview on port 3111 is independent. The 6.3.3 package remains archived in `output/releases/`. Next check the built APK's identity and signer, run the Wrangler dry run, upload changed resources and the APK, deploy, then verify live bytes and the public game route.

## Final public verification

The authorized 6.4.0 deployment completed. Deployment ID f8151d9e-75e8-44ed-9f32-d291bcd4e288. The public version/code, 182 resource responses, selected published asset hashes, full APK hash, 64-byte range response and unauthenticated API guard were verified in output/release-6.4.0-verified.json. Signed-in navigation and gameplay were verified locally as described above. The independent Darija redesign is tracked in UI_REDESIGN_HANDOFF.md.
