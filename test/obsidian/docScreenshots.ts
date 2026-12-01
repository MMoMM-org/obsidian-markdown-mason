// docScreenshots.ts — `npm run docs:screenshots` (scripts/docs-screenshots.ts):
// retakes the settings screenshots of the user docs in a throw-away Obsidian
// (launch.ts, the same isolated launch as live:open). Per run: the official
// scripts installed through the plugin's own lifecycle controller, the light
// theme; per shot: Mason's settings sub-page opened, its rows awaited, the
// settings window captured at SHOT_WINDOW and clipped to the content pane.
// On Obsidian 1.15 desktop the settings live in a window of their own, so the
// capture goes through that window's CDP target (found by a mark on its
// <html>); an older Obsidian that shows them as a modal is captured in the
// main window the same way.
//
// Thin by design: the shot list, arguments, clip math and PNG check are in
// docShots.ts (unit-tested).

import { existsSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CdpClient, connectWebSocket, listTargets } from "./cdp";
import { CONTENT_PAD, contentClip, DOC_SHOTS, jsLiteral, parseShotArgs, pngSize, SCRIPT_SETUP, SHOT_WINDOW, SHOTS_USAGE, type DocShot, type Rect } from "./docShots";
import { launchObsidian, tryEvaluate, type LaunchedObsidian } from "./launch";
import { catalogDirFor, PLUGIN_ID_JS } from "./session";
import { waitFor } from "./wait";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MARK = "data-mason-shot";
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const say = (line: string): void => console.log(`[docs:screenshots] ${line}`);
const message = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Runs the shots; resolves the exit code (1 when a shot failed). */
export async function takeDocScreenshots(argv: readonly string[]): Promise<number> {
	// npm run sets the cwd to the repo; INIT_CWD is where the user typed the command.
	const options = parseShotArgs(argv, process.env["INIT_CWD"] ?? process.cwd());
	if (options.help) {
		console.log(SHOTS_USAGE);
		return 0;
	}
	const outDir = options.out ?? path.join(REPO_ROOT, "assets");
	const shots = DOC_SHOTS.filter((s) => options.only === null || options.only.includes(s.name));
	const catalogDir = catalogDirFor(REPO_ROOT, { catalog: true }, existsSync);
	if (catalogDir === null) throw new Error(`No ${path.join(REPO_ROOT, "catalog", "dist", "index.json")}: run npm run build:catalog first.`);

	const obsidian = await launchObsidian({ repoRoot: REPO_ROOT, empty: true, catalogDir, dataFile: null, keep: false, logPrefix: "mason-docs-shots" });
	try {
		if (obsidian.build !== "dev") throw new Error(`${obsidian.pluginDir}/main.js is a production build: it ignores .mason-dev.json, so the scripts would come from the online catalog. Use a dev build (npm run dev).`);
		say(`Obsidian ${obsidian.appVersion}, dev build from ${obsidian.pluginDir}; ${shots.length} shot(s) into ${outDir}`);
		await mkdir(outDir, { recursive: true });
		await setUpScripts(obsidian.cdp);
		await obsidian.cdp.evaluate(`(() => { app.changeTheme("moonstone"); return true; })()`);
		let failed = 0;
		for (const shot of shots) {
			try {
				const { width, height } = await takeShot(obsidian, shot, path.join(outDir, shot.file));
				say(`${shot.name}: ${path.join(outDir, shot.file)} (${width} × ${height})`);
			} catch (e) {
				failed++;
				say(`${shot.name}: failed — ${message(e)}`);
			}
		}
		if (failed > 0) say(`Obsidian log: ${obsidian.logFile}`);
		return failed > 0 ? 1 : 0;
	} finally {
		await obsidian.close();
	}
}

/**
 * Installs SCRIPT_SETUP through the plugin's own code: Browse official's
 * `enableOfficial` (record → disclosure → materialize from catalog/dist),
 * with the disclosure answered "enable" for the run; then one script
 * disabled again and one command named and switched on in its record.
 */
