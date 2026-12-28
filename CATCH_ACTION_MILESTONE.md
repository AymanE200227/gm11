# Catch & Run — action and visual clarity

Scope: standalone four-seat Catch & Run practice package only. Existing authenticated hunt, Claude runner, economy, saved data and source models remain intact. Rollback uses the previous content-hashed package.
1. Replace both screen-space frame projection and the moving facade billboard hand-off with continuous geometry. Keep spatial reconstruction optional. Verify no projected frames, fixed building transforms, clear lanes, bounded draw calls.
2. Re-author the 5 m facade bays with one frontage per bay, reserved sidewalk planting pockets, less decoration, smoother paving, warm sun/cool fill, baked AO and soft contact shadows. Retain actual supplied GLBs and rig animations. No new asset generation in this slice.
3. A separate deterministic 75 s practice ruleset: 2 captures win, 2 escapes win at timeout, energy and shield parry, dash, windup/locked lane/recovery, meaningful misses, procedural patterns, moving tram, roof reward, lane-aware bots. Test both roles, seeded replays and win/loss.
4. Bounded pooled world effects for warning, parry, boost, sparks, pickups and landings; silhouette rim and compact energy/warning HUD. Preserve one-shot audio.
5. Build disposable package first, run regression and browser visual checks on both roles, compare draw counts; don't claim physical-device FPS, genuine hardware frame generation, native Jolt/Effekseer/Recast integration or network play.

## Verification — 28 December 2026

| Requirement | Status | Evidence |
|---|---|---|
| Continuous 3D architecture | PASS (sampled) | No shopfront impostor in the action package; identical module anchors, real meshes, distance-faded decoration. Current-frame-only spatial reconstruction even with legacy frames=1. Interpolated fixed-step actor, track and tram render poses; 8 m texture scrolling period matches road UVs. |
| Road and art readability | PARTIAL | Clean bay sockets, continuous backing, baked directional palm/actor contact shadows, ACES and existing vertex/road AO. Visual review shows the original palm/building quality is still below the concept image; far haze is a performance tradeoff. No SSAO pass on mobile. |
| Action and balance | PASS (rules and bot trial) | 75 s, two captures/escapes, finite shield and dash energy, locked 400 ms windup, parry/recovery, moving tram and roof reward. 100 deterministic all-bot rounds: 59 catcher / 41 runner wins, mean 22.05 shots. Not human matchmaking balance evidence. |
| Effects and UI | PASS (sampled) | In-game screenshots confirm shield, dash sparks, telegraphed attack lane, energy/cooldown HUD. Bounded pooled ring, spark, warning and shield rendering. Reused one-shot effects samples/cues. |
| Mobile quality budget | PARTIAL | Software Chromium 390×844 CSS, DPR 1.5 canvas 585×1266. Smooth runner 36 opening / 50 peak calls, mean 226,879 triangles; Adaptive catcher 29 opening / 38 peak calls, mean 205,660 triangles. 0 synthetic frames. Both roles loaded, moved, used actions, paused/resumed; zero captured console/network errors. More real triangles than the former billboard renderer; physical Android FPS and thermal tests remain necessary. |
| Regression | PARTIAL | 20/20 Catch tests passed; broad suite 295/304 passed. Nine unrelated asset/arcade tests fail in this partial checkout because required original assets/routes are absent. No shared runner/hunt/server rules changed. |
| New libraries | NOT INTEGRATED | Kept validated Three.js r180/Meshopt, deterministic shared contact primitive, lightweight pooled effects and seeded lane planning. Jolt, Effekseer, Recast, Terrain3D, Effect-TS, real online 1v3 and physical device profiling remain independent milestones. |

Reproduction: serve the packaged directory, open /games/catch-run/index.html?route=kasbah&seed=21&training=runner&quality=smooth&stats=1 (or catcher/adaptive). QA screenshots and logs are under output/catch/action-qa/ in the worktree; do not publish an old package as this milestone. Rollback: previous catch.d5302932c0b708ab.js and its matching prior index/daylight/integrity files. No original GLB has changed.
