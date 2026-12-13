# Game11 execution handoff

This is the minimal machine-readable operating contract for future agents.

1. Read `AGENTS.md`, then `PROJECT_ARCHITECTURE.md` and `TASK_TRACKER.md`.
2. Read `.agents/system/capabilities.json` and `.agents/system/features.json`.
3. Inspect the current source and `git` status where a nested checkout exists;
   this root is intentionally not a Git repository.
4. Make the smallest change that completes the requested feature. Preserve
   existing game boundaries, supplied assets, account/economy rules and release
   identities.
5. Run the relevant `npm` test/build command and a real browser or Android
   check when available. Record only observed results in `.agents/system/memory.jsonl`.
6. For an authorized release, use this order: tests, web/build assets, Android
   assemble, Cloudflare dry-run, R2 APK upload, main Worker deploy, then public
   version/asset/hash/range verification.

The manifests are intentionally small: they index verified entry points, not
claims about untested physical-device behavior or unavailable external services.
