// devVaultFiles.test.ts — the seed notes of vault:seed / live:open: taken from
// the tracked fixtures, and each sample really exercises its formatter step.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyToString } from "../../src/core/applyToString";
import { boxTable } from "../../src/core/boxTable";
import { reflow } from "../../src/core/reflow";
import type { OperationContext } from "../../src/core/types";
import { BOX_TABLE_CAPTURE, devVaultFiles, OCR_CAPTURE, SEED_DIR } from "./devVaultFiles";

const REPO_ROOT = path.resolve(__dirname, "../..");
const ctx = (doc: string): OperationContext => ({ doc, cursor: 0, settings: { debugLogging: false, resourcesName: "Resources" } });

describe("devVaultFiles", () => {
	const files = devVaultFiles();

	it("keeps every note inside the seed folder", () => {
		for (const rel of Object.keys(files)) expect(rel.startsWith(`${SEED_DIR}/`), rel).toBe(true);
	});

	it("copies the Perplexity fixtures byte for byte from assets/", () => {
		for (const name of ["sakura-in-tokyo-app.md", "sakura-in-tokyo-web.md", "sakura-in-tokyo-web-download.md"]) {
			const fixture = readFileSync(path.join(REPO_ROOT, "assets", name), "utf8");
			expect(Object.values(files), name).toContain(fixture);
		}
	});

	it("ships a box-drawing table that boxTable converts", () => {
		expect(files[`${SEED_DIR}/Box table.md`]).toContain(BOX_TABLE_CAPTURE);
		expect(applyToString(BOX_TABLE_CAPTURE, boxTable(ctx(BOX_TABLE_CAPTURE)))).toMatch(/^\| Artefakt \| Form \| Wer liest sie \|\n\| --- /);
	});

	it("ships hard-wrapped OCR text that reflow rebuilds into a list", () => {
		expect(files[`${SEED_DIR}/OCR slide text.md`]).toContain(OCR_CAPTURE);
		const out = applyToString(OCR_CAPTURE, reflow(ctx(OCR_CAPTURE)));
		expect(out).not.toBe(OCR_CAPTURE);
		expect(out).toMatch(/\n- In the world of big data/);
	});

	it("ships notes for heading cascade, footnotes and pasting into a list", () => {
		const target = files[`${SEED_DIR}/Paste target - headings and footnotes.md`] ?? "";
		expect(target).toMatch(/^### /m);
		expect(target).toMatch(/\[\^1\][\s\S]*^## Resources\n[\s\S]*^\[\^1\]: /m);
		expect(files[`${SEED_DIR}/Paste into a list.md`]).toMatch(/^- /m);
		expect(files[`${SEED_DIR}/README.md`]).toBeDefined();
	});
});
