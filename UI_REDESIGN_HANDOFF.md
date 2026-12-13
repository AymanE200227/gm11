# Arabic application reconstruction — 2026-11-13

Directive: attachment d1fd15a8-f53e-4a0f-909a-8e72a41bd7ac. Supersedes the earlier screenshot-atlas lobby. Preserve original art, application APIs, data, games and routes. New concept is inspiration, never a flattened UI or source of mock prices/statistics. Work is local; this directive does not request another deployment.

## Traceable checklist

| ID | Phase / scope | Acceptance | Status |
|---|---|---|---|
| UI01 | A: screens/assets/PDF | Inventory all 16 source screens and original art; identify missing PDF | NOT TESTED |
| UI02 | B: shared shell | Arabic RTL, real controls and text, emerald/gold tokens, 44px touch controls, safe areas | NOT TESTED |
| UI03 | C: Home | Original jester/city assets as individual artwork; live user/currencies; primary Play; 4 real game cards; functional shortcuts | NOT TESTED |
| UI04 | C: Games | All 8 paid modes and all existing free games preserved; original thumbnails; tables and tournaments reachable | NOT TESTED |
| UI05 | D: Profile | Original avatar/frame, accurate XP, stats, popularity, gallery/customization, account links | NOT TESTED |
| UI06 | D: Collection | All categories, ownership, rarity, preview, purchase/equip, card and quality settings preserved | NOT TESTED |
| UI07 | D: Wallet/shop | Actual balances/history and coin-to-gem exchanges; no fake payment provider | NOT TESTED |
| UI08 | E: Tables | Search/code, refresh, create, room list and empty state | NOT TESTED |
| UI09 | E: Private/friends/groups | Search, conversations, original portraits, presence and meaningful actions | NOT TESTED |
| UI10 | E: Global chat | History, composer, attachments/voice, moderation, gifts and notifications | NOT TESTED |
| UI11 | F: rankings/tournaments | Actual rankings and supported actions, discovery/status, existing bracket navigation | NOT TESTED |
| UI12 | F: News/events/rewards | Existing announcements/categories/dates/gifts; do not invent daily rewards | NOT TESTED |
| UI13 | F: Settings/support | Working switches/subpages, audio/notification limits, account and administration | NOT TESTED |
| UI14 | G: Responsive visual QA | Actual screenshots all areas at portrait/landscape; no overlaps/overflow; inspect renders | NOT TESTED |
| UI15 | G: regression/runtime | Syntax, server regression suite, navigation/actions, console/assets, game launch | NOT TESTED |

## Architecture and preservation

Vanilla JS modules, app.js delegated routing, existing Lounge/Chat/Tournaments dialogs, Node API and separate Worker store. No framework migration. Current root is not a Git repository. Source backups under output/ui-redesign-20261113/before. Prior 6.4.0 release verification log is complete (182 resources, APK hash, byte-range and authentication guard); this is historical production evidence, not acceptance of this new design.

## Work ownership

Main: shared shell, royal-lobby, app/profile/tables/settings integration and runtime QA.
Account specialist: lounge/social-shop/cosmetics modules and their CSS.
Social specialist: social/chat-polish/tournaments modules and their CSS.
Asset specialist: bounded PDF lookup and asset/screen mapping only.

No changes to production databases, user credentials, artwork originals, multiplayer rules or wallet settlement.
## Independent review of the previous lobby and shared screens

The baseline is the archived 6.4.0 lobby source and recorded browser captures from the previous Astra work. The new source and browser results were reviewed independently. These are reviewer ratings, not automated or player-satisfaction scores. A score of 10 means the criteria were fully demonstrated against the available visual brief. Unsupported baseline comparisons and device performance are marked NOT TESTED.

