# Release process

## Overview

This plugin has two repositories:

- **Plugin repo** (this one) — TypeScript source, build, tests, settings UI.
- **Catalog repo** (`markdown-mason-scripts`) — curated `.cjs` scripts, versioned
  and reviewed independently.

A plugin release pins a specific catalog commit so users always get a reviewed,
immutable set of scripts. No moving branches, no background polling.

---

## Release order

1. **Publish the catalog first.** Merge reviewed script changes to the catalog
   repo and note the resulting commit SHA (40 hex chars).

2. **Pin that SHA in the plugin.** Update `src/scripts/catalog/pinnedRef.ts`:
   - Set `PINNED_REF` to the 40-char commit SHA from step 1.
   - Set `RAW_BASE` to the actual GitHub raw-content URL
     (`https://raw.githubusercontent.com/<owner>/markdown-mason-scripts`).

3. **Rebuild the catalog dist.** Run `npm run build:catalog` to regenerate
   `catalog/dist/` with the placeholder `ref` field. This is also the build
   step that emits the byte-exact `.cjs` files and their checksums into
   `catalog/dist/index.json`.

   > The `ref` field in `catalog/dist/index.json` stays at the all-zeros
   > placeholder during development. The real SHA lives in `pinnedRef.ts` and
   > is embedded in the plugin bundle at build time, not in the dist artifact.

4. **Build the plugin.** Run `npm run build`. This runs `tsc -noEmit` then
   esbuild in production mode:
   - `__MASON_DEV__` is set to `"false"` — esbuild eliminates the
     `DevDirAdapter` import and all `if (__MASON_DEV__)` branches (ADR-15).
   - The curated script bodies in `catalog/dist/*.cjs` are NOT compiled into
     `main.js`. They are distributed via the catalog and materialized into the
     vault at runtime. The old paste autodetect `parsers/detect.ts` was retired
     in T3.3 (ADR-16) and is not compiled into `main.js`.
   - The resulting `main.js` is minified with no inline sourcemaps.

5. **Run checks.** Confirm all of the following pass before tagging:
   ```
   npm run check:manifest
   npm run build
   npm test
   npm run lint
   ```

6. **Bump the version.** Update `manifest.json` and `versions.json`:
   - `manifest.json`: set `"version"` to the new semver string.
   - `versions.json`: add an entry mapping the new version to `minAppVersion`.

7. **Tag and create a GitHub release.**
   - Create a git tag matching `manifest.json` `"version"` (e.g. `0.2.0`).
   - Attach the three release assets:
     - `main.js`
     - `manifest.json`
     - `styles.css` (if present)
   - Per Obsidian community guidance, attach attestations / provenance records
     for the build artifacts so users and the review bot can verify the
     release was produced from the tagged source.

---

## How the pinned SHA is injected

`src/scripts/catalog/pinnedRef.ts` exports two constants:

```ts
export const RAW_BASE = "https://raw.githubusercontent.com/<owner>/markdown-mason-scripts";
export const PINNED_REF = "0000000000000000000000000000000000000000"; // placeholder
```

At release time, the release workflow writes the catalog repo's current
40-char `main` SHA into `PINNED_REF_DEFAULT` and semantic-release commits
`pinnedRef.ts` with the release. The pin is deliberately **not** passed via an
env var: Obsidian's build verification rebuilds `main.js` from the tagged
commit, and only a pin committed to source reproduces the released bytes. The SHA is compiled into the production
bundle as a string literal. The `requestUrlAdapter` constructs catalog fetch
URLs as `${RAW_BASE}/${PINNED_REF}/index.json` for the index and
`${RAW_BASE}/${PINNED_REF}/<entry.path>` for scripts (where `entry.path` is the
script filename, e.g. `perplexity-app.cjs`), pointing at immutable content
published to the vetted repo root, never a moving branch.

The `catalog/build-catalog.mjs` build script has a parallel constant
`PINNED_REF_PLACEHOLDER` that is written into `catalog/dist/index.json`'s
`ref` field during development builds. That field is informational only; the
authoritative SHA lives in `pinnedRef.ts`.

---

## Byte-exact checksum integrity

Every `.cjs` in `catalog/dist/` has a `sha256:<hex>` checksum recorded in
`catalog/dist/index.json`. The checksum is computed with Node's built-in
`crypto.createHash("sha256")` over the raw file bytes — no encoding step, no
newline normalization. The same algorithm is implemented in
`src/scripts/checksum.ts` (`sha256Bytes`).

At runtime, after the plugin fetches a `.cjs` via `requestUrl`, the
Materializer recomputes the checksum over the response bytes and compares it
to the catalog entry. A mismatch enters `Blocked(drift)` and the script is
not run. This guarantees byte-exact integrity: even a one-byte change in the
served file is caught.

---

## Rollback

