# Moroccan Rail Runner development plan

The first acceptance target is one playable Imperial Medina section. The November 6 railway reference sets the art direction. It shows dense but distinct street layers, a deep blue-and-gold gateway, readable train silhouettes, a silver-haired courier, and a compact gold and emerald HUD. The current full-asset capture has readable rails, color-separated trains and a working courier rig. Coach fronts, market silhouettes, facade relief, hair volume, fabric response and HUD finish still fall short of the reference. Keep the established portrait character scale and three readable lanes. [Supplied reference](<reference/artwork/medina/ref/Moroccan Railway Runner Adventure.png>)

| Phase | Tasks | Dependencies and gate | Priority and estimate |
| --- | --- | --- | --- |
| 0. Baseline | MR01 | Capture shipped and local scenes, identify source and load failures, establish tracker and reference decisions | Critical, half day |
| 1. Tools | MR02 | Verify Blender 5.2 with an existing GLB. Review skill licenses and run a round trip before using the pipeline on new art | Critical, half day |
| 2. Stabilize | MR03–MR06 | Confirm camera clearance, cold loading with detailed assets, real 30–60 second runs, controls and timing measurements | Critical, 1–3 days |
| 3. Direction | MR07 | Establish gameplay-sized silhouettes, visual language, material and geometry budgets. Mark inferred dimensions | High, 1–2 days |
| 4. Courier | MR08 | Reference sheet, measured blockout, sculpture, retopology, UV and bake, hair and cloth, rig, animation, clean reimport and game integration | High, 4–8 days |
| 5. Imperial Medina | MR09 | Compare one gateway and one varied street with the reference. Approve silhouettes before decorative detail and additional districts | High, 3–6 days |
| 6. Trains and props | MR10 | Polish one coach and key obstacles, reimport, validate clearance, and preserve roof and ramp collision surfaces | High, 2–4 days |
| 7. Animation and effects | MR11–MR12 | Verify clips and transitions, then add bounded dust, collection, collision and power effects. Use real HUD values | High, 2–4 days |
| 8. Look development | MR13 | Tune warm directional light, shadow, material contrast and atmosphere in the actual camera | High, 1–2 days |
| 9. Mobile | MR14 | Measure on representative phones, compare quality modes and remove avoidable CPU/GPU and memory costs | Critical, 2–4 days |
| 10. Slice acceptance | MR16 | Review recorded runs and captures against all critical gates before adding boulevard and coastal districts | Critical, 1–2 days |
| 11. Release and handover | MR15–MR16 | Reconcile resource hashes and Android package, verify deployed browser play and update the evidence | High, 1 day |

Estimates indicate relative effort. Each phase depends on the preceding gates. The existing traditional streets, palace and railway station provide source material after the Imperial slice passes. A modern boulevard and coastal district require separate briefs and gameplay verification.

## Local first-play slice

1. Gate Play on the track, procedural safety geometry, courier, powers, and a four-model opening set. Use the available LOD if a preferred mesh is missing.
2. Fetch the remaining models after the first start. Apply their visual batches under the pause or results menu so the current scene stays stable during movement. Keep the original colliders, pickup IDs and run state.
3. Compare full and staged loading over the same 10 Mbps, 80 ms cache-disabled profile. Repeat cold boots, block a model, verify the visual handoff and replay the course seam. Keep this build isolated from the release pack.

**Local result** · The staged preview passed the cold-start and gameplay checks in the [performance report](PERFORMANCE_REPORT.md#staged-first-play-preview). The next delivery gate is to measure the same loading path on an approved CDN preview and representative Android hardware. The gateway geometry gate remains open under MR09.

## Gateway masonry correction

1. **MR09 geometry**. Correct the known scene-origin rotation in the existing Blender generator. Keep each stone at its intended arch position and orientation. Preserve the existing gateway design and placement.
2. **MR09 asset QA**. Generate an editable master and both GLBs outside the release directories. Check all 38 stone centers and their contact with the archivolt, clean reimport, bounds, UVs, embedded maps and triangle budgets. Keep before and after evidence.
3. **MR05–06 integration**. Serve the two repaired GLBs in a separate staged preview. Capture matched approaches from all three lanes and compare with the railway reference. Repeat the deterministic 30–60 second gameplay test and the Node regressions. Preserve the existing release and local stable preview.

## Supplied Medina runner

1. **MR08 asset**. Inspect `base.glb` and prepare a browser derivative with four normalized weights per vertex. Keep the original surface, material, bind hierarchy and ten animations. Record the source and derivative hashes, pose and transfer size.
2. **MR11 animation**. Preview every source clip in the runner's pre-game lobby. Keep the chosen runner independent from the previewed animation. During gameplay, drive the authored clips from idle, running, speed, jump, slide, stumble, recovery and loss without applying source root travel to the simulation.
3. **MR05–06 integration**. Check the real lobby launch, preview, mobile controls, gameplay actions, retry, asset failure and a 30–60-second run. Measure desktop frame times with the supplied 500,000-triangle model. Keep the built-in courier available and separate this local build from publication.

## Medina sprint, audio and daylight

1. **MR11 clips**. Merge the animation channels from the two textured exports only after matching the bind hierarchy. Use the sprint as the default gait and the authored stumble for glancing collisions. Keep all original previews and verify the new clips in the actual game.
2. **MR05 settings and music**. Persist validated animation choices through the existing admin settings route. Pass the configuration to the rail iframe and reuse the runner radio catalog. Check permission, persistence, mute, pause and resume.
3. **MR13 rendering**. Balance the high-dynamic-range sky reflections, daylight and lobby lighting. Compare actual PBR character captures at the same camera and clip, then verify that the 30–60-second course remains playable.