| Criterion | Astra baseline | Sol local revision | Evidence and tradeoff |
|---|---:|---:|---|
| Fidelity to the Moroccan game | 8/10 | 8/10 | Both use the established identity. The baseline matches the earlier landscape concept's hero, logo and CTA crops more closely. The current version follows the new portrait concept with the original individual jester, functional gold and green controls, and a new backdrop. |
| Arabic typography and Darija | 5/10 | 8/10 | Earlier Home exposed English labels and cropped text. The current renders use live Darija labels, 0–9 digits and isolated user names. Some existing longer help and announcement text still mixes registers. |
| RTL correctness | 5/10 | 9/10 | The earlier Home explicitly used dir=ltr. All 30 measured current viewport/screen combinations report RTL. |
| Visual consistency | 5/10 | 8/10 | Earlier Home looked like a separate illustration. Shared panels, navigation and control states now connect the Home, account and community screens. |
| Asset preservation | 9/10 | 10/10 | Local byte hashes of all 182 previous resource entries match 6.4.0. Its original concept image is still preserved. The one additional file is a supporting background. |
| Artwork sharpness | 7/10 | 8/10 | The earlier atlas was strongest at the exact reference dimensions. Current type and symbols render independently, original covers are uncropped on portrait Home, and the new backdrop is 1448 × 1086. Tiny labels on dense screens remain a constraint. |
| Button quality | 6/10 | 8/10 | Previous native buttons used artwork crops for their main appearance. The current implementation supplies a visible text hierarchy, focus and press states, metal edge and touch targets. |
| Portrait experience | 6/10 | 8/10 | Earlier portrait reflowed fixed raster regions. Current layout was reviewed at 320, 390 and 430 CSS pixels. Long pages scroll. |
| Landscape experience | 8/10 | 8/10 | Earlier landscape gave the jester more uninterrupted art space. Current landscape gives functional navigation a side rail and puts portrait artwork beside the controls. |
| Navigation | 7/10 | 8/10 | Prior Play and ten destination checks worked. Current Home and shared navigation directly reach the room, chat, account and arcade surfaces, and Back passed on tested paths. |
| Functionality | 8/10 | 9/10 | Existing API functionality was retained. Current browser coverage additionally confirmed real chat, friends, groups, wallet exchange, ranking/likes, table-code join, cosmetics and settings. |
| Performance | NOT TESTED | NOT TESTED | No matched before-and-after frame-time benchmark or physical low-end Android run. CSS uses static effects, and the added WebP is 420,946 bytes. |

## Source and screen inventory

| Requested pages | Current entry and preserved behavior | Original artwork used |
|---|---|---|
| 1 Home | Lobby. Real account/XP, coin and gem balances, Play, 4 game entries, news, friends, profile, settings, notifications and shortcuts. | blacian-portrait.png, game-covers-v2.png, coin-ten.png, gem-purple.png, emerald-frame.png, existing avatar renderer. The new city WebP is the only additional media. |
| 2–4 Games | Catalog, 8 paid room types and 4 free arcade games, tournament discovery, paid mode details and actual play actions. | game-covers-v2.png, practice-badge.png, medina-cover-v1.webp, atlas-arena-cover-v1.webp, gladihoppers.png, moroccan-rail-runner.webp, championship-hall.png. |
| 5 Tables | Open table list, six-digit code, refresh, resume and game selection for new rooms. | Shared ornamental frame and vector icons. |
| 6 Private messages | Private inbox, player lookup, friends, group navigation, timestamps and actual message previews. | Player photos, portraits.png and original frames via avatar(). |
| 7–8 Profile | Profile overview, XP/statistics, popularity, coins, gems, avatar selection, edit, badges, history, collection, wallet, store, news, support, rules and sign-out. | Shared avatar renderer and the original portrait/frame assets, coin-ten.png, gem-purple.png, emerald-frame.png. |
| 9 Global chat | Live message stream, owned/admin/gift states, text, existing stickers, voice and moderation actions. | Existing player avatars, stickers in chat-catalog.js, GIF effects and emerald-frame.png. |
| 10 Rankings | Server's actual leaderboard and real top-three profiles, with likes, gifts and profile navigation. | Shared player photos and frames. |
| 11–14 Collection and appearance | Card packs and backs, tables, portraits, frames, titles and message effects. Rarity filter, ownership, previews, equip/unequip, buy, quality, card edges and movement. | card-back-emerald-v2.png, original/antique card sheets, source table fabrics, original frames, portraits and chat effects. |
| 15 Wallet/shop | Real balance, coin ledger, gem ledger, gift history, existing gem packs and in-game exchange. | coin-ten.png, gem-purple.png, shop-collection-banner.png. |
| 16 News/events | Existing What's New feed, categorized announcements and activity, existing tournament discovery. | Existing trophy/hall, collectible art and gift/feed symbols. |
| Shared/settings | Bottom bar and landscape rail, real audio and display settings, account/privacy, notifications and app info. | Existing Lucide symbol set and original game branding/art preserved in its original locations. |

### Differences and gaps identified

