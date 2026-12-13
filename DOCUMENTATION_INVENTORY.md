# Documentation inventory

Discovery date: 2026-11-10.

## Scope and completion status

A recursive workspace scan at the start of this audit found 1,249 Markdown
files. Of these, 31 were pre-existing maintained root project documents, two
were Cloudflare deployment documents, and 930 were under `reference/`; the
remainder were in dependency, generated output, nested-tool, or other folders.
This audit added `PROJECT_ARCHITECTURE.md` and `DOCUMENTATION_INVENTORY.md`,
bringing the maintained root-document count to 33 after the scan. The
pre-existing maintained project documents and selected relevant references
were reviewed. This pass did **not** fully read all 1,249 files, especially
third-party skill/reference manuals, generated output records, and
`node_modules` documentation. This inventory therefore does not claim
full-documentation-audit completion.

`Read status` distinguishes a direct content review from a filename-based
inventory. “Reviewed” means the document was inspected for its stated scope;
for long documents, current sections were also checked against source. It does
not mean every historical evidence artifact linked by that document was
replayed.

## Maintained project documents

| Exact path | Purpose and decisions/open work | Read status |
| --- | --- | --- |
| `ADMIN_GUIDE.md` | Admin operations, moderation, support, test lab and permissions; provider and physical-device limits remain explicit. | Reviewed |
| `AGENTS.md` | Persistent project rules, architecture boundaries, quality gates and release safety; parts predate current source facts. | Partial; version/dependency claims need reconciliation |
| `AMONG.md` | Among-style game rules, authority, payment boundary and test evidence. | Reviewed |
| `ANDROID_PACKAGING.md` | Android resource-cache/package policy and dated build evidence; historical release numbers are not current acceptance. | Reviewed |
| `ARCADE.md` | Arcade runtime, origin isolation, local server and release boundary; its game-count wording is older than the current catalog. | Reviewed |
| `ASSET_CATALOG.md` | Moroccan Rail Runner model, environment, train, effects and material locations; art review remains open. | Reviewed |
| `COMMUNITY_RELEASE.md` | Profiles, progression, chat privacy, wallet and provider limitations. | Reviewed |
| `COSMETICS.md` | Card/deck/carpet shop and renderer implementation; device performance remains unproven. | Reviewed |
| `DESIGN_ASSETS.md` | Generated/supplied art provenance and prompts; supplied-source licensing remains distinct from local presence. | Reviewed |
| `DEVELOPMENT_PLAN.md` | Runner milestones and acceptance gates; gateway and premium-art requirements remain open. | Reviewed |
| `DOCUMENTATION_INVENTORY.md` | This audit's documentation scope, coverage, and explicit unread backlog. | Created and reviewed |
| `GAMEPLAY_QUALITY.md` | Historical cross-game quality/testing record; does not establish current visual or device acceptance. | Reviewed |
| `IMPLEMENTATION_6_2.md` | Scoped implementation and release 6.2 evidence; historical deployment only. | Partial |
| `LOCAL_HOSTING.md` | Local/public tunnel setup and data safety. | Reviewed |
| `PERFORMANCE_REPORT.md` | Runner loading/frame evidence, staged preview and limitations; phone/GPU/long-session checks remain open. | Reviewed |
| `PROGRESS_LOG.md` | Dated runner changes through November 8, including local staged-load and supplied-model work. | Reviewed |
| `PROJECT_AUDIT.md` | Existing broad audit, quality checklist and later implementation addenda; current audit facts are appended in this change. | Partial; historical sections reconciled selectively |
| `PROJECT_ARCHITECTURE.md` | Source-verified runtime/data-flow map and distinct game boundaries. | Created and reviewed |
| `QUALITY_GATES.md` | Visual, gameplay, loading, performance and release acceptance evidence required. | Reviewed |
| `RAIL_RECOVERY_BASELINE.md` | November 7 source/public release comparison and Runner baseline; physical device and art gates remain open. | Reviewed |
| `README.md` | User-facing product, game, local run, Android, hosting and release overview; includes older historical wording. | Partial |
| `REVERSE_ENGINEERING.md` | Provenance, analysis tools and boundaries for recovered APK material. | Partial |
| `RUNNER_ARENA_6_1.md` | Runner/arena motion, assets, controls, testing and release history. | Partial |
| `RUNNER_CHASE.md` | Competitive modes, simulation rules and old release evidence. | Reviewed selectively |
| `RUNNER_PARITY_WORK.md` | Independent Runner reconstruction requirements, implemented scope and limits. | Reviewed selectively |
| `SKILLS_REGISTRY.md` | Local/reference skill provenance, compatibility and actual prior execution; Hyper3D status appended in this change. | Reviewed |
| `SOCIAL_AND_AUDIO.md` | Chat/audio features, retention, ICE/TURN requirements and verification. | Partial |
| `SUBWAY_ANIMATION_CONTACT_FIX.md` | Separate clone's recovered-animation and roof-contact corrections, evidence and limits. | Reviewed selectively |
| `SUBWAY_CLONE_WORK.md` | Separate local-only Subway-assets reconstruction and distribution-rights boundary. | Reviewed selectively |
| `SUBWAY_MEDINA.md` | Runner/clone city conversion and rendered/performance acceptance history; contains dated superseded sections. | Reviewed selectively |
| `TASK_TRACKER.md` | Runner task IDs, status definitions, evidence and outstanding acceptance. | Reviewed |
| `THIRD_PARTY.md` | Third-party code/art provenance and licensing constraints; extracted Subway assets are not cleared for distribution. | Partial |
| `UI_OVERHAUL.md` | Screen-by-screen UI ownership, QA history and provider/device limitations. | Partial |
| `cloudflare/README.md` | Worker runtime, local tests and historical deploy procedures. | Partial; date/version details are historical |
| `cloudflare/R2_RELEASES.md` | Download Worker/R2 architecture, release hashes and upload procedure; current status must be freshly verified before release. | Reviewed |

