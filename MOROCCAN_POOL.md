# Moroccan café billiards — independent practice slice

Scope: free local hot-seat or AI practice, same-origin arcade shell, original emerald/gold artwork. No network room, coin mutation, production release or dependency change. Reference: [Rasderb rules](https://rasderb.com/rules/billard) and [browser inspection](https://agent.tinyfish.ai/runs/a995a4b8-5ee7-49c6-802b-6881438fcec6); published descriptions observed, shot execution not verified.

## Versioned house-rule interpretation (cafe-v1)
- Seven red and seven yellow object balls, black, white cue ball. Black center of rack; opposite rear corner colors. Break and scratch placement behind the baulk line.
- On a legal open-table shot, the majority potted color is assigned to the shooter; a tie leaves the table open. A legal pot continues the visit. Black on break re-racks with same breaker.
- No contact, scratch, wrong first contact or opponent pot are fouls. Once colors are assigned, opponent receives two visits, first stroke free. On that free stroke we allow first contact and opponent pots (not premature black); confirm this interpretation against actual local house rules before rated multiplayer. Open-table fouls transfer one visit. Scratch alone gives cue placement behind baulk.
- Black is eligible only if own color is already cleared at the start of a shot. Early black, black with scratch or black during another foul loses frame. Direct: any pocket. Indirect: black ball must contact a cushion during that shot before potting. 7-8: black into the pocket where the last ball of the player's color fell, regardless of who potted it. The last two details are explicit provisional interpretations, not claims about verified Rasderb runtime. No mandatory pocket nomination in this first preset.
- Best-of-1/3/5. Winner breaks next. No shot clock in local practice. No money/rewards.
- Fixed-step local simulation; no prediction or server authority yet. Simplified cushion and pocket geometry, rolling resistance and ball collision. Cue spin not in this first slice.

## Acceptance gates
1. Engine tests: rack counts/geometry, deterministic shots, collisions, pocket and scratch, break reset, colors, visits/free stroke, all black modes, best-of, invalid inputs, AI legal shot selection.
2. UI: same-origin arcade entry, mouse/touch tap aim and placement, keyboard-compatible native sliders/button, local bot/hot-seat, help and match reset, audio controls. Visual/runtime acceptance and physical device profiling still required.
3. Future: authoritative multiplayer, reconnect/settlement, selectable exact house-rule presets after verification, cue spin, authentic assets/animated coaching, accessibility and physical-phone tests; no automatic publishing.
