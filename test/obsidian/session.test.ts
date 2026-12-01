// @vitest-environment node
// session.test.ts — temp-vault file plan, profile registry, fs layer and
// cleanup of `npm run live:open` (no Obsidian involved).
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { devVaultFiles, VAULT } from "../devvault/devVaultFiles";
import { createEmergencyCleanup, type ProcessLike } from "./emergency";
import {
	assertRemovable,
	buildKind,
	catalogDirFor,
	checkDataFile,
	cleanupDirs,
	createTempSession,
	DEV_CONFIG,
	jsStringLiteral,
	PLUGIN_ID,
	PLUGIN_ID_JS,
	PLUGIN_TARGET,
	pluginCopies,
	profileRegistry,
	removableDirs,
	sessionFiles,
} from "./session";

const REPO_ROOT = path.resolve(__dirname, "../..");

describe("PLUGIN_ID", () => {
	it("is the id from the repo's manifest.json", () => {
		const manifest = JSON.parse(readFileSync(path.join(REPO_ROOT, "manifest.json"), "utf8")) as { id: string };
		expect(PLUGIN_ID).toBe(manifest.id);
		expect(PLUGIN_TARGET).toBe(`${VAULT}/.obsidian/plugins/${manifest.id}`);
	});
});

describe("sessionFiles", () => {
	const base = {
		[`${VAULT}/.obsidian/community-plugins.json`]: JSON.stringify([PLUGIN_ID]),
		[`${VAULT}/.obsidian/app.json`]: "{}",
	};

	it("enables only Mason and writes an empty app.json", () => {
		expect(sessionFiles({ empty: true, catalogDir: null })).toEqual(base);
	});
	it("seeds the same notes as vault:seed unless empty", () => {
		expect(sessionFiles({ empty: false, catalogDir: null })).toEqual({ ...base, ...devVaultFiles() });
	});
	it("writes .mason-dev.json pointing at the catalog dir when one is given", () => {
		const files = sessionFiles({ empty: true, catalogDir: "/repo/catalog/dist" });
		expect(JSON.parse(files[`${PLUGIN_TARGET}/${DEV_CONFIG}`] ?? "null")).toEqual({ catalogDir: "/repo/catalog/dist" });
	});
	it("adds the manual test notes, even to an empty vault", () => {
		const manual = { [`${VAULT}/Manual tests/Smoke.md`]: "- [ ] a\n" };
		expect(sessionFiles({ empty: true, catalogDir: null, manual })).toEqual({ ...base, ...manual });
	});
	it("never writes a data.json (Mason's defaults apply)", () => {
		expect(Object.keys(sessionFiles({ empty: false, catalogDir: "/c" })).some((k) => k.endsWith("data.json"))).toBe(false);
	});
});

describe("catalogDirFor", () => {
	it("points at <repo>/catalog/dist when its index.json exists", () => {
		const exists = (f: string): boolean => f === "/repo/catalog/dist/index.json";
		expect(catalogDirFor("/repo", { catalog: true }, exists)).toBe("/repo/catalog/dist");
	});
	it("is null with --no-catalog or without a built catalog", () => {
		expect(catalogDirFor("/repo", { catalog: false }, () => true)).toBeNull();
		expect(catalogDirFor("/repo", { catalog: true }, () => false)).toBeNull();
	});
});

describe("pluginCopies", () => {
	const target = (n: string): string => `/t/${VAULT}/.obsidian/plugins/${PLUGIN_ID}/${n}`;

	it("copies main.js, manifest.json and styles.css into the vault's plugin folder", () => {
		expect(pluginCopies("/b", "/t", () => true)).toEqual(["main.js", "manifest.json", "styles.css"].map((n) => ({ from: `/b/${n}`, to: target(n) })));
	});
	it("skips a missing styles.css", () => {
		expect(pluginCopies("/b", "/t", (f) => !f.endsWith("styles.css")).map((c) => path.basename(c.from))).toEqual(["main.js", "manifest.json"]);
	});
	it("copies a --data file as data.json", () => {
		expect(pluginCopies("/b", "/t", () => true, "/home/u/old-data.json").at(-1)).toEqual({ from: "/home/u/old-data.json", to: target("data.json") });
	});
	it("fails with the dev-build hint when main.js is missing", () => {
		expect(() => pluginCopies("/b", "/t", (f) => !f.endsWith("main.js"))).toThrow(/\/b\/main\.js\. Run `npm run dev`[\s\S]*MASON_PLUGIN_DIR/);
	});
});

