# test/ — Test Area Notes

## Live testing
- Details: `docs/live-testing.md`.
- Dev vault `test/mason/` is the user's hand-made vault (gitignored). `npm run vault:seed [-- --dry-run|--force]`
  only writes missing notes into `test/mason/Mason seed/`; never write anywhere else in it.
- `npm run live:open [-- --empty|--keep|--no-catalog|--data <file>]` opens a throw-away real Obsidian
  (macOS host only) on the repo-root `main.js`. Never launch it unannounced; it is the user's/orchestrator's call.
- Code: `test/obsidian/` (live:open) and `test/devvault/` (seed notes, single source in `devVaultFiles.ts`).
  Only the pure modules are unit-tested; `openSession.ts` stays thin and untested.