async function setUpScripts(cdp: CdpClient): Promise<void> {
	const result = await cdp.evaluate<string | null>(
		`(async () => {
			const plugin = app.plugins.plugins[${PLUGIN_ID_JS}];
			const controller = plugin && plugin.lifecycleController;
			if (!controller || !controller._d) return "the plugin has no lifecycleController (its script lifecycle did not initialise)";
			const setup = ${jsLiteral(SCRIPT_SETUP)};
			const ask = controller._d.ask;
			controller._d.ask = async () => "enable-session";
			try {
				for (const id of setup.install) await controller.enableOfficial(id);
			} finally {
				controller._d.ask = ask;
			}
			for (const id of setup.disable) await controller.disable(id);
			const records = await plugin.store.getScripts();
			const command = records[setup.command.id];
			if (command) await plugin.store.setRecord(setup.command.id, { ...command, command: true, commandName: setup.command.name });
			const after = await plugin.store.getScripts();
			const wrong = setup.install.filter((id) => !after[id] || !after[id].okayed || after[id].enabled === setup.disable.includes(id));
			return wrong.length === 0 ? null : "not installed as planned: " + wrong.join(", ") + " (" + JSON.stringify(after) + ")";
		})()`,
		60_000,
	);
	if (result !== null) throw new Error(`Setting up the scripts failed: ${result}`);
}

async function takeShot(obsidian: LaunchedObsidian, shot: DocShot, file: string): Promise<{ width: number; height: number }> {
	await obsidian.cdp.evaluate(`(() => { app.setting.open(); app.setting.openPagePath(${PLUGIN_ID_JS}, [${jsLiteral(shot.page)}]); return true; })()`);
	const { client, owned } = await settingsWindow(obsidian);
	try {
		await client.send("Emulation.setDeviceMetricsOverride", { ...SHOT_WINDOW });
		await waitFor(() => tryEvaluate<boolean>(client, pageReadySnippet(shot)), { timeoutMs: 20_000, what: `the ${shot.page} page with the rows ${shot.rows.join(", ")}` });
		await waitFor(() => tryEvaluate<boolean>(client, `document.body.classList.contains("theme-light") && !document.body.classList.contains("theme-dark")`), { timeoutMs: 5_000, what: "the light theme in the settings window" });
		await client.evaluate(CLEAN_STATE);
		await settle(client);
		const measured = await client.evaluate<{ pane: Rect; bottom: number } | null>(MEASURE);
		if (measured === null) throw new Error("The settings content pane was not found");
		const clip = contentClip(measured.pane, measured.bottom, SHOT_WINDOW, CONTENT_PAD);
		const { data } = await client.send<{ data: string }>("Page.captureScreenshot", { format: "png", clip: { ...clip, scale: 1 } });
		const png = Buffer.from(data, "base64");
		const size = pngSize(png);
		if (size.width !== clip.width * SHOT_WINDOW.deviceScaleFactor) throw new Error(`The capture is ${size.width} px wide, expected ${clip.width}`);
		await writeAtomic(file, png);
		return size;
	} finally {
		await client.send("Emulation.clearDeviceMetricsOverride").catch(() => undefined);
		if (owned) client.close();
		await obsidian.cdp.evaluate(`(() => { app.setting.close(); document.documentElement.removeAttribute(${jsLiteral(MARK)}); return true; })()`).catch(() => undefined);
	}
}

/**
 * The CDP client of the window that shows the settings: their own window
 * (Obsidian 1.15 desktop), found among the page targets by a mark on its
 * <html>, or the main window when they are a modal there.
 */
