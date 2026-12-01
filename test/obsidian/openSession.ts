// openSession.ts — `npm run live:open` (scripts/live-open.ts): a throw-away
// real Obsidian for inspecting the plugin by hand (docs/live-testing.md).
// The launch itself (isolated profile, CDP, plugin loaded) is launch.ts,
// shared with `npm run docs:screenshots`.
//
// Thin by design: the pure parts (args, config, file plan, profile,
// cleanup) live in their own unit-tested modules.
// Ported via Hakobi from obsidian-manabi's test/live/{openSession,harness}.ts.

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launchObsidian } from "./launch";
import { manualNoteFiles, writeBackManualNotes } from "./manualNotes";
import { OPEN_USAGE, parseOpenArgs } from "./openArgs";
import { catalogDirFor, checkDataFile, DEV_CONFIG } from "./session";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const say = (line: string): void => console.log(`[live:open] ${line}`);

export async function openForInspection(argv: readonly string[]): Promise<void> {
	const options = parseOpenArgs(argv);
	if (options.help) {
		console.log(OPEN_USAGE);
		return;
	}
	// npm run sets the cwd to the repo; INIT_CWD is where the user typed the command.
	const dataFile = options.data === null ? null : await checkDataFile(options.data, process.env["INIT_CWD"] ?? process.cwd());
	const catalogDir = catalogDirFor(REPO_ROOT, options, existsSync);

	const manualDir = path.join(REPO_ROOT, "test", "manual");
	const manual = manualNoteFiles(manualDir);
	let root: string | null = null;
	const obsidian = await launchObsidian({
		repoRoot: REPO_ROOT,
		empty: options.empty,
		catalogDir,
		dataFile,
		manual,
		keep: options.keep,
		logPrefix: "mason-live-open",
		// After Obsidian stopped and before the temp dirs go: ticks survive.
		onStopped: () => {
			if (root === null) return;
			for (const name of writeBackManualNotes(root, manualDir, manual)) say(`saved your changes to test/manual/${name}`);
		},
	});
	root = obsidian.session.root;
	try {
		obsidian.cdp.close();
		say(`Obsidian ${obsidian.appVersion} with ${options.empty ? "an empty vault" : "the vault:seed notes"}; ${obsidian.build} build from ${obsidian.pluginDir}`);
		say(`vault: ${obsidian.session.vault}${options.keep ? " (kept afterwards)" : " (removed afterwards)"}`);
		say(`settings: ${dataFile === null ? "Mason's defaults (no data.json)" : `copy of ${dataFile}`}`);
		say(`catalog: ${catalogNote(catalogDir, obsidian.build)}`);
		say(`Obsidian log: ${obsidian.logFile}`);
		say("Ctrl-C to quit and clean up (or quit Obsidian).");
		await obsidian.exited;
		say("Obsidian quit; cleaning up.");
		await obsidian.close();
		if (options.keep) say(`vault kept: ${obsidian.session.vault}`);
	} catch (error) {
		await obsidian.close().catch((cleanupError: unknown) => console.warn("[live:open] cleanup failed:", cleanupError));
		throw error;
	}
}

/** What "Browse official" will read in this session. */
function catalogNote(catalogDir: string | null, build: "dev" | "production"): string {
	if (build === "production") return `production build: the pinned online catalog${catalogDir === null ? "" : ` (${DEV_CONFIG} is ignored)`}`;
	if (catalogDir === null) return `no ${DEV_CONFIG}: without MASON_DEV_DIR this dev build falls back to offline stubs`;
	return `${DEV_CONFIG} -> ${catalogDir}`;
}
