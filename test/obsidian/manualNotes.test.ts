import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MANUAL_VAULT_DIR, manualNoteFiles, writeBackManualNotes } from "./manualNotes";

let base: string;
let source: string;
let root: string;

beforeEach(() => {
	base = mkdtempSync(path.join(tmpdir(), "mason-manual-test-"));
	source = path.join(base, "manual");
	root = path.join(base, "root");
	mkdirSync(source);
	mkdirSync(root);
});

afterEach(() => rmSync(base, { recursive: true, force: true }));

function seedSession(files: Record<string, string>): void {
	for (const [rel, content] of Object.entries(files)) {
		const target = path.join(root, ...rel.split("/"));
		mkdirSync(path.dirname(target), { recursive: true });
		writeFileSync(target, content, "utf8");
	}
}

describe("manualNoteFiles", () => {
	it("maps every .md in the source folder into the vault's Manual tests folder", () => {
		writeFileSync(path.join(source, "Smoke test.md"), "- [ ] a\n");
		writeFileSync(path.join(source, "notes.txt"), "ignored");
		expect(manualNoteFiles(source)).toEqual({ [`${MANUAL_VAULT_DIR}/Smoke test.md`]: "- [ ] a\n" });
	});

	it("returns nothing when the source folder is missing", () => {
		expect(manualNoteFiles(path.join(base, "absent"))).toEqual({});
	});
});

describe("writeBackManualNotes", () => {
	it("copies a note changed in the vault back to the source and names it", () => {
		writeFileSync(path.join(source, "Smoke test.md"), "- [ ] a\n");
		const original = manualNoteFiles(source);
		seedSession(original);
		writeFileSync(path.join(root, MANUAL_VAULT_DIR, "Smoke test.md"), "- [x] a\n");

		expect(writeBackManualNotes(root, source, original)).toEqual(["Smoke test.md"]);
		expect(readFileSync(path.join(source, "Smoke test.md"), "utf8")).toBe("- [x] a\n");
	});

	it("leaves unchanged and deleted notes alone", () => {
		writeFileSync(path.join(source, "Same.md"), "same\n");
		writeFileSync(path.join(source, "Gone.md"), "gone\n");
		const original = manualNoteFiles(source);
		seedSession(original);
		rmSync(path.join(root, MANUAL_VAULT_DIR, "Gone.md"));

		expect(writeBackManualNotes(root, source, original)).toEqual([]);
		expect(readFileSync(path.join(source, "Gone.md"), "utf8")).toBe("gone\n");
	});

	it("never creates files for notes that were not seeded", () => {
		seedSession({ [`${MANUAL_VAULT_DIR}/New.md`]: "new\n" });
		expect(writeBackManualNotes(root, source, {})).toEqual([]);
		expect(existsSync(path.join(source, "New.md"))).toBe(false);
	});
});
