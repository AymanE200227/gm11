# Game11 gameplay upgrade — 2026-12-13

Integration gates (PR1 + PR2)
1. Preserve checkout and merge histories on isolated branch.
2. Reproduce Among timeout with 4–10 clients, compare historical vs current results.
3. Verify free pool authority, spin, café variants, AI, reconnect, touch and mouse.
4. Reuse Darija UI and audio for animated guidance and action feedback.
5. Measure browser frames, run full regressions, push branch only. No deployment.

Base: `13c41c892ef2ac7e25d8205af473ccba058b7af9`. Preserve existing vanilla JS UI, emerald/gold Moroccan art, game modes, persistence, wallet and Worker bindings. No production deployment.

| ID | Requirement | Gate / initial status |
|---|---|---|
| R1 | Inspect Game11 and Rasderb as players | Browser sessions completed for catalog/chess entry and billiards tutorial controls; no completed billiards shot or four-player social deduction match. |
| R2 | Prevent premature social-deduction endings | Source inspection: check disconnect outcomes, task completion, meeting/round timing, navigation heartbeat; add regressions; original defect not yet reproduced in a four-client test. |
| R3 | Moroccan café 8-ball | Versioned direct/indirect/7-8, open-table color assignment, foul visits, cue placement, physics, AI, multiplayer, tutorial; not implemented yet. |
| R4 | Existing games' tutorial, character and audio polish | Original art, guided practice, contextual effects, measured runtime; not implemented yet. |
| R5 | Responsive UI, performance, release | Preserve CSS/theme; test desktop/mobile, FPS/audio/latency; no deployment authorized. |
| R6 | Skills and engineering | Game Studio playtest/foundations/UI applied in audit; reviewed Codex Code Game Studios README (archived); no installer or REA submodule execution without source/compatible runtime. |