describe("buildKind", () => {
	it("tells a dev build (DevDirAdapter bundled) from a production build", () => {
		expect(buildKind('throw new Error("[__MASON_DEV_DIR_ADAPTER__] Dev catalog")')).toBe("dev");
		expect(buildKind("var a=1;")).toBe("production");
	});
});

describe("profileRegistry", () => {
	it("registers only the temp vault, open, with app updates off", () => {
		expect(JSON.parse(profileRegistry("/t/mason", "abcd", 42))).toEqual({
			updateDisabled: true,
			vaults: { abcd: { path: "/t/mason", ts: 42, open: true } },
		});
	});
});

describe("checkDataFile", () => {
	let dir: string;
	beforeEach(() => (dir = mkdtempSync(path.join(tmpdir(), "mason-data-test-"))));
	afterEach(() => rmSync(dir, { recursive: true, force: true }));

	it("resolves a relative path against the given base and accepts a JSON object", async () => {
		writeFileSync(path.join(dir, "data.json"), '{"resourcesName":"Sources"}');
		await expect(checkDataFile("data.json", dir)).resolves.toBe(path.join(dir, "data.json"));
	});
	it("rejects a missing file, invalid JSON and a non-object", async () => {
		await expect(checkDataFile("nope.json", dir)).rejects.toThrow(/--data file not found: .*nope\.json/);
		writeFileSync(path.join(dir, "bad.json"), "{nope");
		await expect(checkDataFile("bad.json", dir)).rejects.toThrow(/--data file is not valid JSON: .*bad\.json/);
		writeFileSync(path.join(dir, "list.json"), "[1]");
		await expect(checkDataFile("list.json", dir)).rejects.toThrow(/--data file must hold a JSON object/);
	});
});

describe("createTempSession", () => {
	let tmpRoot: string;
	let pluginDir: string;
	const pluginFile = (vault: string, n: string): string => path.join(vault, ".obsidian/plugins", PLUGIN_ID, n);

	beforeEach(() => {
		tmpRoot = mkdtempSync(path.join(tmpdir(), "mason-live-test-"));
		pluginDir = path.join(tmpRoot, "repo");
		mkdirSync(pluginDir);
		for (const n of ["main.js", "manifest.json", "styles.css"]) writeFileSync(path.join(pluginDir, n), `/* ${n} */`);
	});
	afterEach(() => rmSync(tmpRoot, { recursive: true, force: true }));

	it("writes vault, seed notes, plugin build, dev catalog config and an isolated profile", async () => {
		const session = await createTempSession({ pluginDir, empty: false, catalogDir: "/repo/catalog/dist", dataFile: null, tmpRoot });
		expect(session.vault).toBe(path.join(session.root, VAULT));
		expect(readFileSync(pluginFile(session.vault, "main.js"), "utf8")).toBe("/* main.js */");
		for (const rel of Object.keys(devVaultFiles())) expect(existsSync(path.join(session.root, rel)), rel).toBe(true);
		expect(JSON.parse(readFileSync(pluginFile(session.vault, DEV_CONFIG), "utf8"))).toEqual({ catalogDir: "/repo/catalog/dist" });
		expect(existsSync(pluginFile(session.vault, "data.json"))).toBe(false);
		const registry = JSON.parse(readFileSync(path.join(session.profile, "obsidian.json"), "utf8")) as { vaults: Record<string, { path: string }> };
		expect(Object.values(registry.vaults).map((v) => v.path)).toEqual([session.vault]);
	});

	it("writes no notes and no catalog config with --empty --no-catalog", async () => {
		const session = await createTempSession({ pluginDir, empty: true, catalogDir: null, dataFile: null, tmpRoot });
		expect(readdirSync(session.root).sort()).toEqual([VAULT, "profile"]);
		expect(readdirSync(session.vault)).toEqual([".obsidian"]);
		expect(readdirSync(path.dirname(pluginFile(session.vault, "x"))).sort()).toEqual(["main.js", "manifest.json", "styles.css"]);
	});

	it("copies the --data file byte for byte and leaves the original alone", async () => {
		const dataFile = path.join(tmpRoot, "user-data.json");
		const content = '{\n\t"resourcesName": "Quellen"\n}\n';
		writeFileSync(dataFile, content);
		const session = await createTempSession({ pluginDir, empty: true, catalogDir: null, dataFile, tmpRoot });
		expect(readFileSync(pluginFile(session.vault, "data.json"), "utf8")).toBe(content);
		expect(readFileSync(dataFile, "utf8")).toBe(content);
	});

	it("leaves nothing behind when the build is missing", async () => {
		rmSync(path.join(pluginDir, "main.js"));
		await expect(createTempSession({ pluginDir, empty: false, catalogDir: null, dataFile: null, tmpRoot })).rejects.toThrow(/npm run dev/);
		expect(readdirSync(tmpRoot)).toEqual(["repo"]);
	});
});

