# Spec 010 smoke test (T4.4)

Start: `npm run live:open` in the repo, with the `npm run dev` watcher running (it builds `main.js` from the spec 010 code). This note is in the throw-away vault under `Manual tests/`. When you quit Obsidian, your ticks and notes are copied back to `test/manual/` in the repo.

Tick each row that passes. For a failure, write what you saw underneath it.

## 1. Every setting name is findable

Open Settings, type each name into the settings search, click the result and check it lands on the setting.

- [ ] Resources section heading
- [ ] Show update notes
- [ ] Numeric-only footnotes
- [ ] Fit paste to list context
- [ ] Which steps run
- [ ] Convert box-drawing table
- [ ] Reflow wrapped text
- [ ] Dewrap paragraphs
- [ ] Dehyphenate words
- [ ] Decompose ligatures and punctuation
- [ ] Tidy whitespace
- [ ] Normalize bullets
- [ ] Normalize ordered list
- [ ] Cascade headings
- [ ] Normalize headings
- [ ] Convert citations to footnotes
- [ ] Resolve footnote identity
- [ ] Move footnotes to resources
- [ ] Debug logging

## 2. Everyday search words reach their target, without unrelated hits

- [ ] OCR → Reflow wrapped text (Dehyphenate words also matches, which is expected)
- [ ] TextSniper → Reflow wrapped text
- [ ] paste → Which steps run, Fit paste to list context
- [ ] footnotes → Resolve footnote identity
- [ ] hotkey → Commands page, "Script commands" row
- [ ] command palette → Commands page, "Script commands" row
- [ ] catalog → Scripts page, Browse official
- [ ] official scripts → Scripts page, Browse official
- [ ] console → Debug logging
- [ ] debug → Debug logging

## 3. Script search

Install a script first: Scripts page → Browse official (it reads the repo's `catalog/dist`).

- [ ] Searching a script's name lands on its row on the Scripts page
- What happens when you click a result that lives on a sub-page (Scripts or Commands)? This answers the PRD's open question:
  -

## 4. Values persist and debug logging switches live

- [ ] Toggle Reflow wrapped text and Debug logging, then run "Reload app without saving" from the command palette: both values kept
- [ ] Debug logging on → `[MarkdownMason]` lines appear in the developer console (Cmd-Opt-I) right away; off → they stop

## 5. Upgrade from 0.9.4 settings

Needs a second session, started from the backup of your 0.9.4 settings (quit this one first so your ticks are saved):

`npm run live:open -- --data "/private/tmp/claude-501/-Volumes-Moon-Coding-obsidian-markdown-mason/5ba4f74f-9128-493f-8576-64e28aa3c6fe/scratchpad/vault-data.json.bak"`

- [ ] All values look the same as before (compare against the backup)
- [ ] After changing any setting, the scripts are still there (the vault's `.obsidian/plugins/markdown-mason/data.json` still has its `scripts` section; the vault path is printed at start)

## 6. Script lifecycle

- [ ] Enable a script: row updates
- [ ] Disable it: row updates
- [ ] Update a script (if one shows an update): row and the "N update(s) available" note on the Scripts entry update
- [ ] Remove a script: row disappears

## 7. Commands page

- [ ] Create a command for an enabled script: it shows in the command palette
- [ ] Rename it: the palette shows the new name
- [ ] Remove it: gone from the palette

## 8. Update splash link

- [ ] The splash's "Open scripts settings" button opens the Scripts page directly (not just the main settings page)

## 9. Keyboard

- [ ] Arrow keys move through the rows; Back returns focus to where you were

## 10. Screenshots

- [ ] Retake `assets/settings-scripts.png` (Scripts page)
- [ ] Retake `assets/settings-commands.png` (Commands page)
