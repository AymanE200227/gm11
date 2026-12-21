# Catch & Run mobile test • bundle 85ab37332cb740b5

This file records the first benchmark and comparison. The portrait calibration pass uses the later pack measurements recorded in LAMA_PROGRESS.md. The initial overlay and timings below refer to the older bundle.

## Review frame and method

The source is the supplied 709 × 1536 portrait. Edge captured seed 23, high, at 405 × 878 in output/playwright/riad-1797877256114. The opening HUD screenshot runner-0.png shows 1:27. The mark was requested at launch, then input and screenshot readback took time. See runner-run.json for simulation times. The reference is a different moment in a chase. The game keeps its actual timer, role, lane positions, shield and opponents. The loading image and tile use the supplied artwork. They are excluded from gameplay evidence.

Approximate manual boxes in normalized left, top, right, bottom coordinates, origin top left. The last two are partly occluded or moving. Do not infer an absolute camera calibration or use pixel differences as a quality grade.

| Element | Target | Live launch |
|---|---|---|
| Emerald runner | .482 .535 .759 .868 | .442 .544 .825 .905 |
| HUD excluding extra controls | .021 .012 .980 .048 | .035 .014 .963 .058 |
| Tower shaft | .584 .098 .678 .189 | .593 .125 .701 .303 |
| Tram including pickup | .705 .199 .918 .336 | .681 .281 .978 .482 |
| Approximate perspective horizon y | .26 | .27 |

Run node scripts/catch-compare.mjs with this capture directory and portrait path. The script draws both at the same viewport, overlays both images and rasterizes approximate hand-traced runner outlines with the shield excluded. Intersection 12,616 pixels, union 24,799, IoU 50.9%. This is pose-specific overlap, not overall similarity. Retrace if the frame changes. The earlier 30 s running pose was about 25% of screen height. Bringing the camera forward increased the opening silhouette to 36% against a target of 33%. The hand, trailing foot and back emblem still diverge.

## Inferred scene scale and actual rendering choices

A single painting has no metric calibration. Starting from a roughly 1.9 m athlete and a street about four body heights wide, use 2.25 m lanes, about 8 m paving and a 0.15 m curb. Keep a 7.1 m clear corridor at player height. Bays span 7.25 m with heights 6.65–8.5 m. Train visual bounds are 1.72 × 3.2 × 7 m, bus proxy 1.85 × 2.8 × 5.6 m, barrier 1.75 × 0.85 × 0.7 m. The bus uses a resized tram. All outcomes use the shared simulation. The distant tower is a 7.7 × 12.1 m image relief at z −51. It does not provide close-range parallax.

The runner camera starts 3.17 m high and 4.72 m behind, shifted left 0.285 m with 54° vertical FOV, looking toward y 0.46 at z −7 (13° downward). Boost widens the view. Warm light from upper left, soft contact patches, high-tier mapped shadows and blue atmospheric haze aim for the original sunlit sandstone and teal. The repetitive paving, palm canopy and under-detailed plaster still lack the reference's surface variation and bounced light. Accurate roughness and color temperature cannot be recovered from this image alone.

## Acceptance rubric

Target at least 90 of 100 after direct visual review, with no blocking deformation, clipping, unattached equipment, invisible obstacle, gameplay or performance defect. Each category needs matching footage at launch, movement and action. No overall score assigned.

1. Composition and camera (20). Partial. Match horizon, actor size, lane perspective, tower and tram boxes at comparable distances.
2. Character and animation (25). Fail. Improve sleeve and wrist deformation, foot contact, embroidery, gripping, transitions and the foreground catcher's visibility. A wrist endpoint match only tests attachment.
3. Street and materials (25). Fail. Add facade diversity, near palms, clear landmark, rail placement, modeled car replacement and more accurate illumination.
4. Lighting and depth (15). Partial. Check color under shade, contact, softness, occlusion and distance haze on device.
5. Interface and effects (15). Partial. Arabic HUD retains extra controls and larger cooldowns. Recheck safe areas and visual priorities.

## Instrumented desktop run

Use node scripts/qa-riad.mjs then node scripts/catch-report.mjs with the run directory. PLAYWRIGHT_PATH may point to an installed Playwright package. Includes recording and screenshot overhead. Intervals use performance.now around rendered game updates. The 1% low is 1000 divided by the mean of the slowest 1% of intervals. CPU submission includes JS, driver and capture work. GPU timings use asynchronous disjoint timer queries. Input is event dispatch to submit, excluding display latency.

| Edge 90 s | Runner high 405 × 878 | Catcher low 390 × 844 |
|---|---:|---:|
| Seed | 23 | 37 |
| Ready ms | 10082 | 7160 |
| Updates/s and 1% low | 52.19 / 8.58 | 57.62 / 11.11 |
| Frame p95 / p99 ms | 24.2 / 31.2 | 19.6 / 26.6 |
| CPU / GPU p95 ms | 15.4 / 8.46 | 12.9 / 11.17 |
| Input to submit p95 ms | 25.7 | 24.6 |
| Mean draws / triangles | 71.8 / 305240 | 70.9 / 308462 |
| Peak sampled JS heap MB | 71.8 | 72.5 |

These are different seeds and roles, not a controlled quality-tier benchmark. Large outliers include first frames and synchronous canvas capture. Long tasks do not identify GC. Thermal, sustained physical performance, GPU bytes, leak slope and display latency remain unknown. No generated frames.

## Technical scope and reproducibility

1. Use npm run build:catch-run for the isolated esbuild adapter. It verifies artist source files when present and reuses packed assets on a clean checkout. Offline art regeneration requires the source pack and intermediate output/riad workspace. scripts/catch-registry.mjs joins generation and validation records against the shipped GLBs. Null provenance is unknown. Production licensing remains open.
2. Game Studio foundations, WebGL, asset pipeline and playtest guided scene ownership, instancing, traceable GLB loading and browser inputs. The local studio performance guidance and gamedev Three.js examples informed the query timing and loading checks. Context7 Three.js compileAsync guidance was checked against r180. glTF Transform, Meshoptimizer, Sharp and Khronos validation were used for derivatives. The seven-mesh coin went from 17,408 to 1,129 triangles and 3,248,128 to 179,048 bytes. Blender 5.1 background Python produced the 630 triangle curb. No new Rodin generation or interactive Bridge edit.
3. The WebGL2 renderer has no integrated native FSR frame interpolation, DLSS, XeSS, Swappy or ADPF. Keep the existing conditional adaptive resolution. No forced Unity change. KTX2/Basis, WebGPU, spatial upscaling, native Vulkan/GLES comparisons and physical profiling remain unverified. See GPUOpen FSR SDK and Android games frame pacing docs before native experiments.
4. Run npm test and node scripts/qa-catch-catalog.mjs with an isolated server or the test Worker. The script creates a test account. node scripts/catch-stage.mjs makes a distinct Worker config in output/catch with its own Game11 binding and a filtered mirror. Never use the production config for this preview.
