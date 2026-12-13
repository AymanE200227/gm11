# Game sources

## Separate Subway Surfers local reconstruction (2026-11-03)

The user supplied com.kiloo.subwaysurf 3.70.2 / 96750 as a local APK. REA and
AssetRipper inspected/exported its actual city meshes, textures, rigs, clips and
effects. These are SYBO's assets, not Game11-created artwork or an open asset
license. The new game is restricted to local review; distribution rights have
not been established and no public asset upload is claimed.

https://github.com/CelianF/subway-assets-renderer, AGPL-3.0-only, commit
aab279eb9f5e88af9a91506f9d53af371fbf3fbe, is retained under reference/ with its
license and source. Its AssetRipper-based exporter and build-time map/animation
conversion were used. The local converter's tools/build_manifest.mjs exports
selected parsing helpers for the local adapters in output/subway-original/.
No AGPL viewer/layout module is bundled into the browser runtime. Game11's
renderer and gameplay were independently implemented; recovered data is not
claimed to be original Unity C# method-body recovery. See SUBWAY_CLONE_WORK.md
and web/games/subway-surfers-clone/assets/ORIGIN.json for evidence and boundaries.

## Among Us-style game (4.3)

https://github.com/AI0702/Among-Us-clone was inspected as a gameplay reference
(README, server.py, board.py, gamefunctions.py; upstream code is Unlicense).
Its Python/Pygame/LAN runtime is not embedded in Game11. The web game uses
independently implemented authoritative rules and original canvas/CSS artwork.
No upstream ripped Innersloth artwork, map, music or sprites are redistributed.
Among Us is an Innersloth trademark; this is an unofficial, unaffiliated adaptation.
The lobby MP3 is the user-supplied WhatsApp MPEG file, copied unchanged. Its
distribution rights remain the app owner's responsibility.

## Draughts

https://github.com/gartz/draughtsjs (MIT, copyright 2014 Gabriel Reitz Giannattasio).
The diagonal movement, capture scanning, promotion and flying-king approach was
adapted into `server/boards.js`. The upstream DOM/event-based engine is not loaded
unchanged: the online adapter uses serialized state and authoritative server moves.
Our documented variant requires captures, permits backward captures by men,
ends the turn on promotion, and adds repetition/80 quiet-ply draws.

## Tic Tac Toe

https://github.com/mirokrastanov/TicTacToe (MIT, copyright 2023 Miroslav Krastanov).
The winning combinations and circle-first turn order were adapted for server-side
play. Win detection now precedes the full-board draw check, fixing ninth-move wins.
The original local-only UI is replaced by the shared Darija multiplayer interface.

Full licenses ship in `web/vendor/draughtsjs-LICENSE.txt` and
`web/vendor/tictactoe-LICENSE.txt`, accessible from the app credits page.
Original reference checkouts are in `reference/` and are not deployed.

Lucide icons retain their existing license in `web/vendor/`.
Existing card images were retained from the supplied app assets.

## 5.9 Graphics and Arcade

MengTo/Skills commit `398cd41c86ba42fbb30e944ae507f463648f08b7` was used for
design-first layout, Retina rendering, animation lifecycle and playable-game QA.
The four skills were installed locally and read during this work. No skill
runtime or demo dependency was added to the shipped application.

The user-provided `gladihoppergames` clone contains the compiled Gladihoppers
3.0.1 game by Dreamon Studios. Its Unity data and runtime remain unchanged;
Game11 supplies a loader restoring the original SDK bridge and an isolated
arcade wrapper. Upstream SDK failures do not grant advertised rewards.

Subway Runner is a browser adaptation of the provided
`johnzieman/Subway-Surfers-Unity-Game` character prototype, commit
`e1e7c50e6df080ef648ef7a9071b111ff0f66f29`. Character and animation FBX files
are retained, with new browser gameplay. It is not an official Subway Surfers
release or an unchanged Unity build. See its deployed PROVENANCE.txt.

Runner physics uses cannon-es 0.20.0 (MIT), whose license is included at
`web/vendor/cannon-es-LICENSE.txt`. Three.js is already used by the application.
New bitmap artwork was generated with the built-in image tool; prompts and
asset ownership are recorded in DESIGN_ASSETS.md.

## Moroccan Runner Characters

The two supplied Moroccan boy GLBs are by Mrigua Mohamed, licensed CC BY 4.0.
Unchanged binaries, original titles, source links and runtime modification
disclosures are retained in `web/games/subway-runner/assets/MOROCCAN_CHARACTERS.txt`.
The runner also displays a visible attribution beneath the character selector.
Game11 adds procedural skeletons and animation at runtime; the supplied models
contain no original rig or animation clips. Existing FBX art remains available.

