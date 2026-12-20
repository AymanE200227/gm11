# Astra execution prompt | LAMA · لمة مغربية

Work in the existing local game11 workspace. The GitHub reference is https://github.com/AymanE200227/gm11. Execute the work, beginning with the invisible localhost changes. Deliver one verified playable improvement at a time and continue through the backlog. No production deployment, publication, APK release, remote push or paid generation.

## 1. Protect Claude’s work permanently

Read applicable AGENTS.md files and project notes. Add this preservation rule in a new project instruction file referenced by an additive entry in the applicable AGENTS.md if safe, preserving all existing instructions. Keep it active across future sessions.

Never modify, remove, replace, bypass, disable, shadow or silently rewrite Claude’s logic. Treat unattributed local work as protected too. Preserve assets, Unity originals, configuration, saved data, protocol contracts and existing modes. Before extending any behavior, ask why Claude implemented it this way. Trace callers, tests, dependencies and constraints. Record the evidence in one sentence. Follow that design first. Use existing extension points, additive modules, separate opt-in modes and isolated test fixtures. If a change to protected logic is unavoidable, present the exact conflict, minimal proposed diff, risk and rollback for explicit approval. Continue independent work.

Locate the real workspace, including local-only files, nested projects and worktrees. Check Git status, staged and unstaged changes, recent commits and untracked files where Git exists. Never reset, clean, stash, pull over local edits or initialize Git. Snapshot and hash affected files before builds. Preserve generated files that may contain unique edits. Rebuild in a disposable copy first. Keep QA data under output/ in a separate DATA_DIR. Never run two servers on the same SQLite database.

## 2. First milestone — show Claude’s actual UI on localhost

Before editing, make a compact numbered acceptance checklist covering this whole brief. Keep the investigation focused on the first missing screen. Do not delay this milestone for repository research.

- Identify the current browser URL, port owner, PID, command line, working directory, server root and loaded HTML. Verify the local package scripts. GitHub currently shows npm start running node --experimental-sqlite server/index.js. Check Node compatibility. The main UI/API convention is http://127.0.0.1:3111/ and scripts/arcade-server.mjs serves /games/ on 127.0.0.1:3113 with explicit index.html paths. Verify both locally. Leave unrelated processes alone.
- Trace the clicked tile through web/index.html, web/app.js, web/arcade.js, routing, iframe URL, game entry, scripts, stylesheets and asset requests. Compare practice, authenticated chase, Moroccan Rail and Arena separately. Check that the selected role, flags, account state and screen orientation actually expose the intended UI.
- Check the local equivalents of build:runner (web/runner-source.js → web/games/subway-runner/game.js), build:arena (web/arena-source.js → web/games/game11-arena/game.js) and build:moroccan-rail (scripts/build-moroccan-rail.mjs). Identify other variants before choosing a build. Never rebuild everything blindly. Verify whether npm start rebuilds anything.
- Compare source, emitted files and decoded network responses using hashes and a distinctive Claude UI string or selector. Inspect console exceptions, 404s, MIME errors, missing assets, CSS cascade, hidden overlays, stale manifests and service workers. Test a clean browser context with cache disabled before touching user storage. Preserve credentials and saves. Check Android WebView resource pinning separately.
- Fix the verified serving, launch or build problem without changing Claude’s logic. If necessary serve the protected copy with rebuilt outputs on isolated ports. Provide a repeatable local start command and exact working URL. Do not present a temporary preview as a repair of the original server.
- Open the actual app through normal navigation. Capture matched before/after screenshots, test the changed controls, reload and restart, and verify again. Report the actual cause, route, bundle, evidence and anything still hidden. Distinguish local-only work, inactive prototypes and unfinished features. A passing build alone cannot close this milestone.

## 3. Runner and catcher

Preserve solo practice, existing bot behavior and the authenticated two-player chase. Trace web/chase-simulation.js, web/runner-match.js and server/store-core.js. Add a separately selectable mode supporting one catcher versus one through N runners. Derive and enforce N from room limits and measured load. Start with one catcher and two real independent runner clients. Keep old room rules and rewards intact.

Build an original Moroccan chase through varied medina lanes, Rabat tram corridors and recognizable local architecture. Use the readable lane movement and responsive rhythm of modern endless runners. Create original characters, layouts, art and sounds. Keep hazards legible before turns and landings.

Give the catcher a ranged shot and an original articulated brass grappling gauntlet with a retractable tether. Telegraph aim, wind-up, range, line of sight, cooldown, miss, recoil, pull, escape and recovery. Give runners clear health, damage feedback, dodge windows and brief protection against repeated hits. Specify capture, escape, timeout, tie, disconnect and rejoin rules. Keep tuning configurable. Prevent unavoidable chain grabs.

Use authoritative simulation for hits, health, captures and results. Validate inputs and prevent duplicate events. Reconcile client prediction and interpolate remote motion. Test latency, jitter, simultaneous hits, late joins, reconnects, role assignment and full rooms. Show a real synchronized round from multiple clients. Label bots accurately.

