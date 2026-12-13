# Moroccan Rail Runner asset catalog

| Asset | Authoring and runtime paths | Evidence and open review |
| --- | --- | --- |
| Medina runners | `web/subway-clone-medina-runner.js`, `web/subway-clone-medina-hero.js` | The local game offers the supplied 52-joint runner, with its matched albedo, normal, metallic and roughness maps. The original 20-joint courier is available during download and after failures. [Asset verification](output/rail-recovery/medina-base/asset-validation.json) |
| Medina chaser | `web/subway-clone-medina-effects.js` | Reuses the courier rig with a distinct palette and chase adapter. Identity and animation polish open |
| Gateway and district kit | `reference/artwork/medina/`, `scripts/model-subway-medina-kit.py`, `scripts/model-subway-imperial-districts.py`, `web/subway-medina-districts.js` | Imperial gate and LOD, royal house, carved facade variants, cupola, minarets, palms, souq, terrace, court, kasbah and alley bridge. The current gateway reimport failed ground-plane validation. Thirty-eight stones rotate around the scene origin. [Pivot diagnostic](output/rail-recovery/phase0-gateway-pivots.json) |
| Imperial teal and crimson coach | `reference/artwork/medina/imperial-coach.blend`, `assets/imperial-medina/imperial-coach.glb` | GLB imported into Blender 5.2.3 with five meshes, 17,984 triangles and 13.95 units of visible height. Browser clearance uses the 14-unit roof. See `output/rail-recovery/coach-roundtrip/` |
| Blue cargo, ramps and barriers | `blue-cargo.blend` and GLB, procedural rails/ramp/barriers in `web/subway-clone-medina.js` | Train and ramp collision regression tests pass. Cargo appearance and hazard polish still need review |
| Carpet, shoes, magnet, multiplier and jetpack | `web/runner-powerup-visuals-source.js`, `web/subway-clone-medina-effects.js` | Original merged geometry. Carpet shield passed in play. Effect presentation and full visual power coverage need review |
| Coins and audio | Coin geometry in `web/subway-clone-medina.js`, Web Audio effects in `web/subway-clone-medina-effects.js` | Local collectible scores and short synthesized effects. Finish pickup particles and sound mix review |
| Materials and reference art | Embedded sandstone maps, woven silk PNGs and supplied Medina menu art | Public files under `web/games/moroccan-rail-runner/assets/imperial-medina/` and `web/images/moroccan-rail-runner.webp`. Inspect material contrast and eliminate unnecessary repeated payloads |

The Game11-only build allowlists release files in `scripts/build-moroccan-rail.mjs`. Editable masters and the local APK reconstruction remain separate. See [THIRD_PARTY.md](THIRD_PARTY.md) for provenance.
