# LAMA technical inventory

External shallow clones are in ~/LAMA-references. No third-party code installed into Game11. Revisions are inspection snapshots. License labels apply to repository code, check assets separately. See LAMA_SKILLS_INDEX.csv for individual instructions and full paths.

| Source | Commit | License | Requirements | LAMA scope |
|---|---|---|---|---|
| [claude-code-game-studios](https://github.com/donchitos/claude-code-game-studios) | [abc0de79d6](https://github.com/donchitos/claude-code-game-studios/commit/abc0de79d6ceb0b5d7aa693945849b3937afbe6a) | MIT | Claude Code, project documents | Design, UX and quality checks only. No scaffold or install. |
| [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | [47ad654288](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/commit/47ad654288b1dfa9056d8109af64e0e337e9e4d9) | Apache-2.0 | Agent instructions, matching engine | Check the local Three.js r180 API. Skip unrelated engines. |
| [godogen](https://github.com/htdt/godogen) | [07eaa1d11e](https://github.com/htdt/godogen/commit/07eaa1d11e82dc15bfdee1fcda994ec09cb6d965) | MIT | Godot 4, CLI and provider setup as appropriate | Capture and asset planning only. No paid generation. |
| [sprite-gen](https://github.com/aldegad/sprite-gen) | [58727c80c8](https://github.com/aldegad/sprite-gen/commit/58727c80c8e9ef93872867d6654145f700d80bb7) | Apache-2.0 | Python and media tools per skill | Original sprite timing and alpha QA only. |
| [godot-mcp](https://github.com/Coding-Solo/godot-mcp) | [1209744fad](https://github.com/Coding-Solo/godot-mcp/commit/1209744fad78f3998f98c7394fd0f6ef50da5281) | MIT | Godot, Node and compatible MCP client | Only with a real Godot workspace. |
| [unity-mcp](https://github.com/CoplayDev/unity-mcp) | [e73e87feeb](https://github.com/CoplayDev/unity-mcp/commit/e73e87feeb53013995d9c63f0227fc70765daaf8) | MIT | Compatible Unity Editor, Python and uv | Only with a matching editable Unity project on a copy. |
| [studio-rust-mcp-server](https://github.com/Roblox/studio-rust-mcp-server) | [b0b6474f55](https://github.com/Roblox/studio-rust-mcp-server/commit/b0b6474f55eb1772254d98533e40e8f5abc2260b) | MIT | Roblox Studio | Legacy reference only. Use Studio built-in MCP for Roblox projects. |

## Version boundaries

The most recent commits in the seven shallow clones above are dated 2026-11-09, 2026-12-18, 2026-11-21, 2026-12-18, 2026-04-16, 2026-12-15 and 2026-04-03 respectively. These are snapshot dates. The Roblox repository explicitly retires its server. No installer, external hook, scaffold or generator ran in Game11.

Game Studios needs Python 3 to read project.yaml. The web skills reference Three.js r187, so verify examples against the installed r180. Godogen's engine-guide/threejs.md covers captures, but its Vite template is unnecessary here. Sprite-gen 4.5.0 uses CPython 3.11+ and tests on 3.14. Godot MCP needs Node 18+ and a Godot editor, with 4.4+ needed for UID tools. Unity MCP lists Unity 2021.3 LTS through 6.x with Python 3.10+ via uv. The installed Unity 6000.1.11f1 and 6000.6.11f1 editors alone cannot edit this checkout's compiled Unity games.

## Rendering decisions

The tested browser uses Three.js WebGL2 via ANGLE on Radeon Vega 8, driver 31.0.21921.1000. Android embeds WebView with min SDK 24 and target/compile SDK 36. No supported native swapchain or matching FSR integration was found in those routes. [AMD FSR 3](https://gpuopen.com/fidelityfx-super-resolution-3/) and [AMD SDK](https://gpuopen.com/amd-fsr-sdk/) document native API and hardware requirements. Keep original Unity resolution. No frame generation, synthetic counters or forced sharpening. Require matching source, hardware, stable real frames, separately measured presentation, latency and image integrity before any native opt-in.

[Swappy](https://developer.android.com/games/sdk/frame-pacing) belongs in a native OpenGL ES or Vulkan presentation path. Check engine pacing first. [ADPF](https://developer.android.com/games/optimize/adpf) is a candidate for measured thermal and thread hints when native workload ownership is available. No ADB device was connected. Vulkan support, OpenGL ES fallback, Perfetto/AGI, thermals and input latency need physical testing.
