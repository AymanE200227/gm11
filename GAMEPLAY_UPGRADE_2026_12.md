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
