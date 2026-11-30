// manualNotes.ts — manual test checklists for live:open. Every `.md` in the
// repo's test/manual/ is copied into the temp vault's "Manual tests" folder;
// on quit (or Ctrl-C) the notes changed in Obsidian are copied back, so ticks
// and notes survive the throw-away vault. Synchronous so the emergency
// cleanup can call it before the temp dirs are removed.

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { VAULT } from "../devvault/devVaultFiles";

export const MANUAL_VAULT_DIR = `${VAULT}/Manual tests`;

/** Temp-root-relative path → content for every `.md` directly in `sourceDir`. */
export function manualNoteFiles(sourceDir: string): Record<string, string> {
	if (!existsSync(sourceDir)) return {};
	const files: Record<string, string> = {};
	for (const name of readdirSync(sourceDir).filter((n) => n.endsWith(".md")).sort()) {
		files[`${MANUAL_VAULT_DIR}/${name}`] = readFileSync(path.join(sourceDir, name), "utf8");
	}
	return files;
}

/**
 * Copies each seeded note whose vault copy differs from `original` back into
 * `sourceDir`; returns the written file names. Deleted notes and notes the
 * session added are ignored.
 */
export function writeBackManualNotes(root: string, sourceDir: string, original: Record<string, string>): string[] {
	const written: string[] = [];
	for (const [rel, content] of Object.entries(original)) {
		const inVault = path.join(root, ...rel.split("/"));
		if (!existsSync(inVault)) continue;
		const current = readFileSync(inVault, "utf8");
		if (current === content) continue;
		const name = path.basename(rel);
		writeFileSync(path.join(sourceDir, name), current, "utf8");
		written.push(name);
	}
	return written;
}
