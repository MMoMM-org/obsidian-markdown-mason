// version.ts — Obsidian version check of live:open: refuse a running app below
// the plugin's minAppVersion or other than OBSIDIAN_EXPECT_VERSION.
// Ported via Hakobi from obsidian-manabi's test/live/version.ts (without the asar handling).

/** Numeric comparison of dotted versions; missing parts count as 0. */
export function compareVersions(a: string, b: string): number {
	const pa = a.split(".").map(Number);
	const pb = b.split(".").map(Number);
	for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
		const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
		if (diff !== 0) return diff;
	}
	return 0;
}

export interface VersionFacts {
	/** From the user agent; "unknown" when it could not be read. */
	appVersion: string;
	minAppVersion: string;
	expectVersion: string | null;
}

/** Null when the running version is usable, else the reason. */
export function versionProblem({ appVersion, minAppVersion, expectVersion }: VersionFacts): string | null {
	if (!/^\d+(\.\d+)*$/.test(appVersion)) return `Could not read the Obsidian version from the user agent (${appVersion}).`;
	if (expectVersion !== null && appVersion !== expectVersion) return `Expected Obsidian ${expectVersion} (OBSIDIAN_EXPECT_VERSION) but it runs ${appVersion}.`;
	if (compareVersions(appVersion, minAppVersion) < 0) return `Obsidian ${appVersion} is below the plugin's minAppVersion ${minAppVersion}; update Obsidian.`;
	return null;
}