Browser evidence: [Game11](https://agent.tinyfish.ai/runs/6d9c2bf9-12b9-4391-a757-c4b5d02cf802), [Rasderb](https://agent.tinyfish.ai/runs/a995a4b8-5ee7-49c6-802b-6881438fcec6). Rasderb rule text is reference only, not proof of runtime enforcement. No account balances changed intentionally. Full Git checkout from the execution container failed DNS resolution; connector reads and isolated branch writes are available. Run full project tests before merging.

## R2 implementation and targeted verification

- `server/among.js`: draw when all participants have left; terminal result guard; verify every assigned task (nonempty); HUD progress from actual assigned tasks.
- `server/store-core.js`: shared 15-second-throttled heartbeat for room and home polling; no revival at/after 120 seconds or after explicit leave; return post-commit room state.
- `server/among.test.js`: five new regression cases. Targeted execution of the actual branch sources in an isolated JavaScript harness: 13 passed, 0 failed, 2 skipped (card game integration and social/chat integration). Harness used deterministic crypto ID generation, JSON clone for JSON-only persisted state, stubbed unrelated game engines and payment configuration; actual Among, ship map, StoreCore, badges, rewards, engagement, tournament reconciliation and catalog helpers were loaded. This is not `npm test` or real multiplayer/browser acceptance. Full checkout blocked by DNS; execute the unmodified Node test runner in a full checkout before merging. No release or production write.
- Existing draw settlement refunds all entrants; the simultaneous timeout behavior now reports a draw consistently. Temporary backgrounding still follows documented 120-second disconnect grace. The user's original abrupt-end scenario has not yet been reproduced; no claim of a universal fix.

## Integration verification, 2026-12-13 (supersedes initial status)

1. Isolated branch codex/pr1-pr2-upgrade includes PR1 5d284ee and refreshed PR2 a23e2c6. Local main remains 13c41c8. UAAEOS inspection only. Source was available, so REA extraction was unnecessary.
2. PASS for the navigation timeout case. Edge contexts with separate accounts/storage use the real local HTTP routes. The harness substitutes only among.js and store-core.js from 13c41c8 for comparison. Start 4 through 10 players, advance clock 60s, all poll home, advance another 62s. Old logic ended all seven as saboteur discovered. Merged logic kept all active. Another 121s silent led to refunds of 10 per player. This isolates heartbeat expiry, not every possible ending or a full UI playthrough.
3. Pool: free room creation through catalog, two clients, return shot by touch and reload passed. Host selects direct, indirect or 7-8. Server simulates bounded input and resolves outcomes. Tests cover stale shots, ownership, spin, AI pot, persistence, legal black and walkover. Local BO1/3/5, online single frame. Strong AI evaluates up to 15 shots in a worker with normal fallback. Café rules remain house interpretations pending local validation.
4. Two-step Darija guide with animated existing portrait opened in all 12 room detail pages. Pool has its separate responsive coach. Added board-specific move pitches and chess/Parcheesi feedback. No claim of new animation sets in compiled games, exhaustive audio QA or new characters for every game.
5. npm test: 211 passed, 0 failed/skipped, 18.085 s. npm run check:cloudflare dry run passed. Run node scripts/qa-pr-integration.mjs with Playwright available (or PLAYWRIGHT_PATH pointing to installed playwright) and Edge. Requires local Git base 13c41c8. Uses temporary ignored output/playwright directories with synthetic local accounts. Use --among or --pool for subsets. At 412x890 in headless Edge, mouse drag and angled touch shot each sampled 99 animation frame intervals, median 16.7 ms and p95 16.8 ms. These are browser scheduling samples, not device FPS or production latency. No deployment, APK or physical phone test.

## Reference-led iteration
1. Inspect live Game11 and Rasderb as available without making purchases or changing live games. Compare rules, guidance and pacing.
2. Audit sudden endings beyond heartbeat. Exercise isolated accounts and multi-client runs. Prevent invalid wins and preserve legitimate wins.
3. Upgrade the real pool table using the supplied emerald, brass, carved wood and evening riad direction. Measure mouse and angled touch targeting, pocket rules, cue animation, spin, sound and explanatory feedback.
4. Bring the shared lobby, guidance and card play closer to the Moroccan artwork. Keep live data and actions, Darija, mobile fit, reduced motion and audio preferences.
5. Test, review screenshots, run regressions, no deployment. No copied third-party code or artwork.

## Riad iteration results, 2026-12-13

1. **Reference check — PASS within scope.** Used an existing signed-in Game11 session for free XO practice. Its first instruction incorrectly described moving a piece. Tried an offline billiards shot and read the café rules on [Rasderb](https://rasderb.com/). Pull and cancel, an aim guide, spin controls and short exercises worked well as onboarding ideas. Kept our jester, live accounts, Darija controls, original artwork and multiplayer model. The two new WebP assets are original generated art. No production purchases, external code import or claim of identical games. No full competitive reference match.
2. **Social deduction — PASS for reproduced cases.** Delayed ticks had allowed later disconnects to supersede a vote, reactor or match deadline. The resolver and server tests now also cover legitimate parity, malformed seats, truncated assignments, vote ties, departures and late requests. The browser harness compared the two server files at 13c41c8 with this checkout using the same dependencies. At each room size 4 through 10, separate browser contexts polled home at simulated +60s. At +122s the old rounds ended incorrectly while all updated rounds remained active. After another 121s of total inactivity all updated rooms closed as draws with refunds. This exercises the API through separate browser sessions and a simulated server clock, not ten physical devices.
3. **Café pool — PASS for covered rules and controls.** Direct, indirect and 7-8, majorities after a break scratch, cue banks, free visits, late indirect penalties, timeout fouls and abandoned-table draw. Cached felt, brass and carved rails, tilted view with inverse targeting, spin wheel, shot drag/cancel, practice undo, sound, coach and three scored local shots. Only local practice can enter the drills. The normal match is restored on exit. Free online rooms keep authoritative simulation, one rack and their original wager-free scope. No ranked or tournament mode added.
4. **Presentation — PASS for tested interactions.** New lobby entry, two-step lessons for all 12 games, card deal, play and capture motion, paper sounds and landscape table. XO instructions, chess movements and undo, Parcheesi token animation and board audio use existing local engines. Preserved reduced motion and mute controls. Fixed the server/client clock difference exposed by accelerated testing. Ronda and Carta each exercised five real browser turns with two accounts. The three local board games were tested using touch emulation. No full-match claim for those short card sessions.
5. **Verification — PASS locally.** npm run build:palace and npm run build:assets ran. Manifest changed by two images only (199 resources). npm test passed 224 of 224, no skips, 24.942 s. npm run check:cloudflare completed as a dry run. Browser entry points are node scripts/qa-pr-integration.mjs and node scripts/qa-pr-integration.mjs --polish. Edge at 412×890 sampled 99 requestAnimationFrame intervals for each shot. Mouse median/p95 16.7/16.8 ms, tilted touch 16.7/16.9 ms. Strong bot returned a shot. Two clients agreed on the table, guest shot and host reload. Measured nonzero Web Audio peak 0.069 during the practice shot. The enhanced test uses a DOMMatrix projection for actual off-center taps. The earlier test used an obsolete screen rectangle for the tilted table.
6. **Local evidence, excluded from Git.** output/playwright/riad-final-regression.log, riad-final.log, riad-final-polish.log, riad-dry-run.log, screenshots under pr-kD0vU1 and pr-4JzM8w, and game11-riad-pool.webm (1280×720, 30.48 s, silent). No production deployment, physical Android test, native release, or sustained device FPS measurement. Existing port 3111 kept running. New isolated preview on port 3211 uses separate local data.
