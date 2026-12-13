# Moroccan Rail Runner performance report

## Independent 6.4.3 measurements · 25 November 2026

Four matched Rabat low-tier replays on desktop Vega 8 finished at 997 points and 112 coins each. Shortening only the coin draw window from 800 to 360 reduced sampled median GPU time from 8.74–8.85 ms to 6.98 ms. The frame-interval results overlapped. Both physical Android targets remain open. [Independent review and test conditions](RUNNER_6_4_3_DIRECTOR_REVIEW.md) · [Raw comparison](output/astra-review-643/coin-ab.json)

## Current baseline

The active runner is a vanilla JavaScript Three.js r180/WebGL2 game in a cross-origin iframe. Its 60 Hz lane simulation is separate from the draw loop. Repeated scenery uses instanced geometry, cached materials, frustum and distance selection and a 5,400-unit repeating course. Blender and procedural assets feed the same runtime loader. Varying layouts and asset availability affect the number of instances submitted.

| Run | Evidence | Results |
| --- | --- | --- |
| Before camera fix, full local assets | `output/playwright/rail-render-baseline.log` | Edge, Windows AMD Radeon Vega 8 with ANGLE D3D11, 462 × 820 portrait. 44.0 s, 119 coins, 1,136 points, p95 16.8 ms over the last 1,200 frame samples |
| After camera fix, full local assets | `output/playwright/rail-render-fixed.log` | Same renderer and viewport. 44.0 s, 5,502 units, 119 coins, 1,136 points. p95 18.2 ms over the last 1,200 samples. 116–143 calls at checkpoints. Pause stopped both simulation and drawing |
| Public 6.3.0 cold run | `output/playwright/rail-render-live.log` and its console file | 44.0 s and the same course outcome. p95 16.8 ms with 16 model transfer timeouts and procedural fallback. This is a lower-detail sample |
| Original loader WAN checks | Direct CDN test | The 7.25 MB gateway full transfer took 15.9 s alone. A 512 KiB range returned 206 in 1.0 s. The shipped loader starts every model together with a 20 s deadline |
| Four-request candidate | `output/playwright/rail-cold-loader-next.log` | 89.2 s to ready in a cold session with public model URLs. Seventeen of eighteen GLBs arrived. The high-detail gateway hit its per-request deadline |
| Shared-deadline candidate | `output/playwright/rail-cold-loader-final.log` | 94.4 s to ready. All eighteen GLBs loaded from the public CDN, with zero fallback or failed model requests. The candidate bundle was injected by Playwright for this test. It remains a local development change |
| Rebuilt local recovery candidate | `output/playwright/rail-render-recovery.log` | 44.04 s, 119 coins, 1,136 points, no page or WebGL errors. p95 16.8 ms in Edge at 462 × 820. Across sampled checkpoints, 116–143 draws, 493,771–770,714 triangles, frame CPU 3.4–6.3 ms and render submission CPU 2.4–5.2 ms. The magnet capture matches the reported 25 coins and 235 points |

The identical lane-change sample at distance 261.25 moved the camera from 12.8 units, inside the 14-unit coach, to 20 units. Its before and after images are `output/playwright/rail-train-camera-260.png` and `rail-train-camera-fixed-260.png`. The blocked view is confirmed. The exact screenshot stripe pattern remains unconfirmed.

The shipped game pack is about 40.5 MiB. Its 18 GLBs total 40,809,244 bytes. An offline Brotli quality-5 trial measured 17,025,837 bytes for those same payloads before transport. That experiment did not change the published assets. Several architectural GLBs embed the same stone maps, so shared textures and compression are candidates for the loading budget.

Desktop frame timing uses requestAnimationFrame intervals. The recovery run exposed the WebGL GPU timer extension and sampled 72.7 MB of browser-reported JS heap after pause. GPU time, VRAM, animation and collision subsystem timings and long-session memory trends remain unmeasured. Physical Android performance remains unmeasured.

## November 7 transfer investigation

The [source-of-truth baseline](RAIL_RECOVERY_BASELINE.md) records fresh local and public Edge replays. The isolated transfer experiment used the same local game and 18 GLBs for both runs, with Edge at 462 × 820, cache disabled, 10 Mbps download and 80 ms RTT. The loopback test server supplied either the original bytes or pre-encoded Brotli without changing the decoded asset.

