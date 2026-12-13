# UAAEOS — Research and reusable capability registry

Version 0.1 · research date 2026-11-15 · Owner: researcher/capability owner. This records inspected candidates, selection rationale and limits. No repository was cloned, package installed or third-party service authenticated in Stage 2.

## Research method and evidence levels

Inspected local project records, installed skill instructions where relevant, CLI help and tool schemas; read official documentation and repository pages. GitHub repository metadata was also fetched read-only for license identifiers, archived flag and push date. A push date is freshness evidence, not proof of active support, compatibility or code quality. Upstream default branches are mutable: any later installation must pin and inspect an exact revision.

`listed` means catalog/tool metadata only; `inspected` means instructions/docs/source metadata reviewed; `compatible-probe` means only the named primitive was exercised; `operational` requires the actual intended workflow to pass a representative test. Do not promote the entire repository based on one primitive probe.

## Candidate evaluation

| Candidate / source | Purpose and license finding | Compatibility, dependencies and maintenance observation | Risks, installation/use decision and test state |
| --- | --- | --- | --- |
| [OpenAI Codex](https://github.com/openai/codex) | Existing host/CLI execution and configuration; Apache-2.0 | Local CLI 0.138.0 help runs on Windows; upstream not archived, pushed 2026-11-15 | Reuse current installation; no upgrade. Host-specific tools/permissions vary. Help tested, new invocation untested |
| Installed `openai-docs` skill; [official Codex docs](https://learn.chatgpt.com/docs/build-skills) | Discover host configuration and customization; do not assume a license for republishing local skill text | Node helper available; read SKILL.md and self-knowledge reference; fetched current manual using its helper | APPLIED to research only. Manual fetched to temporary cache; sections on configuration/subagents/memory read. No host setting changed |
| [Agent Skills specification](https://agentskills.io/specification); [repository](https://github.com/agentskills/agentskills) | Portable SKILL.md metadata/structure; repository Apache-2.0 metadata | Native `.agents/skills` and installed skills are present; repository not archived, pushed 2026-11-04 | Use format for future justified skills. `allowed-tools` metadata is not an authority grant. Specification inspected; no new skill created/tested |
| Installed `skill-installer`; [old OpenAI skills catalog](https://github.com/openai/skills) | Skill discovery/install workflow; no umbrella license assumed | SKILL.md read. Upstream README deprecates catalog in favor of plugins; repo not archived, pushed 2026-10-28 | Do not blindly follow its old curated URL. Resolve live source/license/version before any install. Inspected, not applied to installation |
| [OpenAI plugins](https://github.com/openai/plugins) | Replacement plugin catalog | Repo not archived, pushed 2026-11-14; API reported no repository-wide license | Candidate only; inspect per-package license, permissions, hooks and dependencies. No install or operational claim |
| [Python sqlite3](https://docs.python.org/3.13/library/sqlite3.html) / [SQLite](https://www.sqlite.org/whentouse.html) | Local structured persistence; Python PSF terms, SQLite public domain | Installed Python 3.13.1 / SQLite 3.45.3; no added dependency; version-specific docs inspected | SELECTED core. Temporary disk commit/reopen/rollback/backup probes passed. Full schema/crash/migration/security acceptance untested |
| [Python subprocess](https://docs.python.org/3.13/library/subprocess.html) / [license](https://docs.python.org/3/license.html) | Safe argv process execution, timeout and output handling; Python license terms | Installed stdlib; Windows direct-child timeout exercised | SELECTED for owned local jobs only. No shell interpolation. Process-tree cleanup requires separate adapter/tests; never infer it from TimeoutExpired |
| [Windows Job Objects](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects) | OS process grouping/lifecycle primitive; platform API, no code copied from examples | Available platform family; binding could use stdlib ctypes; actual containment compatibility untested | CONDITIONAL M4 adapter only if local descendants must be controlled. No third-party copied implementation. Fail closed when assignment/ownership is uncertain |
| [psutil](https://github.com/giampaolo/psutil) | Cross-platform process observations; BSD-3-Clause | Not installed; Windows support documented; not archived, pushed 2026-11-15 | Do not add initially. PID/create-time help does not guarantee atomic tree containment. Reconsider only if standard/host observations cannot satisfy a measured gap; no tests |
| [APScheduler](https://github.com/agronholm/apscheduler) | Scheduled jobs; MIT | Python library; version/dependency compatibility not exercised; not archived, pushed 2026-10-26 | NOT SELECTED: scheduling is not owned-process supervision; no recurring-service need. No install/tests |
| [Playwright](https://github.com/microsoft/playwright) | Browser runtime verification; Apache-2.0 | Existing project browser tooling/candidate skill; repo not archived, pushed 2026-11-14; browser binary/runtime not probed here | Optional web-project adapter only, not core dependency. Requires project-specific browser smoke test and scoped account data |
| Installed `skill-creator` | Future original skill authoring after a demonstrated gap | Listed local system skill; license file inspected only at header level, full workflow not applied | Re-read SKILL.md if selected for Stage 3; no original skill justified or authored in Stage 2 |
| Installed `test-playable-web-games`, `playwright`, Cloudflare skills | Existing Game11 task-specific QA/deployment workflows | Listed catalog resources, not used or fully audited in this stage | Preserve as project candidates. Do not load them for generic memory/storage work; publication authority is separate |
| Host thread/automation/MCP tools | Existing coordination and external capabilities | Exposed metadata only; auth/side effects not probed | Reuse only for matching user-authorized tasks. User-owned chats are not hidden agents; recurring automations are not single-job watchdogs |

License references: [SQLite](https://www.sqlite.org/copyright.html), [Python](https://docs.python.org/3/license.html). Repository license metadata is a screening result; inspect actual license and bundled subcomponents at pinned revision before copying or distributing code. Official documentation is used as guidance, not copied implementation.

## SkillRecord contract and lifecycle

Fields: stable ID, purpose, source/local path, version/commit/content hash, license/ref/review state, owner, installation scope, compatibility (OS/runtime/host/tools), dependencies, permissions/egress, security review, maintenance observation date, intended use, installation plan, representative tests/evidence, status, supersedes, rollback ref and refresh conditions.

Lifecycle: listed → inspected → approved-for-scoped-install → staged → tested → operational; failures become quarantined/degraded/obsolete. Advancement needs evidence; an installed folder alone proves only presence. A stale record triggers targeted inspection before reuse, not an automatic upgrade.

Discovery order: relevant local capability → official current docs → maintained candidate repositories/libraries → original skill only for a demonstrated gap. Compare at least the existing primitive and the proposed replacement. Keep searches task-specific; no indiscriminate repository cloning or loading every skill into context.

Installation plan: inspect instructions/scripts/manifest/license first; pin revision/hash; stage outside live skill paths; inspect hooks and network requests; test with disposable data under genuine host isolation; back up existing version; promote atomically with authority and compatibility evidence. A same-user temporary folder alone is not a sandbox for hostile code. If safe execution is unavailable, keep quarantined.

Original skills must use name/description metadata, precise trigger, inputs, outputs, constraints, steps, evidence and failure/cleanup contract, with referenced detail loaded on demand. No duplicative broad 'do everything' skill. Test one positive, one invalid-input and one unsafe-request case before operational label. Own original content's provenance must be explicit.

Maintenance is on use or requested review, not a new service: check changed hashes, failed tests, API incompatibility and deprecation. Test upgrades in staging, retain working version, promote only after comparative acceptance, and rehearse rollback (AC-E/AC-J). No catalog/source is trusted solely because it was useful in a prior session.

## Stage 3 project library

The original [resume skill](skills/uaaeos-resume/SKILL.md) fills the UAAEOS-specific gap of reconciling stored task and host job identities after a session interruption. It uses the Python CLI and carries no third-party scripts. Local discovery and a delegated realistic scenario checked the pinned version. The operating store records the version and lifecycle. See [test results](TEST_RESULTS.md) for the smoke test and the unavailable YAML validator.
