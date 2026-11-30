/**
 * `npm run live:open`: a throw-away Obsidian (temp profile, temp vault) with
 * the plugin from the repo root, for inspecting by hand (docs/live-testing.md).
 * macOS host only. Run through vite-node.
 */

import { openForInspection } from "../test/obsidian/openSession";

openForInspection(process.argv.slice(2)).catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
});
