# Game11 UI Audit - 23 October 2026

## Architecture and recovery

Game11 uses an HTML/JavaScript UI in an Android WebView, a shared Node/Cloudflare
backend, and persisted Durable Object state. It is not an editable Unity project.
`gladihoppergames` supplies a compiled Unity WebGL arcade build only.
Recovery snapshot: `output/ui-before-overhaul-20261023.zip`. Version 5.9 is published;
the prior 5.8 APK is retained. The economy, database binding and game rules remain
unchanged by this UI overhaul.

## Screen inventory and ownership

| Surface | Owner | Priority / finding | Status |
| --- | --- | --- | --- |
| Login, registration, reset | app.js, account-setup.js | Form hierarchy, password visibility and branded artwork | Implemented; provider delivery limitations below |
| Lobby / game selection | app.js, platform.css | Compact overview, artwork covers, championship banner and visible launch controls | Reviewed at 320/390/768/1440 |
| Open tables / joining | app.js | Room code, resume and paid entry retained | Reviewed at 320/390/768/1440 |
| Card tables / boards | app.js, card-motion.js | P1 do not disrupt play or resize cards | Preserve + regression |
| Among Us | among.js | P1 landscape and chat permissions | Preserve + regression |
| Profile | app.js, premium.css | Compact identity, labeled gallery and grouped destinations | Implemented; responsive QA passed |
| Avatar / frame collection | lounge.js, social.js | Square cells, actual previews, selected states; admin overrides visible | Implemented; persistence and gold/silver QA passed |
| Settings | settings-view.js | Audio, appearance, notifications, privacy and app subpages | Implemented; preference/back QA passed |
| Direct, group, global chats | social.js, lounge.js | Compact headers, direct global entry, nested back and retry states | Implemented; messaging/navigation QA passed |
| Video / voice | video-call.js, voice.js | Honest idle, permission, camera-off, connection and failure states | Synthetic two-browser QA passed; physical/network QA pending |
| Notifications | chat-alerts.js, MainActivity.java | Permission, content privacy and sound settings separated | Implemented; physical Android QA pending |
| Friends, search, public profiles | social-shop.js, lounge.js | Compact actions and consistent hierarchy | Reviewed; relationship logic regression tests passed |
| Gem shop / gifts / wallet | social-shop.js, lounge.js | Existing prices, confirmations and transfer cap | Reviewed; economy regression tests passed |
| News / rankings / history | lounge.js, app.js | Consistent list rhythm and actual data | Reviewed |
| Support / reporting / administration | moderation.js | P1 accessible forms and scrolling | Review |
| Admin lab | admin-games.js | Actual engines; selected seat and legal actions | Card and XO actions/seat switching verified again |
| Tournaments | tournaments.js, server/tournaments.js | Real 4/8/16/32-player knockout competitions; landscape bracket, zoom/fit and match readiness | Backend and browser QA passed; physical rotation QA pending |
| Gladihoppers | arcade.js | Original Unity bridge restored; separate-origin game frame | Real embedded tutorial and return navigation verified |
| Subway Runner | runner-source.js | Browser adaptation using repository model/animations and cannon-es | Play, pause, lanes, jump/slide, collisions and distance verified |

Primary navigation remains Lobby, Tables, Private, Account, Global. Private owns
direct chats, groups, profile search and friend requests. Global opens chat
directly with a rankings action. Account owns identity, collection, wallet,
news and support. Settings owns preferences only, with categorized subpages.

## Dependencies / honest limitations

- No Firebase/FCM configuration: closed-app push and email recovery delivery are
  not available. Existing admin-issued reset links remain supported.
- Google/Facebook login requires provider configuration; no pretend sign-in.
- No TURN relay: video/voice can fail across some mobile networks.
- Android can check for updates and offer a download; installing requires user
  approval. No silent APK replacement.
- No payment provider: coins/gems are virtual; cash purchase/withdrawal disabled.
- No chess or dominoes engine. Tournaments now use the existing Ronda, Carta,
  Dama and XO engines. Registration is free; both players explicitly consent
  to the existing 10-coin match stake. No additional championship prize or
  fabricated players/countdowns. Admin starts a full bracket; waiting players
  must ready up. Automatic no-show adjudication is not implemented.