The chase controller uses deterministic fixed-step kinematics, not rigid-body
contact impulses. cannon-es remains used by the existing cosmetic pack physics.
Shellishack/3d-web-game-dev-skills and jerrymakes/codex-game-skills were cloned
under `reference/` for inspection. No skill runtime or new framework is bundled.

## Version 4.0 references

The additional Ttijari, Card-Game and y0uCeF/Ronda repositories were reviewed for interaction ideas only; no code or images from them are distributed. See `SOCIAL_AND_AUDIO.md` for scope and licensing notes. The five WAV files were supplied directly by the user. Server-side JPEG dimensions are checked with `image-size` (MIT), whose license is retained in `web/vendor/image-size-LICENSE.txt`.

## Runner reconstruction research — 2026-11-02

REA (morluto/rea, MIT) was used as a local analysis tool, not bundled into the
game. The evidence ledger is output/runner-reference-evidence.json; the bounded
analysis of Game11's previous Runner bundle is output/rea-runner69-summary.json.
The johnzieman Unity sample was inspected as reference only. Its custom art/code
reuse rights remain unresolved, and none was newly copied into the game.
Official SYBO Help Center documents informed behavior requirements. New Medina
simulation, surface contacts, power-up geometry and architectural detail modules
are original Game11 implementations, not recovered commercial Subway Surfers
source, models, textures, sounds or exact physics constants. Existing supplied
character/art/audio attributions and original files remain intact.

## Local Subway medina conversion

The architectural kit, trains, barriers, sun medallions, character geometry and runtime rig in web/subway-clone-medina*.js are newly authored for Game11. medina-menu.webp is a compressed copy of the supplied reference. Inherited chaser, board, sounds and powers retain the earlier local clone provenance. No additional commercial-game extraction was performed for this stage.

The separate public Moroccan Rail Runner uses the Game11-authored Medina kit, a palette variant of the Game11 courier rig as its chaser, Game11's modeled carpet and pickups, and synthesized Web Audio effects. The user-supplied Medina design is its menu and lobby art. The public build excludes the extracted maps, chasers, character models, board, sounds and pickup assets.

EL4CTEO/blender-skills was cloned to reference/el4cteo-blender-skills at fb92cfb4cc5a238c22113a6a230b09f535bd0656. Its root license is MIT, copyright 2026 EL4CTEO. The requested entries were inspected; core, environment kits, optimization, lighting, baking, export, rigging and asset QA informed this authoring pass. The initially installed Blender 5.1 was insufficient. A separate official portable Blender 5.2.3 LTS is now under reference/tools/blender52, verified with vendor SHA256 723f08a4401502561eb763cdeacf8745b31e5f3f154d287d3830d97cf75dc2fb. Source https://github.com/EL4CTEO/blender-skills.

The cloned bake_maps.py, qa_check.py, rig_check.py and review_shots.py were actually executed through project scripts on Blender 5.2.3. The project QA wrapper changes one unsupported stepped bpy collection slice to an equivalent list slice; it preserves upstream checks and sampling. The upstream checkout remains unchanged. No Claude plugin, Blender MCP server, remote generation service or authentication was installed. Blender and the skill scripts are authoring tools outside the web resource pack; no Blender/GPL runtime was embedded in the game. The resulting architectural/courier GLBs, editable blend files and PBR maps are newly authored Game11 assets. Detailed provenance, metrics and QA are retained in reference/artwork/medina and output/medina-native-qa.json. Runtime uses the existing Three.js 0.180.0 loader/instancing architecture.

Other supplied repositories were inspected through public metadata and licenses. Blender uses GPL terms, MPFB2 code is GPL-3.0 with CC0 assets, GameRig is GPL-2.0, Material Maker and meshoptimizer are MIT, glTF-Blender-IO is Apache-2.0, and bene-proggen-maps is GPL-3.0. Metadata showed current 2026 pushes and none archived. Push dates do not establish compatibility. None was added to runtime. Existing Three.js exporters/loaders provide the verified courier export.
# Chess legal-move engine (palace local practice)

- chess.js 1.4.0, https://github.com/jhlywa/chess.js, BSD-2-Clause.
- Used through the pinned npm dependency for legal moves, check/mate/draw,
  promotion, en passant, castling and PGN saves. License retained in
  `node_modules/chess.js/LICENSE` and bundled distribution notice.

