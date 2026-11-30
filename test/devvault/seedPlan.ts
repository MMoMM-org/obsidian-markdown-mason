// seedPlan.ts — pure planning for `npm run vault:seed`: decides, per seed
// file, whether to write, overwrite or keep it. No fs access, so it is unit
// testable without a vault. Ported via Hakobi from obsidian-manabi's
// test/live/seedPlan.ts (Mason seeds no data.json, so no data.json guard).

export type SeedAction = "write" | "overwrite" | "keep";

export interface SeedStep {
	/** Relative to the repo's `test/` directory, with `/` separators. */
	path: string;
	action: SeedAction;
	reason?: string;
}

export interface SeedOptions {
	force: boolean;
	dryRun: boolean;
	help: boolean;
}

export const SEED_USAGE = `Usage: npm run vault:seed -- [--force] [--dry-run]
  Seeds the dev vault test/mason with sample notes (test/mason/Mason seed/):
  Perplexity paste sources, a heading/footnote paste target, a list, a
  box-drawing table and OCR text. Only missing files are written
  ("kept: <path>" otherwise); nothing outside "Mason seed/" is touched.
  --force    overwrite existing seed notes
  --dry-run  list what would happen, write nothing`;

/** What to do with each of `files` given the paths that already `existing`. */
export function planSeed(
	files: Readonly<Record<string, string>>,
	existing: ReadonlySet<string>,
	{ force }: { force: boolean },
): SeedStep[] {
	return Object.keys(files).map((path): SeedStep => {
		if (!existing.has(path)) return { path, action: "write" };
		return force ? { path, action: "overwrite" } : { path, action: "keep", reason: "exists" };
	});
}

export function seedSummary(plan: readonly SeedStep[], dryRun: boolean): string {
	const count = (a: SeedAction): number => plan.filter((p) => p.action === a).length;
	const counts = `${count("write")} ${dryRun ? "to write" : "written"}, ${count("overwrite")} ${dryRun ? "to overwrite" : "overwritten"}, ${count("keep")} kept`;
	return dryRun ? `dry run: ${counts}` : counts;
}

export function parseSeedArgs(argv: readonly string[]): SeedOptions {
	const options: SeedOptions = { force: false, dryRun: false, help: false };
	for (const arg of argv) {
		if (arg === "--") continue;
		else if (arg === "--force") options.force = true;
		else if (arg === "--dry-run") options.dryRun = true;
		else if (arg === "--help" || arg === "-h") options.help = true;
		else throw new Error(`Unknown option ${arg}\n${SEED_USAGE}`);
	}
	return options;
}
