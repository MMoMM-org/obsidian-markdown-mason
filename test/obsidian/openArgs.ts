// openArgs.ts — options of `npm run live:open` (docs/live-testing.md).
// Ported via Hakobi from obsidian-manabi's test/live/openArgs.ts (no --demo;
// --no-catalog and --data are Mason's).

export interface OpenOptions {
	/** `--empty`: an empty vault, no seed notes. */
	empty: boolean;
	/** `--keep`: leave the temp vault on disk afterwards (the profile is always removed). */
	keep: boolean;
	/** False with `--no-catalog`: no `.mason-dev.json` pointing at the repo's catalog/dist. */
	catalog: boolean;
	/** `--data <file>`: copied into the plugin folder as data.json instead of the defaults. */
	data: string | null;
	help: boolean;
}

export const OPEN_USAGE = `Usage: npm run live:open -- [--empty] [--keep] [--no-catalog] [--data <file>]
  Opens a throw-away Obsidian (temp profile) with the plugin from the repo root
  (main.js, manifest.json, styles.css; MASON_PLUGIN_DIR overrides) on a temp
  vault with the vault:seed notes.
  --empty         an empty vault instead (no seed notes)
  --keep          keep the temp vault afterwards and print its path
  --no-catalog    do not point "Browse official" at the repo's catalog/dist
                  (.mason-dev.json; only a dev build reads it)
  --data <file>   copy <file> into the plugin folder as data.json (e.g. a user's
                  saved settings, to test an upgrade); the file is not changed
Run npm run dev first (or npm run build outside dev-testing).
Ctrl-C or quitting Obsidian ends it and cleans up.`;

export function parseOpenArgs(argv: readonly string[]): OpenOptions {
	const options: OpenOptions = { empty: false, keep: false, catalog: true, data: null, help: false };
	const needsFile = (): never => {
		throw new Error(`--data needs a file\n${OPEN_USAGE}`);
	};
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i] ?? "";
		if (arg === "--") continue;
		else if (arg === "--empty") options.empty = true;
		else if (arg === "--keep") options.keep = true;
		else if (arg === "--no-catalog") options.catalog = false;
		else if (arg === "--help" || arg === "-h") options.help = true;
		else if (arg === "--data") {
			const file = argv[i + 1];
			if (file === undefined || file === "" || file.startsWith("--")) needsFile();
			options.data = file ?? null;
			i++;
		} else if (arg.startsWith("--data=")) {
			const file = arg.slice("--data=".length);
			if (file === "") needsFile();
			options.data = file;
		} else throw new Error(`Unknown option ${arg}\n${OPEN_USAGE}`);
	}
	return options;
}