describe("cleanup", () => {
	const session = { root: "/t", vault: "/t/mason", profile: "/t/profile" };

	it("removes the whole temp root, or only the profile with --keep", () => {
		expect(cleanupDirs(session, false)).toEqual(["/t"]);
		expect(cleanupDirs(session, true)).toEqual(["/t/profile"]);
	});

	function fakeProcess() {
		const listeners = new Map<string, (...args: unknown[]) => void>();
		const proc: ProcessLike & { kill: Mock<ProcessLike["kill"]> } = {
			pid: 7,
			on: (event, listener) => listeners.set(event, listener),
			off: (event) => listeners.delete(event),
			kill: vi.fn<ProcessLike["kill"]>(),
		};
		return { proc, listeners };
	}

	it("on Ctrl-C kills Obsidian, removes the session's dirs and re-raises the signal", () => {
		const { proc, listeners } = fakeProcess();
		const removed: string[] = [];
		const emergency = createEmergencyCleanup(proc, (dir) => void removed.push(dir));
		const kill = vi.fn();
		emergency.register({ kill, dirs: cleanupDirs(session, true) });
		listeners.get("SIGINT")?.("SIGINT");
		expect(kill).toHaveBeenCalledOnce();
		expect(removed).toEqual(["/t/profile"]);
		expect(proc.kill).toHaveBeenCalledWith(7, "SIGINT");
		expect(emergency.listenerCount()).toBe(0);
	});

	it("on exit cleans up without re-raising anything", () => {
		const { proc, listeners } = fakeProcess();
		const removed: string[] = [];
		const kill = vi.fn();
		const emergency = createEmergencyCleanup(proc, (dir) => void removed.push(dir));
		emergency.register({ kill, dirs: ["/t"] });
		listeners.get("exit")?.(0);
		expect(kill).toHaveBeenCalledOnce();
		expect(removed).toEqual(["/t"]);
		expect(proc.kill).not.toHaveBeenCalled();
		expect(emergency.listenerCount()).toBe(0);
	});

	it("on SIGTERM cleans up and re-raises SIGTERM", () => {
		const { proc, listeners } = fakeProcess();
		const removed: string[] = [];
		const emergency = createEmergencyCleanup(proc, (dir) => void removed.push(dir));
		emergency.register({ kill: () => undefined, dirs: ["/t"] });
		listeners.get("SIGTERM")?.("SIGTERM");
		expect(removed).toEqual(["/t"]);
		expect(proc.kill).toHaveBeenCalledWith(7, "SIGTERM");
	});

	it("still removes every dir when kill or a removal throws", () => {
		const { proc, listeners } = fakeProcess();
		const removed: string[] = [];
		const emergency = createEmergencyCleanup(proc, (dir) => {
			if (dir === "/a") throw new Error("busy");
			removed.push(dir);
		});
		emergency.register({
			kill: () => {
				throw new Error("gone");
			},
			dirs: ["/a", "/b"],
		});
		emergency.register({ kill: () => undefined, dirs: ["/c"] });
		listeners.get("SIGINT")?.("SIGINT");
		expect(removed).toEqual(["/b", "/c"]);
		expect(proc.kill).toHaveBeenCalledWith(7, "SIGINT");
	});

	it("installs no handlers once the session unregistered", () => {
		const { proc, listeners } = fakeProcess();
		const emergency = createEmergencyCleanup(proc, () => undefined);
		const unregister = emergency.register({ kill: () => undefined, dirs: ["/t"] });
		expect(emergency.listenerCount()).toBe(3);
		unregister();
		expect(emergency.listenerCount()).toBe(0);
		expect(listeners.size).toBe(0);
	});
});