- The supplied animated Joker has a visible green matte. Do not replace the
  clean portrait with a visibly broken GIF.

## Validation checklist

- [x] 5.6: 74 backend tests, Android build, Cloudflare dry run, published APK checksum.
- [x] 5.6: 320/390/1440 layouts, animated coin pixel checks, group messaging,
  synthetic two-browser video, radio, lab card/XO actions and seat switching.
- [x] 5.7: 74 backend tests, Android build and Cloudflare dry run.
- [x] 5.7: live health/version/assets and full public APK checksum verified.
- [x] Overhaul: 320/390/768/1440 layouts and short keyboard/composer viewport.
- [x] Overhaul: avatar selection persistence; profile validation regression tests.
- [x] Overhaul: admin gold/silver overrides an equipped VIP frame without losing ownership.
- [x] Overhaul: settings/back navigation and preference persistence.
- [x] Overhaul: video idle/requesting/connected/camera-off/denied/disconnected,
  delayed permission cancellation and track cleanup (synthetic browser media).
- [x] Overhaul: animated coin nonblank pixel/frame checks at mobile and desktop sizes.
- [x] Overhaul: offline news retry, direct global chat and nested wallet/shop back.
- [ ] Physical Android devices, low-end performance, real camera and push delivery.

## 5.8 Tournament validation

- Android build and Cloudflare dry run passed. Published health/version/trophy
  verified; full public APK SHA-256 matches the local build. R2 ranges return 206.
- 79 backend tests passed, including readiness expiry, atomic charges, private
  hands, persistence, draws/refunds, timeouts, moderation forfeits and champion.
- Browser workflow passed: admin creates, players register, admin starts, both
  players consent, actual XO moves decide all rounds and champion appears.
- RTL 320/390, landscape 844x390 and desktop 1440x900 screenshots inspected.
- 4/8/16/32 bracket geometry, connecting lines, full overview, zoom/fit and
  Android bridge landscape/portrait restoration verified in browser tests.
- The APK requests landscape while the full bracket is open, restores the
  underlying game orientation on exit, and retains this during lobby refresh.
  Physical Android rotation remains untested. Browsers use a fullscreen control;
  orientation locking depends on browser support.
- Tournament activity entries open their bracket. Existing data bindings,
  accounts, chat history, match rules and settlement behavior are preserved.

Only checked items have actually been validated. This file is the ongoing
screen-by-screen checklist, not a claim that the full requested platform exists.

## 5.9 Graphics and arcade validation

- Four MengTo skills installed and applied; artwork prompts in DESIGN_ASSETS.md.
- New cover illustrations and championship hall; common platform materials across
  lobby, game launch screens, profile, collection, shop, wallet, chat and settings.
- Main screens reviewed at 320/390/768/1440 with no document/dialog overflow.
  All five multiplayer launch buttons remain functional and visible.
- Existing profile/collection/settings persistence and back-navigation QA passed.
- Gladihoppers startup fixed by restoring its real Unity bridge. Original SDK
  may log blocked analytics/ad initialization; its existing ad-blocked path runs.
- Both arcade frames launch in the app, cannot read parent authentication
  storage, leave balances unchanged, and release their iframe on Back.
- Runner renders its repository character and running/jumping animations, with
  working movement, pause/resume, touch controls, distances and local record.
- Coin canvas follows CSS size and DPR capped at 2. It stops RAF while offscreen
  and resumes on return. New photo uploads use up to 256x256 within prior limits.
- 81 backend tests passed. Real card/XO admin lab actions still passed.
- Android build passed. Java verified resource-cache reuse, corrupted-cache
  rejection and path boundaries passed. Initial pack: 114 files, ~136.11 MiB.
- Published health/version/new artwork and resource manifest verified. Full
  public APK matches SHA-256; ranges return 206. Published runner JS checksum
  matches the tested source bundle. Existing database bindings are unchanged.
- Physical Android first-install, immersive bars, camera and low-end GPU QA
  remain outstanding. Provider-dependent features remain as documented above.
