# Live testing

Two ways to see Markdown Mason in a real Obsidian, outside `npm test`:

| What | Where | Profile |
|------|-------|---------|
| `npm run dev` + the dev vault `test/mason/` | your own Obsidian, Hot Reload ([Dev loop](RELEASE.md#dev-loop-local-catalog-override)) | yours |
| `npm run live:open` | a throw-away Obsidian with a temp profile and a temp vault (this page) | isolated |

`npm run vault:seed` fills the dev vault with sample notes; `live:open` puts the same notes into its temp vault.

## `npm run vault:seed`

Writes sample notes into `test/mason/Mason seed/`:

| Note | Exercises |
|------|-----------|
| `Paste sources/Perplexity app.md`, `… web.md`, `… web download.md` | the three Perplexity copy surfaces (byte copies of `assets/sakura-in-tokyo-*.md`) |
| `Paste target - headings and footnotes.md` | heading cascade under an H3, footnotes numbered after an existing `[^1]` and filed under `## Resources` |
| `Paste into a list.md` | pasting paragraphs into an open list item |
| `Box table.md` | the box-drawing table conversion of **Format selection** |
| `OCR slide text.md` | **Reflow wrapped text** (off by default; turn it on under **Settings → Format selection**) |
| `README.md` | what to do with each note |

```bash
npm run vault:seed -- --dry-run   # list what would be written
npm run vault:seed                # write the missing notes
npm run vault:seed -- --force     # also overwrite seed notes you edited
```

- `test/mason/` is your hand-made, gitignored dev vault. The seed only writes files that are missing, and only inside `Mason seed/`; your own notes, `.obsidian/` and the plugin's `data.json` are never touched. `--force` overwrites existing seed notes only.
- It needs the vault to exist: without `test/mason/.obsidian/` it stops with `No dev vault at …`. Open the folder as a vault in Obsidian once.
- No `data.json` is written; Mason's defaults apply when it is missing.
- The notes are defined once in `test/devvault/devVaultFiles.ts`. The Perplexity notes are read from `assets/` at run time; the box table and the OCR capture are the real captures from the transform tests.

## `npm run live:open`

Opens a real Obsidian for inspecting the plugin by hand, on a vault that exists only for this session. Ported from Hakobi, which ported it from obsidian-manabi.

What it does:

1. Creates a temp folder (`$TMPDIR/mason-live-*`) with:
   - `mason/`: the vault. `.obsidian/community-plugins.json` enables only `markdown-mason` (no Hot Reload), `app.json` is empty, and `main.js`, `manifest.json` and `styles.css` from the repo root are copied into `.obsidian/plugins/markdown-mason/`. Unless `--empty`, it also gets the `vault:seed` notes. Always (even with `--empty`) it gets every `.md` from `test/manual/` in a `Manual tests/` folder: the manual test checklists.
   - `.obsidian/plugins/markdown-mason/.mason-dev.json` with `{ "catalogDir": "<repo>/catalog/dist" }` when `catalog/dist/index.json` exists (`npm run build:catalog`), so **Browse official** reads the repo's catalog offline. `--no-catalog` skips it.
   - `.obsidian/plugins/markdown-mason/data.json` only with `--data <file>`.
   - `profile/`: an Electron profile whose `obsidian.json` lists only the temp vault, with app updates off.
2. Starts the Obsidian binary directly with `--user-data-dir=<profile>` and `--remote-debugging-port`. It never uses `open -a` or `obsidian://` URLs, which would reach your own Obsidian.
3. Connects over the Chrome DevTools Protocol (Node's built-in `WebSocket`), waits for the workspace, checks that the temp vault opened and that the version is at least the plugin's `minAppVersion` from `manifest.json` (and equals `OBSIDIAN_EXPECT_VERSION` when set), turns community plugins on (the per-vault trust flag plus a reload, like a trusted vault) and waits until Mason is loaded.
4. Prints the vault path, whether `main.js` is a dev or a production build, where settings and the catalog come from, and the Obsidian log path. Then it waits until you quit Obsidian or press Ctrl-C.
5. On exit, Ctrl-C or SIGTERM it stops Obsidian, copies every `Manual tests/` note you changed back to `test/manual/` (so your ticks and notes are kept; it prints which), and removes the temp folder. With `--keep`, only the profile is removed and the vault path is printed.

### Manual test checklists

Put a checklist for a manual test (for example a spec's smoke test) into `test/manual/` as a Markdown note. Tick it off inside the `live:open` vault; your changes land in `test/manual/` when you quit, ready to review and commit. Notes you delete or add in the vault are not copied back. Don't edit the same file in `test/manual/` while a session runs: the quit overwrites it with the vault copy.

Your real Obsidian profile, vault list and vaults are never read or written. A running Obsidian keeps running: the single-instance lock is per profile.

### Options

| Option | Effect |
|--------|--------|
| `--empty` | an empty vault: no seed notes |
| `--keep` | keep the temp vault afterwards and print its path (the profile is always removed) |
| `--no-catalog` | write no `.mason-dev.json` |
| `--data <file>` | copy `<file>` into the plugin folder as `data.json` instead of starting with Mason's defaults. A relative path is resolved against the directory you ran `npm` from. The file must exist and hold a JSON object; it is copied, never moved or modified. |
| `--help` | print the usage |

`--data` is for testing an upgrade: copy a user's `data.json` from an older release (for example `<vault>/.obsidian/plugins/markdown-mason/data.json` of 0.9.4) and open the current build on it.

### Dev or production build

`live:open` does not build. It installs whatever `main.js` is in the repo root:

- `npm run dev` writes a **dev** build. It reads `.mason-dev.json`, so **Browse official** shows the repo's `catalog/dist`. With `--no-catalog` and no `MASON_DEV_DIR` in the environment, it falls back to offline stubs ([Dev loop](RELEASE.md#dev-loop-local-catalog-override)).
- `npm run build` writes a **production** build. It ignores `.mason-dev.json` and uses the pinned online catalog. Do not run it while dev-testing in `test/mason/`: it overwrites the vault's dev build too.

Without `main.js` it stops and says to run `npm run dev` (or `npm run build` outside dev-testing).

### Prerequisites

- **macOS host.** It does not run in the Docker container, on Linux or in CI: there it stops with `Obsidian not found at <bin>; run on the macOS host or set OBSIDIAN_BIN.`
- Obsidian installed (default `/Applications/Obsidian.app/Contents/MacOS/Obsidian`).
- Node 22 or newer.
- A host `npm install` once: a `node_modules/` installed in the container only has the `@esbuild/linux-*` binary.

### Run it

```bash
npm run dev                                   # in another terminal; writes main.js
npm run live:open                             # seed notes, repo catalog
npm run live:open -- --empty                  # an empty vault
npm run live:open -- --keep                   # keep the temp vault afterwards
npm run live:open -- --data ~/old/data.json   # start from saved settings
npm run live:open -- --help
```

### Environment

| Variable | Default | Meaning |
|----------|---------|---------|
| `OBSIDIAN_BIN` | `/Applications/Obsidian.app/Contents/MacOS/Obsidian` | The Obsidian executable |
| `OBSIDIAN_EXPECT_VERSION` | unset | Fail when Obsidian reports another version |
| `MASON_PLUGIN_DIR` | the repo root | Folder with `main.js`, `manifest.json`, `styles.css` to install (relative to the repo root) |
| `MASON_LIVE` | unset | `0` disables `live:open` |
| `MASON_DEV_DIR` | unset | Read by a dev build inside Obsidian; wins over `.mason-dev.json` ([Dev loop](RELEASE.md#dev-loop-local-catalog-override)) |

### Code

`scripts/live-open.ts` → `test/obsidian/openSession.ts` → `test/obsidian/launch.ts` (the launch, shared with `docs:screenshots`; both kept thin and untested). Arguments, config, the temp-folder plan, the profile registry, the CDP client, the version check and cleanup are separate modules in `test/obsidian/`, unit-tested in `npm test`. `scripts/seed-test-vault.ts` → `test/devvault/` (plan, fs layer and the seed notes), also unit-tested. Both scripts run through `vite-node`.

## `npm run docs:screenshots`

Retakes the settings screenshots of the user docs in a throw-away Obsidian, with the same isolated launch as `live:open` (temp profile, temp vault, your Obsidian untouched).

| Shot | File | Shows | Used in |
|------|------|-------|---------|
| `scripts` | `assets/settings-scripts.png` | **Settings → Markdown Mason → Scripts**: the four official scripts, three active, one disabled | `docs/usage.md` |
| `commands` | `assets/settings-commands.png` | **Settings → Markdown Mason → Commands**: the enabled scripts, `perplexity-app` with a command name and its toggle on | `docs/commands-reference.md` |

What it does:

1. Launches Obsidian on an empty temp vault with `.mason-dev.json` pointing at the repo's `catalog/dist` (it stops when `catalog/dist/index.json` is missing, and when `main.js` is a production build, which would read the online catalog).
2. Installs the scripts through the plugin's own code, the path **Browse official** takes: `lifecycleController.enableOfficial(id)` for each official script (record, disclosure, materialize). The disclosure is answered "enable" for the run only. Then one script is disabled again and one command record gets a name and `command: true`. The list is `SCRIPT_SETUP` in `test/obsidian/docShots.ts`.
3. Switches to the light theme (Obsidian's default, Moonstone).
4. Per shot: opens the sub-page with `app.setting.openPagePath("markdown-mason", [page])`, waits until the page's rows are rendered (no fixed sleep), hides the caret and tooltips, and captures the settings window over CDP. Obsidian 1.15 opens the settings in a window of their own; it is found among the CDP targets by a mark on its `<html>`.
5. The viewport is fixed at 1060 × 720 CSS px with device scale factor 1, so the images are the same size on every Mac. The picture is the settings content pane, cut 24 px below the last row: about 810 px wide. Each file is written to a temp name and renamed, so a failed shot never leaves a broken image.
6. Stops Obsidian and removes the temp folder, also on Ctrl-C or a failure.

It exits with code 1 when a shot fails; the other shots are still taken.

```bash
npm run dev                                                 # in another terminal; a dev build
npm run docs:screenshots                                    # both shots into assets/
npm run docs:screenshots -- --only scripts                  # one shot (comma list for several)
npm run docs:screenshots -- --out "$TMPDIR/mason-shots"     # somewhere else, to compare first
MASON_PLUGIN_DIR=../other-checkout npm run docs:screenshots # another build
```

`--out` is resolved against the directory you ran `npm` from. Prerequisites and environment variables are those of `live:open`. Look at the images before you commit them.

Code: `scripts/docs-screenshots.ts` → `test/obsidian/docScreenshots.ts` (thin, untested). The shot list, the script setup, the arguments, the clip math and the PNG size check are in `test/obsidian/docShots.ts`, unit-tested in `npm test`. Ported in a cut-down form from obsidian-manabi's `docs:screenshots`.