async function settingsWindow(obsidian: LaunchedObsidian): Promise<{ client: CdpClient; owned: boolean }> {
	const token = `mason-${Date.now().toString(36)}`;
	const where = await waitFor(
		() =>
			tryEvaluate<string>(
				obsidian.cdp,
				`(() => {
					const s = app.setting;
					// 1.15 moves the settings modal into its own window; the container stays behind, detached.
					const el = s && [s.modalEl, s.containerEl].find((e) => e && e.isConnected && e.ownerDocument.querySelector(".modal.mod-settings"));
					if (!el) return null;
					const doc = el.ownerDocument;
					doc.documentElement.setAttribute(${jsLiteral(MARK)}, ${jsLiteral(token)});
					return doc === document ? "main" : "other";
				})()`,
			),
		{ timeoutMs: 10_000, what: "the settings to open" },
	);
	if (where === "main") return { client: obsidian.cdp, owned: false };
	return waitFor(
		async () => {
			for (const target of await listTargets(obsidian.port).catch(() => [])) {
				if (target.type !== "page" || target.webSocketDebuggerUrl === undefined || target.url.startsWith("devtools://")) continue;
				const client = await connectWebSocket(target.webSocketDebuggerUrl, 3_000).then((t) => new CdpClient(t)).catch(() => null);
				if (client === null) continue;
				const mark = await tryEvaluate<string | null>(client, `document.documentElement.getAttribute(${jsLiteral(MARK)})`);
				if (mark === token) {
					await client.evaluate(`(() => { document.documentElement.removeAttribute(${jsLiteral(MARK)}); return true; })()`);
					return { client, owned: true };
				}
				client.close();
			}
			return null;
		},
		{ timeoutMs: 10_000, what: "the CDP target of the settings window" },
	);
}

/** True once the settings show `shot.page`: its marker row, a row per script id, no loading row. */
function pageReadySnippet(shot: DocShot): string {
	return `(() => {
		const root = document.querySelector(".modal.mod-settings");
		if (!root) return false;
		const names = [...root.querySelectorAll(".setting-item-name")].map((el) => (el.textContent || "").trim());
		if (names.some((n) => n.startsWith("Loading"))) return false;
		if (!names.includes(${jsLiteral(shot.marker)})) return false;
		return ${jsLiteral(shot.rows)}.every((id) => names.some((n) => n === id || n.startsWith(id)));
	})()`;
}

/** No caret, tooltip or notice; nothing focused. */
const CLEAN_STATE = `(() => {
	const style = document.createElement("style");
	style.textContent = "*, *::before, *::after { caret-color: transparent !important; } .tooltip, .notice-container { display: none !important; }";
	document.head.append(style);
	if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
	return true;
})()`;

/** The content pane's rectangle and the bottom of its last row, in CSS px. */
const MEASURE = `(() => {
	const root = document.querySelector(".modal.mod-settings");
	const pane = root && (root.querySelector(".vertical-tab-content-container") || root.querySelector(".vertical-tab-content"));
	if (!pane) return null;
	const r = pane.getBoundingClientRect();
	const bottoms = [...pane.querySelectorAll(".setting-item, .setting-group")].map((el) => el.getBoundingClientRect()).filter((b) => b.height > 0).map((b) => b.bottom);
	return { pane: { x: r.x, y: r.y, width: r.width, height: r.height }, bottom: bottoms.length > 0 ? Math.max(...bottoms) : r.bottom };
})()`;

/** Waits until no animation runs (a sub-page sliding in, at most 2 s), then for two painted frames. */
async function settle(client: CdpClient): Promise<void> {
	await waitFor(() => tryEvaluate<boolean>(client, `document.getAnimations().filter((a) => a.playState === "running").length === 0`), { timeoutMs: 2_000, what: "animations to end" }).catch(() => undefined);
	await sleep(300);
	await client.evaluate(`new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))`);
}

/** Writes next to `target` and renames over it, so a half-written file never replaces a good one. */
async function writeAtomic(target: string, data: Buffer): Promise<void> {
	const temp = path.join(path.dirname(target), `.${path.basename(target)}.tmp`);
	try {
		await writeFile(temp, data);
		await rename(temp, target);
	} catch (e) {
		await rm(temp, { force: true });
		throw e;
	}
}