describe("deletion guard", () => {
	const tmpBase = "/var/tmp-base";
	const root = `${tmpBase}/mason-live-abc123`;
	const session = { root, vault: `${root}/mason`, profile: `${root}/profile` };

	it("accepts the temp root and its profile", () => {
		expect(() => assertRemovable(root, session, tmpBase)).not.toThrow();
		expect(() => assertRemovable(`${root}/profile`, session, tmpBase)).not.toThrow();
		expect(removableDirs(session, false, tmpBase)).toEqual([root]);
		expect(removableDirs(session, true, tmpBase)).toEqual([`${root}/profile`]);
	});

	it("rejects anything else inside or beside the root", () => {
		for (const dir of [`${root}/mason`, `${root}/..`, `${tmpBase}/mason-live-other`, tmpBase, "/"]) {
			expect(() => assertRemovable(dir, session, tmpBase), dir).toThrow(/Refusing to delete/);
		}
	});

	it("rejects a root that is not a mason-live-* folder directly under the temp dir", () => {
		const roots = [REPO_ROOT, "/", `${tmpBase}/other-abc`, `${tmpBase}/nested/mason-live-abc`, "/elsewhere/mason-live-abc"];
		for (const bad of roots) {
			const s = { root: bad, vault: path.join(bad, "mason"), profile: path.join(bad, "profile") };
			expect(() => removableDirs(s, false, tmpBase), bad).toThrow(/Refusing to delete/);
			expect(() => removableDirs(s, true, tmpBase), bad).toThrow(/Refusing to delete/);
		}
	});

	it("accepts a real session created under the OS temp dir", async () => {
		const pluginDir = mkdtempSync(path.join(tmpdir(), "mason-guard-build-"));
		try {
			for (const n of ["main.js", "manifest.json"]) writeFileSync(path.join(pluginDir, n), "x");
			const real = await createTempSession({ pluginDir, empty: true, catalogDir: null, dataFile: null });
			try {
				expect(removableDirs(real, false)).toEqual([real.root]);
			} finally {
				rmSync(real.root, { recursive: true, force: true });
			}
		} finally {
			rmSync(pluginDir, { recursive: true, force: true });
		}
	});
});

describe("jsStringLiteral", () => {
	it("quotes a valid plugin id", () => {
		expect(jsStringLiteral("markdown-mason")).toBe('"markdown-mason"');
		expect(PLUGIN_ID_JS).toBe(`"${PLUGIN_ID}"`);
	});
	it.each(['a"b', "a\\b", "</script>", "a b", "a b", "", "A"])("rejects %j", (id) => {
		expect(() => jsStringLiteral(id)).toThrow();
	});
});
