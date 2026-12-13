# Game11 gameplay upgrade — 2026-12-13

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
