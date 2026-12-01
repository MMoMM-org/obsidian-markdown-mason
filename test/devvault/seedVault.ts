// seedVault.ts — thin fs layer of `npm run vault:seed`: writes the plan from
// seedPlan.ts / devVaultFiles.ts into the dev vault test/mason.

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { devVaultFiles, VAULT } from "./devVaultFiles";
import { SEED_USAGE, parseSeedArgs, planSeed, seedSummary } from "./seedPlan";

export const TEST_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function seedDevVault(
	argv: readonly string[],
	testRoot = TEST_ROOT,
	log: (line: string) => void = console.log,
): Promise<void> {
	const options = parseSeedArgs(argv);
	if (options.help) {
		log(SEED_USAGE);
		return;
	}
	const vault = path.join(testRoot, VAULT);
	if (!existsSync(path.join(vault, ".obsidian"))) {
		throw new Error(`No dev vault at ${vault} (missing .obsidian/). Open that folder as a vault in Obsidian once, then rerun.`);
	}
	const files = devVaultFiles();
	const toDisk = (rel: string): string => path.join(testRoot, ...rel.split("/"));
	const existing = new Set(Object.keys(files).filter((rel) => existsSync(toDisk(rel))));
	const plan = planSeed(files, existing, { force: options.force });
	for (const step of plan) {
		const verb = step.action === "keep" ? "kept" : options.dryRun ? `would ${step.action}` : step.action;
		log(`${verb}: ${step.path}${step.reason ? ` (${step.reason})` : ""}`);
		if (options.dryRun || step.action === "keep") continue;
		const target = toDisk(step.path);
		await mkdir(path.dirname(target), { recursive: true });
		await writeFile(target, files[step.path] ?? "", "utf8");
	}
	log(`[vault:seed] ${vault}: ${seedSummary(plan, options.dryRun)}`);
}
