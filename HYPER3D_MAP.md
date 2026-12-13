# Hyper3D user map integration — 2026-11-14

The user supplied three existing Hyper3D assets, then nine new reference images and explicitly requested Hyper3D generation of the missing kit. Reuse the existing apartment, gateway and articulated tram. Generate separate missing architecture/props, preserve original inputs, and validate outputs before runtime integration. Generation uses existing Hyper3D credits; no subscription or credit purchase is authorized. Target: current public Moroccan Rail Runner (`web/games/moroccan-rail-runner`), not the older chase game.

## Original intake and acceptance at the time (14 November)

1. **PASS** Retrieve the three authorized assets through Hyper3D MCP and archive original geometry/textures without overwriting them. `reference/hyper3d-user-map-20261114/source-manifest.json` records file sizes, SHA-256 and permanent source pages. No signed download URLs are retained in the manifest.
2. **NOT TESTED** Inspect each actual mesh, UV layout, material maps, orientation and dimensions; identify what each depicts before choosing placement. Create bounded GLB derivatives and preserve provenance.
3. **NOT TESTED** Integrate all suitable supplied scenery into a named Moroccan map while preserving the existing map, characters, controls, gameplay collisions, pickups, scoring and accounts. Scenery must not intrude into the playable corridor or create invisible obstacles.
4. **NOT TESTED** Select the new map from the game lobby, with a working loading/error state and a preserved original map option. Avoid mandatory new downloads for the old map.
5. **NOT TESTED** Run relevant regression tests and a production game build. Validate GLB embedded resources, finite bounds and actual triangle/material counts.
6. **NOT TESTED** Inspect actual portrait/landscape game renders and perform 30–60 seconds of gameplay. Record asset errors, controls, frame-time/draw-call observations and remaining limitations. Desktop checks are not physical Android acceptance.
7. **NOT TESTED** Reconcile the resource manifest and document release status. No new release is claimed by this task without actual deployment verification.

## Verified integration boundaries

- Root has no Git repository; existing source and unrelated changes must be preserved.
- `web/subway-clone-medina.js` supplies GLTFLoader-backed model kits and district prefabs; `web/subway-medina-districts.js` supplies placement.
- `web/subway-clone-world.js` supplies instancing and separate gameplay colliders. New art must not change authoritative physics.
- Existing rails occupy the foreground X corridor approximately -29 to +29 game units. Side assets need bounds-based clearance, not guessed origin positions.
- `scripts/build-moroccan-rail.mjs` validates an explicit release allowlist and requires self-contained GLBs; update it intentionally for new map assets.
- Source files: `08e98090-dfa3-49d1-ac12-ec871c58762b/base.obj`, `85207844-0155-41b4-bbbc-389c78b435e4/lod_basic_pbr.fbx`, `cb44c2ae-43d4-4df1-81a1-3137d5cf86db/base.obj`, each with diffuse, normal, metallic, roughness, packed PBR and shaded maps.

## Work log

- Latest reference coverage: existing apartment corresponds to photo (2), existing tram to (6), existing gateway covers the principal arch. Photo (3) rose/white arcade residence, (4) contemporary residence, (5) angular residence, (7) historic corner block and (8) cream apartment remain separate generation subjects. Traditional kit-sheet subjects are tracked individually rather than generating a fused scene.
- Generation stage 1: royal riad, market building and rose/white residence. Stage 2: contemporary, angular and historic residences, plus cream apartment. Stage 3: remaining traditional modular kit (mosque, minaret, palace, bridge, street arch, balcony/wall modules, stall/cart, lamps/banner, rail vehicles/track/obstacles, foliage and small props). Do not mark later stages complete based on the first models.
- Actual Blender 5.2.3 import/export completed for all three existing assets. Derivatives target approximately 45k triangles each, 2K atlases, unique materials. Export reported invalid-mesh warnings for source meshes; topology/round-trip inspection is still required before shipping these derivatives.

- Reauthenticated existing `hyper3d` entry; actual MCP `rodin_get_result` succeeded for all three IDs.
- Downloaded 21 files with `scripts/download-hyper3d-assets.py`; originals retained under `reference/`.
- Selected existing Blender image-to-3D inspection/export gates and playable-web-game QA workflow; no new runtime dependency.

## Salé tram line integration · 26 November 2026

**Playable locally.** In Moroccan Rail Runner choose **سلا · خطّ الترام** in the map menu. The selector opens `?map=sale-tram`. Five districts use all six completed scenery models from the project archive. The two gates open onto side plazas. The articulated tram occupies its own track. Playable trains use the existing collision and roof profiles. The original character selector, pickup positions and course layout remain shared.

| Asset | Near / distant triangles | Placement |
|---|---:|---|
| Apartment | 14,000 / 7,498 | Modern residential frontage |
| Tiled gateway | 16,000 / 16,000 | Side-plaza entrance. Both distances share one mesh to preserve the scanned opening |
| Articulated tram | 13,999 / 3,994 | Parallel tramway and station |
| Imperial arch | 21,500 / 3,499 | Railway and street districts |
| Rose arcade residence | 18,992 / 7,945 | Balcony frontage and station approach |
| Royal riad | 24,000 / 4,000 | Traditional frontage and palace district |

1. **Import verified.** The [runtime catalog](web/sale-tram-assets.json) binds each content-addressed GLB to its Hyper3D source ID and SHA-256. The six files total **9,849,300 bytes**. Blender 5.2.3 reimport and rendered review caught holes in the first distant meshes. Welding split seams, retaining window-scale forms and sharing the tiled gateway geometry corrected the visible defects. The [exporter](scripts/prepare-sale-tram.py) works from the archived source. It can be rerun with `python scripts/prepare-sale-tram.py reference/tools/blender52/blender-5.2.3-windows-x64/blender.exe`.
2. **Placement and delivery verified.** The [placement regression](server/sale-tram.test.js) loads all six shipped geometries and checks both tiers, the ±29 corridor, ground contact, chunk bounds and LOD selection. The [district layout](web/sale-tram-district.js) uses rotated bounds when anchoring the imported forms. The game fetches and integrity-checks the six assets when this map is chosen. Agdal requested zero Salé assets before switching. The required native manifest still contains 200 files. Its pins match the rebuilt menu and game bundle.
3. **Playable in the browser.** The final [portrait replay](output/sale-tram-review/portrait.json) crossed the 5,400-unit seam and reached 6,267 units and 138 coins in 50 seconds. The [landscape replay](output/sale-tram-review/landscape.json) reached 2,665 units. Both used the supplied sprinter, exercised jump, lane changes and pause, and reported zero page or HTTP errors. A [damaged-file test](output/sale-tram-review/damaged-file.json) substituted invalid tram bytes. The browser rejected them and the course remained playable with five imported models. [Recorded gameplay](output/sale-tram-review/sale-tram.webm) · [Actual gameplay frame](output/sale-tram-review/gameplay-district.png)
4. **Build and release.** `build:moroccan-rail` and `build:assets` passed. The [fresh suite](output/sale-tram-review/suite.log) passed 185 tests with no failures or skips. This is a local map addition. Cloudflare publication, APK installation and physical Android performance remain outside this verification.
