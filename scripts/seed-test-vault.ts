/**
 * `npm run vault:seed`: sample notes for the formatter into the dev vault
 * test/mason (only missing files; docs/live-testing.md). Run through vite-node.
 */

import { seedDevVault } from "../test/devvault/seedVault";

seedDevVault(process.argv.slice(2)).catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
});