Rollback is a new plugin release that pins an earlier catalog SHA. No database
migration is needed. Scripts already materialized on the user's device continue
to work until they enable an updated version; `data.json` is unaffected.

---

## Dev loop (local catalog override)

> Sample notes for the dev vault (`npm run vault:seed`) and a throw-away, isolated
> Obsidian on the current build (`npm run live:open`): see [Live testing](live-testing.md).

During development, `__MASON_DEV__` is set to `"true"` by the esbuild config, so
`buildCatalogSource()` uses `DevDirAdapter` (reads a local catalog directory)
instead of the network adapter. The dev catalog directory is the output of
`npm run build:catalog` — this repo's own `catalog/dist/` (contains `index.json`
+ the `.cjs` files). The override is **never** read from `data.json` or any
`ScriptRecord`.

The override path is resolved in this order (ADR-15), and either works:

1. **`MASON_DEV_DIR` env var** — absolute path to the catalog dir. Wins if set.
2. **`.mason-dev.json` config file** (recommended — see below) — a gitignored
   JSON file in the plugin dir, `{ "catalogDir": "/abs/path/to/catalog/dist" }`.

If neither is configured, the dev build throws on load and falls back to offline
stubs (with a console error naming both options).

### Recommended: the `.mason-dev.json` config file

Prefer the config file over the env var, **especially when Obsidian runs outside
the build environment** (e.g. you build in a container/devbox while Obsidian runs
on the host via a shared mount, or you launch Obsidian from Finder on macOS). The
plugin reads `process.env.MASON_DEV_DIR` *inside Obsidian's own process* — a value
exported in your build shell does **not** reach it, and on macOS a Finder-launched
app ignores shell env entirely. A file on the shared filesystem has no such
problem.

Create (gitignored, already in `.gitignore`):

```
<vault>/.obsidian/plugins/markdown-mason/.mason-dev.json
{ "catalogDir": "/absolute/path/to/this-repo/catalog/dist" }
```

The plugin resolves this path from `FileSystemAdapter.getBasePath()` + the
plugin's manifest dir at load time. After creating/changing it, reload the plugin
(Hot Reload picks up a rebuild, or toggle the plugin off/on) so `onload` re-reads
it.

### ⚠️ Gotchas (these will bite you)

- **Do NOT run `npm run build` (production) while dev-testing in a vault.** The
  prod build defines `__MASON_DEV__` as `"false"`, so esbuild dead-code-eliminates
  `DevDirAdapter` **and** the copy step overwrites your vault's `main.js` with a
  minified prod bundle that has no dev catalog path at all — curated scripts then
  show `Blocked(offline)`. While developing, run **only** the `npm run dev`
  watcher (it owns the vault copy); `npm test` / `npm run lint` are safe. A quick
  check: a **dev** vault build is unminified and contains `__MASON_DEV_DIR_ADAPTER__`;
  a prod build is minified and does not.
- **Never dynamically `import()` an esbuild *external*** (`obsidian`, `electron`,
  `@codemirror/*`, `@lezer/*`). esbuild leaves `await import("obsidian")` literal
  in the bundle and Obsidian's renderer throws `Failed to resolve module specifier
  'obsidian'` at runtime — which aborts plugin init. Use a **static** import
  (`import { FileSystemAdapter } from "obsidian"`, emitted as `require`). Guarded
  by `test/bundling/devAdapterDce.test.ts`, which asserts neither bundle contains
  a dynamic `import("obsidian")`.

### Production build is safe by construction

The production build (`npm run build`) defines `__MASON_DEV__` as `"false"`;
esbuild's dead-code elimination removes `DevDirAdapter` (and the config-file read)
entirely from `main.js`. The override cannot be activated in production — there is
no code path to reach it. Verified by `test/bundling/devAdapterDce.test.ts`, which
greps the production bundle for the `__MASON_DEV_DIR_ADAPTER__` marker that only
`devDirAdapter.ts` contains.

---

## Parked / future work

### Parked: user-configurable paste-order overlay (ADR-16)

ADR-16 defines paste-chain priority as a static constant per script
(app=300, web-download=200, web=100). A user-facing overlay to reorder or
disable individual scripts in the paste autodetect chain was considered and
parked.

**Context:** The data model (`ScriptRecord`) and the `buildPasteChain` function
both accept priority values, so the wiring already tolerates per-record
overrides. What is missing is the UI surface (a drag-to-reorder list in the
Commands or Scripts settings page) and the persistence layer (storing user
overrides in `data.json`).

**When to open:** after the Scripts/Commands settings UI (T4.2, T4.4) is
stable and the catalog has more than the initial three scripts, so the
ordering surface has enough scripts to be worth building.

See also: ADR-16 in `docs/XDD/specs/002-script-distribution-and-settings/solution.md`.
