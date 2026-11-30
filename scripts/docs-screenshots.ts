/**
 * `npm run docs:screenshots [-- --only scripts|commands] [--out <dir>]`:
 * retakes the settings screenshots of the user docs (assets/settings-*.png)
 * in a throw-away Obsidian (docs/live-testing.md, "Docs screenshots").
 * macOS host only. Exit code 1 when a shot failed or Obsidian could not be
 * launched. Run through vite-node.
 */

import { takeDocScreenshots } from "../test/obsidian/docScreenshots";

takeDocScreenshots(process.argv.slice(2)).then(
	(code) => {
		process.exitCode = code;
	},
	(error: unknown) => {
		console.error(error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	},
);