## 4. Arena and remaining games

Build Arena improvements additively in a separate selectable version using Claude’s existing contracts. Implement a playable duel first. Use fixed-step physics, grounded footwork, believable mass and momentum, responsive input buffering, attack anticipation, active and recovery frames, swept hit detection, blocks, parries, dodges, stamina, stagger and controlled knockback. Synchronize contact, animation blending, sound, hit pause and restrained camera impulse. Verify frame-rate independence, tunneling, wall contacts, interrupted attacks, double hits and recovery after knockdown.

Inventory every available game and route. Reconcile prior requirements with the real project. Include 8-ball rules, fouls, turns, cue controls and ball physics, Carta, Ronda, Dama, XO, deduction games and all remaining modes. Preserve original cards, account permissions, wallet, chat, rewards and settings. Fix reproducible issues in priority order. Test entry, play, end, replay, exit and return to lobby for every mode.

Preserve LAMA’s emerald, black, gold and purple palette, Moroccan details, Arabic/Darija RTL, landscape safe areas, clear touch controls and readable HD labels. Keep score and important messages visible. Fade transient hints after about two seconds. Polish transitions, character reactions, ambient motion, audio cues, mute handling, loading, error and reconnect states. Support reduced motion. Avoid obscuring gameplay.

## 5. Rendering and mobile performance

Consult current primary documentation before selecting technology.

- https://gpuopen.com/fidelityfx-super-resolution-3/
- https://gpuopen.com/amd-fsr-sdk/
- https://developer.android.com/games/sdk/frame-pacing
- https://developer.android.com/games/optimize/adpf

Identify installed engine, rendering path, graphics API, SDK and plugin versions, OS, GPU and drivers. Check actual support. DX12 or Vulkan availability alone does not prove FSR compatibility. No fake FSR, CSS interpolation, fake counters or universal Android switch. Never force reduced resolution on existing Unity.

For WebGL2 prioritize stable real frames through measured draw-call reduction, instancing, LOD, culling, texture budgets, pooling, shader warm-up and elimination of main-thread stalls. Test supported MSAA, FXAA, sharpening and quality tiers one variable at a time. Keep HUD text sharp. Name each technique accurately.

Where a supported native plugin or suitable spatial or temporal alternative exists, prototype upscaling as an off-by-default quality mode. Compare identical sequences for benefit, ghosting, disocclusion, blur, shimmer and UI artifacts. Reject regressions. Consider frame generation only on compatible paths with stable genuine base performance around 60 FPS or better and acceptable measured input latency and image integrity. Report base rendered FPS, generated frames and actual presented FPS separately. Mark unavailable measurements unknown.

For native Android evaluate Swappy, ADPF thermal and performance hints, Vulkan and a justified OpenGL ES fallback. Check existing engine integrations before adding another pacing mechanism. Profile with Perfetto or AGI where supported. Maintain one active rendering surface. Test pause, background, resume, context loss, resource release and repeated scene switches.

Record comparable device, resolution, scene, duration, p50/p95/p99 frame times, CPU/GPU cost, memory, temperature and input latency where measurable. Include sustained physical-device runs. No 60/90 FPS promises based on desktop or emulated results.

## 6. Repository and skill review

Clone these into a separate reference directory outside game11. Record commit, license, prerequisites, supported versions and instructions. If cloning fails, inspect through GitHub and label the coverage. Review scripts and hooks before use. Never allow scaffolding to overwrite project files. Do not import unused engines.

- https://github.com/donchitos/claude-code-game-studios
- https://github.com/gamedev-skills/awesome-gamedev-agent-skills
- https://github.com/htdt/godogen
- https://github.com/aldegad/sprite-gen
- https://github.com/Coding-Solo/godot-mcp
- https://github.com/CoplayDev/unity-mcp
- https://github.com/Roblox/studio-rust-mcp-server

Read the relevant SKILL.md files. Produce a searchable inventory with skill, source, use in LAMA, prerequisites, example invocation, verification and adoption status. Use Game Studios for inherited design, UX, balance, profiling and QA. Use the game development router and matching Three.js skills for web graphics. Use Godogen for capture and asset workflows and sprite-gen for original effects. Use Godot MCP only with a Godot project, Unity MCP only with compatible Unity sources and Roblox Studio’s built-in MCP only for actual Roblox work. Avoid unrelated migrations or external services.

## 7. Execution discipline

Keep one short progress record with requirement, evidence, files, status and next action. Use PASS, FAIL, BLOCKED or NOT TESTED. Run targeted checks after each change and comprehensive regression at milestone boundaries. Do not repeat completed audits. Show the first visible localhost result immediately, then continue without waiting for routine approval. Close with exact URLs, controls, evidence, measured results, unresolved risks and a rollback path. Clearly distinguish code written from behavior observed.
