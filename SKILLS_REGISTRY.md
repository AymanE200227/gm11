# Moroccan Rail Runner skills registry

| Tool or repository | License and local location | Compatibility and application |
| --- | --- | --- |
| [EL4CTEO Blender Skills](https://github.com/EL4CTEO/blender-skills) | MIT, `reference/el4cteo-blender-skills` at `fb92cfb` | Clean checkout verified. Ran `mesh_stats.py` against the coach master, which exceeded the generic web prop thresholds. Prior headless runs used baking, rig, QA and review workflows. [Coach stats](output/rail-recovery/phase0-coach-mesh-stats.log) |
| [Blender Game Skills](https://github.com/majidmanzarpour/blender-game-skills) | MIT, `reference/blender-game-skills` at `f0ef293`, project skill at `.agents/skills/blender-image-to-3d` | The author tested Claude Code. The manual shell workflow was verified on the coach and rerun against the gateway. The gateway imported and rendered but failed the ground-plane check. Automatic discovery by the desktop skill picker is untested. [Gateway result](output/rail-recovery/phase0-gateway-roundtrip/roundtrip.json) |
| [Three.js](https://github.com/mrdoob/three.js) | MIT, installed r180 | Existing WebGL renderer, GLTFLoader and instanced batches retained. Renderer sizing verified against the installed source |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | MIT, candidate | Consider after measuring bytes and decoding on the existing geometry. No new encoder or decoder pipeline activated |
| [glTF-Blender-IO](https://github.com/KhronosGroup/glTF-Blender-IO) | Apache-2.0, Blender's bundled glTF import/export | Active in the Blender asset path. Current coach cleanly reimported |
| [Material Maker](https://github.com/RodZill4/material-maker) | MIT, candidate | Possible procedural PBR authoring. Current embedded PBR set and Blender bakes are sufficient for the stabilization phase |
| [Rapier](https://github.com/dimforge/rapier) and [cannon-es](https://github.com/pmndrs/cannon-es) | Apache-2.0 and MIT respectively. cannon-es 0.20 is installed | Keep deterministic lane physics. Arena uses Cannon for effects. Neither physics engine is newly integrated in the rail runner |
| [Blender](https://github.com/blender/blender) | GPL, portable Blender 5.2.3 LTS under `reference/tools/blender52` | Headless import and Workbench render verified. No Claude plugin, Blender MCP server or external account was required |
| Animation optimization, Playwright and playable-game QA | Historical notes reference `.codex/skills`; that directory is absent in the 2026-11-10 workspace scan | Past use is documented, but those local skills were not available for fresh inspection in this snapshot |
| Wrangler | Local Agent Skill and project Wrangler 4.151.0 | Used to dry-run, verify accounts, deploy and verify the two Workers and R2 release |

Prior graphics and reverse-engineering research is recorded in [PROJECT_AUDIT.md](PROJECT_AUDIT.md) and [THIRD_PARTY.md](THIRD_PARTY.md). A checkout or skill description establishes availability. Run the relevant script and inspect the result before marking an asset pipeline verified.

## Hyper3D MCP and Blender check — 2026-11-10

- VS Code user configuration has a `servers.hyper3d` HTTP entry for
  `https://api.hyper3d.com/api/mcp`. OAuth credentials are handled by the
  authorization flow, not stored in the JSON entry. The user completed browser
  authorization; Hyper3D tools are available in the current chat.
- Hyper3D MCP is available in this chat through the Rodin tools:
  `rodin_create_uploads`, `rodin_list_uploads`, `rodin_generate`,
  `rodin_generate_agentic`, `rodin_generate_rigging`, `rodin_generate_bang`,
  `rodin_get_status`, `rodin_get_result`, `rodin_wait`, and
  `rodin_list_animation_presets`.
- A read-only preset query succeeded and returned the Human animation catalog.
  Read-only model and image library queries returned zero saved uploads for the
  connected account. This does not establish that the account has no models
  outside the saved upload library.
- No generation, upload, download, or credit-consuming action was performed.
  Do not treat the tool connection as proof of local asset ownership or of
  access to every Hyper3D workspace model.
- The project-local `blender-image-to-3d` skill was inspected but not executed
  because this audit did not request a new model. Portable Blender 5.2.3 LTS
  was present and `--version` verified. No Blender operation was performed
  during this audit.
