// seedVault.test.ts — fs behaviour of `npm run vault:seed` against a temp dir.
import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it, expect } from "vitest";
import { devVaultFiles, SEED_DIR, VAULT } from "./devVaultFiles";
import { seedDevVault } from "./seedVault";

let root: string;
const lines: string[] = [];
const log = (l: string): void => void lines.push(l);
const at = (rel: string): string => path.join(root, ...rel.split("/"));
const someNote = `${SEED_DIR}/Box table.md`;

beforeEach(() => {
	root = mkdtempSync(path.join(tmpdir(), "mason-seed-"));
	mkdirSync(at(`${VAULT}/.obsidian`), { recursive: true });
	lines.length = 0;
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("seedDevVault", () => {
	it("writes every seed note and no plugin data", async () => {
		await seedDevVault([], root, log);
		for (const [rel, content] of Object.entries(devVaultFiles())) expect(readFileSync(at(rel), "utf8"), rel).toBe(content);
		expect(readdirSync(at(`${VAULT}/.obsidian`))).toEqual([]);
	});

	it("never touches the user's own notes", async () => {
		writeFileSync(at(`${VAULT}/My note.md`), "mine");
		await seedDevVault(["--force"], root, log);
		expect(readFileSync(at(`${VAULT}/My note.md`), "utf8")).toBe("mine");
	});

	it("keeps existing seed files, overwrites them with --force", async () => {
		await seedDevVault([], root, log);
		writeFileSync(at(someNote), "edited");
		await seedDevVault([], root, log);
		expect(readFileSync(at(someNote), "utf8")).toBe("edited");
		expect(lines).toContain(`kept: ${someNote} (exists)`);
		await seedDevVault(["--force"], root, log);
		expect(readFileSync(at(someNote), "utf8")).toBe(devVaultFiles()[someNote]);
	});

	it("writes nothing on --dry-run", async () => {
		await seedDevVault(["--dry-run"], root, log);
		expect(existsSync(at(SEED_DIR))).toBe(false);
		expect(lines.some((l) => l.startsWith("would write:"))).toBe(true);
		expect(lines.at(-1)).toMatch(/dry run: \d+ to write, 0 to overwrite, 0 kept/);
	});

	it("errors clearly when the vault has no .obsidian folder", async () => {
		rmSync(at(`${VAULT}/.obsidian`), { recursive: true });
		await expect(seedDevVault([], root, log)).rejects.toThrow(/No dev vault at .*missing \.obsidian/);
		expect(existsSync(at(SEED_DIR))).toBe(false);
	});

	it("rejects unknown options before touching disk", async () => {
		await expect(seedDevVault(["--bogus"], root, log)).rejects.toThrow(/Unknown option/);
	});
});
