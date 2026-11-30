// devVaultFiles.ts — single source of truth for the notes `npm run vault:seed`
// puts into the dev vault test/mason, and `npm run live:open` into its temp
// vault: one note per formatter feature, all inside SEED_DIR so the user's own
// notes in test/mason are never touched. Keys are paths relative to the repo's
// `test/` directory. No data.json: Mason's defaults apply when it is missing.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const VAULT = "mason";
export const SEED_DIR = `${VAULT}/Mason seed`;

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** A real Claude Code table copied from WezTerm (as in test/core/boxTable.test.ts). */
export const BOX_TABLE_CAPTURE =
	"┌───────────┬──────────────────────────────┬──────────────────────┐\n" +
	"│ Artefakt  │ Form                         │ Wer liest sie        │\n" +
	"├───────────┼──────────────────────────────┼──────────────────────┤\n" +
	"│ Report    │ Prosa-Satz, gerendert in     │ Nur du (Human        │\n" +
	"│ (.md)     │ render.py:102-110            │ Channel)             │\n" +
	"├───────────┼──────────────────────────────┼──────────────────────┤\n" +
	"│ Wire      │ detail.candidate_mocs: []    │ Pass-2-Parser und    │\n" +
	"│ (.json)   │ roh                          │ Hashi/Tomo-Editor    │\n" +
	"└───────────┴──────────────────────────────┴──────────────────────┘\n";

/** A real TextSniper slide capture (capture 2 in test/core/reflow.test.ts). */
export const OCR_CAPTURE = [
	"What is Azure Data Factory?",
	"• In the world of big data, raw, unorganized data is often stored in relational,",
	"non-relational, and other storage systems.",
	"• However, on its own, raw data doesn't have the proper context or meaning to",
	"provide meaningful insights to analysts, data scientists, or business decision",
	"makers.",
	"• Big data requires a service that can orchestrate and operationalize processes to",
	"refine these enormous stores of raw data into actionable business insights.",
	"• Azure Data Factory is a managed cloud service that's built for these complex",
	"hybrid extract-transform-load (ETL), extract-load-transform (ELT), and data",
	"integration projects.",
	"",
].join("\n");

const README = `# Mason seed notes

Written by \`npm run vault:seed\` (dev vault) and \`npm run live:open\` (temp vault).
Edit freely: \`vault:seed\` never overwrites an existing note unless you pass \`--force\`.

| Note | Try |
|------|-----|
| [[Paste target - headings and footnotes]] | Copy one of the *Paste sources*, put the cursor on the marked line and run **Paste and run scripts** (enable the matching Perplexity script under **Settings → Scripts → Browse official** first). Headings cascade under the H3, citations become footnotes numbered after the existing \`[^1]\`. |
| [[Paste into a list]] | Copy a few paragraphs, put the cursor on the open \`- \` item and paste. |
| [[Box table]] | Select the table and run **Format selection** (box-drawing conversion is on by default). |
| [[OCR slide text]] | Turn on **Settings → Format selection → Reflow wrapped text**, select the capture and run **Format selection**. |
| Paste sources/ | The Perplexity fixtures from \`assets/\` (app, web, web download copy surfaces). |
`;

const PASTE_TARGET = `# Trip planning

Notes for a spring trip to Japan, collected from several answers.[^1]

## Tokyo

### Sakura

Paste a Perplexity answer on the next line:


## Kyoto

Still to research.

## Resources

[^1]: Japan travel overview
[Japan Guide](https://www.japan-guide.com/)
`;

const LIST_TARGET = `# Packing list

Put the cursor after the last \`- \` and paste a few paragraphs: each becomes its own item.

- Passport
- Rail pass
-
`;

const BOX_TABLE = `# Box table

Copied from a terminal. Select it and run **Format selection**.

${BOX_TABLE_CAPTURE}`;

const OCR = `# OCR slide text

A hard-wrapped TextSniper capture. Enable **Reflow wrapped text**, select it and run **Format selection**.

${OCR_CAPTURE}`;

const fixture = (name: string): string => readFileSync(path.join(REPO_ROOT, "assets", name), "utf8");

/** Every file to seed, keyed by path relative to the repo's test/ dir. */
export function devVaultFiles(): Record<string, string> {
	return {
		[`${SEED_DIR}/README.md`]: README,
		[`${SEED_DIR}/Paste target - headings and footnotes.md`]: PASTE_TARGET,
		[`${SEED_DIR}/Paste into a list.md`]: LIST_TARGET,
		[`${SEED_DIR}/Box table.md`]: BOX_TABLE,
		[`${SEED_DIR}/OCR slide text.md`]: OCR,
		[`${SEED_DIR}/Paste sources/Perplexity app.md`]: fixture("sakura-in-tokyo-app.md"),
		[`${SEED_DIR}/Paste sources/Perplexity web.md`]: fixture("sakura-in-tokyo-web.md"),
		[`${SEED_DIR}/Paste sources/Perplexity web download.md`]: fixture("sakura-in-tokyo-web-download.md"),
	};
}