- The prior Home implementation used one screenshot atlas for the background, the Play control, navigation, and some tiles. It showed English controls in an explicitly left-to-right layout. It redesigned Home only. Other routes were already present in the application and were not missing from the codebase.
- The earlier mock-up showed dice games and sample destinations. Astra deliberately used the actual Dama, XO, History and Global routes. Those honest mappings were preserved. The competition reference also shows paid currency offers, daily rewards, sample names, scores, and an event countdown. The existing backend only supplies virtual coins/gem exchange and the real tournaments, announcements, rewards and account activity. Dedicated daily claim and real-money payment flows require product/backend work and were not simulated.
- Current source layouts use original separate art and labels. All 182 pre-existing media resources were verified byte-for-byte against the archived APK manifest. No original artwork was found replaced or removed at the file level. Home composition changed and no longer renders the earlier composite screenshot. The concept's invented numbers, bespoke gift illustration and exact ornamental composition are visible differences. The 16 numbered screenshots in 84918.pdf could not be reviewed because the file was unavailable. The coverage table maps the supplied directive's screen descriptions to runtime routes.
- Edge's first pass exposed a legacy coin sizing rule that wrapped balances in landscape. The current CSS overrides it on Home/Games. Refreshed dialogs also now mark the correct active navigation item for assistive technology. Small-screen screenshots exposed an ellipsis on long usernames, so the smallest layout gives more room to the player identity.

### Local evidence and remaining work

| Requirement | Status | Evidence |
|---|---|---|
| UI01 discovery | PASS for source and assets, BLOCKED for PDF comparison | Source inspected, 16 pages mapped from directive, asset parity checked. |
| UI02–UI05 shell, Home, Games, Profile | PASS in Edge | Portrait/landscape screenshots, Darija and 0–9 digits, exact game count, profile edit and avatar selection. |
| UI06 collection | PASS for filters, preview, equip and quality | extra-ui.log and collection detail captures. Every premium purchase variant and every visual effect remain NOT TESTED. |
| UI07 wallet/shop | PASS for tested path | Actual 25-coin exchange yielded 10 gems with matching ledger and balance. |
| UI08–UI10 tables, friends, groups and chats | PASS for tested paths | Code join, friend acceptance, private/global sending, search, group creation and call entry. Media recording, full video call and device permissions are NOT TESTED. |
| UI11 ranking/tournaments | PASS for ranking and discovery | Real XO result produced ranked players. Like and populated ranking verified. Full tournament registration and bracket completion are NOT TESTED in the current browser pass. |
| UI12 news/events/rewards | PASS for existing feed and routes | Feed screenshots and original announcement content. Daily claim remains unavailable. |
| UI13 settings | PASS for navigation and saved audio/display preference | Browser settings route, toggle persistence, and graphics preference. Native phone permissions and production provider integrations are NOT TESTED. |
| UI14 visual QA | PASS for captured screens and measured overflow | 14 surfaces each at 390×844 and 844×390, Home additionally 320×640 and 430×932. Physical Android, cutout geometry and image parity with the concept are NOT TESTED. |
| UI15 regression | PASS for current checked paths | 170/170 server tests, JS syntax, resource manifest, Edge interaction and screenshot suites. Runner launched, reached 180.04 distance and 19 points in the UI integration check. |

Files modified: web/app.js, web/index.html, web/royal-lobby.js, web/royal-lobby.css, web/royal-ui.css, web/settings-view.js, web/groups.js, web/lounge.js, web/lounge.css, web/social-shop.js, web/social-shop.css, web/cosmetics.js, web/cosmetics.css, web/social.js, web/social.css, web/chat-polish.css, web/tournaments.js, web/tournaments.css, web/images/royal-medina-night.webp and web/assets-manifest.json. Original source copies and specialist working notes are under output/ui-redesign-20261113. This handoff supersedes their pending statuses. No server or game engine code changed.

Evidence paths: output/lobby-reference-20261112/lobby-portrait.png and lobby-landscape.png for Astra. Current renders and populated screens are in output/playwright/ui-redesign-20261113. capture.log, interactions.log and extra-ui.log contain actual QA results. The new background's built-in ImageGen prompt is saved in output/ui-redesign-20261113/city-prompt.txt. The original generated PNG is preserved in Codex's generated_images directory. The generated resource manifest contains 183 files, 282.85 MiB, ID dcfeec435343. Cloudflare remains on the previously verified 6.4.0 release.
Touch and display-density follow-up: emulated touch opened Profile from Home at 320×640 DPR 2, 390×844 DPR 3, 430×932 DPR 2 and 844×390 DPR 2. All measured Home header, Play and main-navigation controls were at least 44×44 CSS px, with no horizontal overflow or Eastern digits. The full layout suite also had no page errors, failed tracked requests or CSP errors. See touch-ui.log and the final overview/comparison sheets. Archived and current screenshots use different isolated accounts. One is the historical rendering, the other a current capture, so this is a visual comparison rather than a pixel-diff benchmark.
The superseding request was executed serially after specialist usage limits. It incorporated the work already present in their disjoint files, with fresh syntax and browser verification. The landscape comparison captures the current view from its initial scroll position.