| Delivery | Encoded GLB bytes | Time to Play enabled | Gameplay checkpoint |
| --- | ---: | ---: | --- |
| Identity | 40,809,244 | 38.313 s | 1,185.96 units, 25 coins, 234 points, magnet active |
| Brotli quality 5 | 17,025,837 | 18.634 s | Same state at the sampled checkpoint. All 18 models loaded, no fallback |

The byte audit verified both gzip and Brotli by decompression and SHA-256 for every asset. Three byte-identical sandstone maps appear in 14 files, producing 11,079,926 redundant bytes before transport compression. The compressed gateway alone is 1,896,984 bytes versus 7,247,860 raw. The audit found no base color, metallic or roughness conflicts among duplicate material names in the active kit.

The experiment met the lossless transport check. The ten-second first-play target remains open, since the complete compressed set needs 13.6 seconds at 10 Mbps before request latency, decoding and scene setup. Next test a bounded first-play asset set and optional distant scenery. Preserve raw byte-range and Android pinned manifest behavior when testing any future transport change.

[Asset transfer audit](output/rail-recovery/phase2-asset-transfer-audit.json) · [Identity log](output/rail-recovery/phase2-transport-raw.log) · [Brotli log](output/rail-recovery/phase2-transport-br.log) · [Identity gameplay](output/rail-recovery/phase2-transport-raw.png) · [Brotli gameplay](output/rail-recovery/phase2-transport-br.png)

## Staged first-play preview

The opt-in loopback preview enables Play after four opening GLBs. It starts the remaining fourteen requests after Play, with two transfers at a time, and applies the available scenery at pause or results. The replacement batches keep the existing collision and pickup objects. Both sets place the first gateway at the same route coordinate.

| Delivery | Encoded GLB bytes before Play | Cache-disabled time to Play |
| --- | ---: | ---: |
| Full Brotli preload | 17,025,837 | 18.634 s |
| Staged Brotli preload | 2,923,562 | 7.248 s, 7.094 s, 7.197 s |

Edge ran at 462 × 820 with 10 Mbps download and 80 ms RTT. The 44.289-second replay crossed the route seam at 5,400 units and finished at 5,502.25 units with 119 coins and 1,136 points. Its sampled p95 frame interval was 18.3 ms. The full scenery applied under pause while distance, lane, height, support, pickups and score held steady. The healthy run recorded zero page or asset errors.

Two injected HTTP 404s exercised an opening gateway and a deferred minaret failure. Play stayed available and a partial set applied under pause. A separate loss and restart exercised the handoff under results, an emulated touch jump and a rotated viewport with all five controls visible. The matched screenshots show the gateway in both scenery sets. Architectural quality, physical Android, and delivery from the production CDN remain open.

[Full replay](output/rail-recovery/phase2-staged-1-run.log) · [Cold start 2](output/rail-recovery/phase2-staged-2-cold.log) · [Cold start 3](output/rail-recovery/phase2-staged-3-cold.log) · [Failure injection](output/rail-recovery/phase2-staged-4-failure.log) · [Results and touch](output/rail-recovery/phase2-staged-5-matched.log) · [Opening capture](output/rail-recovery/phase2-staged-matched-opening.png) · [Full capture](output/rail-recovery/phase2-staged-matched-full.png)

## Supplied runner local browser run

The supplied mesh has 498,110 vertices and 500,000 triangles. The browser derivative keeps the surface, bind matrices, source animation samples and PNG maps byte-identical. Skin weights are limited to four per vertex and normalized. The compressed rigged GLB transfers 14.46 MB and its three original PNGs total 12.87 MB. This load starts after the launcher reports ready. The game can begin with the original courier while the new model downloads.

At 462 × 820 in Edge, the authored runner completed a 43.85-second replay across the 5,400-unit seam with 119 coins and 1,136 points. The run sampled 36.3 ms p95 and 133 draws with 1,129,731 submitted triangles at the end checkpoint. The full mesh remains above the desired frame-time budget. Physical Android, longer sessions and powered jump coverage remain open.

[Gameplay log](output/rail-recovery/medina-base/browser-play-final.log) · [Missing texture and retry](output/rail-recovery/medina-base/browser-failure-final.log) · [Blender reimport](output/rail-recovery/medina-base/reimport/roundtrip.json)