## Nested instructions and skill references inspected

- `reference/el4cteo-blender-skills/AGENTS.md`: skill repository rules; inspected.
- `reference/3d-web-game-dev-skills/AGENTS.md`: generalization/reuse rules;
  inspected.
- `rea/AGENTS.md`: reverse-engineering skills repository rules; inspected.
- `.agents/skills/blender-image-to-3d/SKILL.md`: project-local gated reference-to-
  asset workflow; inspected but not executed because this task did not request
  modeling or asset generation.
- `reference/blender-game-skills/skills/blender-image-to-3d/SKILL.md`: inspected
  for its workflow; its README and the rest of the 930-file reference tree were
  not fully reviewed in this pass.

## Unread/external documentation backlog

The 930 Markdown files under `reference/` were inventoried by recursive scan,
not individually read. Other third-party/dependency/output Markdown files were
also not comprehensively read. Before a task relies on a particular external
skill or repository, read its own instructions, license, relevant skill file,
dependencies and scripts, and verify compatibility. Do not copy external code
or distribute extracted assets based solely on a file's presence.

## Existing-document coverage

The repository already has maintained equivalents for architecture evidence
(`PROJECT_AUDIT.md`, `README.md`, and this
[`PROJECT_ARCHITECTURE.md`](./PROJECT_ARCHITECTURE.md)), assets
(`ASSET_CATALOG.md`), skills (`SKILLS_REGISTRY.md`), progress
(`PROGRESS_LOG.md`), work tracking (`TASK_TRACKER.md`), quality gates
(`QUALITY_GATES.md`), and provenance (`THIRD_PARTY.md`). No duplicate
`PROJECT_PROGRESS.md`, `KNOWN_ISSUES.md`, or `ASSET_INVENTORY.md` was created.

## Audit checkpoint

Fresh commands/results and the precise continuation list are recorded in the
2026-11-10 addendum in `PROJECT_AUDIT.md`. Full 1,249-file reading remains open;
do not mark it complete based on this summary.
