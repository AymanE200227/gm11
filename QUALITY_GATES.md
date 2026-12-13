# Moroccan Rail Runner quality gates

Use matching camera, viewport, model tier and route position for visual comparisons. Keep the supplied reference, silhouette and dimensions, wire or UV views, final GLB, reimport results, gameplay capture and test log per asset. Store new review evidence under `output/rail-recovery/` and reference it in the task tracker.

| Gate | Required evidence |
| --- | --- |
| Reference and blockout | Real-world scale assumption, engine axis, gameplay pixel height and measured silhouette bands. The supplied perspective concept controls style. Use orthographic views for ratios and label hidden details inferred |
| Courier and rig | Front, side, back and gameplay views, silhouette overlay, usable deformation topology, UV/texture checks, normalized skin weights, bone and clip manifest, clean GLB reimport, foot and hand contact across actions |
| Environment | The landmark reads through the approach and from all lanes. Separate facades, balconies, market props and roofs create visible depth. Compare close, mid and far LODs and the 5,400-unit seam |
| Train and obstacles | Readable cab, wheels, glass, lamps and roof. Exported silhouette fits the existing lane and collision envelope. Show approach, lane change, ramp, roof, jump and collision |
| Animation and effects | Review idle, run, lane change, jump takeoff and air, landing, slide, stumble, recovery, fall and game over. Test transitions and loop boundary. Collection, dust and power effects keep hazards readable |
| Lighting and HUD | Match the warm sun, polished gold, blue tiles, vivid train colors and layered street contrast in gameplay. Pause, sound, progress and powers reflect real state. Avoid invented wallet balances and level values |
| Loading and renderer | Full-detail cold start with every expected model. Fail a transfer intentionally and confirm usable fallback or Retry. Zero WebGL errors and no camera-through-coach frame in the targeted lane-change replay |
| Performance | Run 30–60 seconds with timing, renderer, device, viewport, DPR, quality, draw and geometry counts. Target 60 FPS on capable devices and 30 on lower-end devices. Capture p95 and stalls, CPU, GPU timer when available, heap and graphics allocations where measurable |
| Release | Regression suite, source build, SHA-verified assets, signed package and public gameplay. Verify physical Android separately. Keep the extracted reconstruction outside the production pack |

The slice gate requires the courier, landmark street, one coach, controls and representative play to pass together before adding new city themes.
