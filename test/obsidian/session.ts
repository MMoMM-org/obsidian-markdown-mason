// session.ts — the throw-away files of `npm run live:open`: a temp root with
// the vault (`mason/`, the vault:seed notes) and an isolated Obsidian profile
// (`profile/`). Pure planners plus a thin fs layer; nothing here touches the
// repo or the user's real Obsidian profile.
// Ported via Hakobi from obsidian-manabi's test/live/vault.ts.

import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { devVaultFiles, VAULT } from "../devvault/devVaultFiles";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** The plugin id from the repo's manifest.json. */
export const PLUGIN_ID = (JSON.parse(readFileSync(path.join(REPO_ROOT, "manifest.json"), "utf8")) as { id: string }).id;

/**
 * Quoted JS string literal for an Obsidian plugin id, for building CDP
 * expressions. Only `[a-z0-9-]` is accepted, so nothing needs escaping.
 */
export function jsStringLiteral(id: string): string {
	if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Not a plugin id: ${JSON.stringify(id)}`);
	return `"${id}"`;
}

/** `PLUGIN_ID` as a JS literal, validated at module load. */
export const PLUGIN_ID_JS = jsStringLiteral(PLUGIN_ID);
export const PROFILE = "profile";
/** Name prefix of the temp root; the deletion guard refuses any other folder. */
export const ROOT_PREFIX = "mason-live-";
export const REQUIRED_PLUGIN_FILES = ["main.js", "manifest.json"] as const;
export const OPTIONAL_PLUGIN_FILES = ["styles.css"] as const;
/** Dev-catalog override the plugin reads from its own folder (src/scripts/catalog/devDirAdapter.ts). */
export const DEV_CONFIG = ".mason-dev.json";
/** Bundled only into dev builds (`__MASON_DEV__`), which are the only ones that read {@link DEV_CONFIG}. */
const DEV_BUILD_MARKER = "__MASON_DEV_DIR_ADAPTER__";

/** Paths relative to the temp root, with `/` separators. */
export const PLUGIN_TARGET = `${VAULT}/.obsidian/plugins/${PLUGIN_ID}`;

/**
 * Every file of the temp root but the plugin build: the vault config (Mason
 * enabled, empty app.json), unless `empty` the vault:seed notes, and with a
 * `catalogDir` the `.mason-dev.json` that points "Browse official" at it.
 */
export function sessionFiles({
	empty,
	catalogDir,
	manual = {},
}: {
	empty: boolean;
	catalogDir: string | null;
	/** Manual test notes (manualNotes.ts); added even to an empty vault. */
	manual?: Record<string, string>;
}): Record<string, string> {
	return {
		[`${VAULT}/.obsidian/community-plugins.json`]: JSON.stringify([PLUGIN_ID]),
		[`${VAULT}/.obsidian/app.json`]: "{}",
		...(empty ? {} : devVaultFiles()),
		...manual,
		...(catalogDir === null ? {} : { [`${PLUGIN_TARGET}/${DEV_CONFIG}`]: `${JSON.stringify({ catalogDir }, null, "\t")}\n` }),
	};
}

/** `<repo>/catalog/dist` when its index.json exists (`npm run build:catalog`) and the catalog is wanted. */
export function catalogDirFor(repoRoot: string, { catalog }: { catalog: boolean }, exists: (file: string) => boolean): string | null {
	const dir = path.join(repoRoot, "catalog", "dist");
	return catalog && exists(path.join(dir, "index.json")) ? dir : null;
}

/** Whether main.js is a dev build (reads `.mason-dev.json`) or a production build (ignores it). */
export function buildKind(mainJs: string): "dev" | "production" {
	return mainJs.includes(DEV_BUILD_MARKER) ? "dev" : "production";
}

export interface PluginCopy {
	from: string;
	to: string;
}

/**
 * The plugin files to copy into the vault, plus `dataFile` as data.json.
 * Throws naming `npm run dev` when a required file is missing; a missing
 * styles.css is skipped.
 */
export function pluginCopies(pluginDir: string, root: string, exists: (file: string) => boolean, dataFile: string | null = null): PluginCopy[] {
	for (const name of REQUIRED_PLUGIN_FILES) {
		const file = path.join(pluginDir, name);
		if (!exists(file)) {
			throw new Error(`Plugin build not found: ${file}. Run \`npm run dev\` first (or \`npm run build\` outside dev-testing), or set MASON_PLUGIN_DIR.`);
		}
	}
	const target = (name: string): string => path.join(root, ...PLUGIN_TARGET.split("/"), name);
	const copies = [...REQUIRED_PLUGIN_FILES, ...OPTIONAL_PLUGIN_FILES]
		.map((name) => ({ from: path.join(pluginDir, name), to: target(name) }))
		.filter((copy) => exists(copy.from));
	return dataFile === null ? copies : [...copies, { from: dataFile, to: target("data.json") }];
}

/**
 * Validates a `--data` file (exists, holds a JSON object) and returns its
 * absolute path; a relative path is resolved against `base`. Only reads it.
 */
export async function checkDataFile(file: string, base: string): Promise<string> {
	const absolute = path.resolve(base, file);
	let text: string;
	try {
		text = await readFile(absolute, "utf8");
	} catch {
		throw new Error(`--data file not found: ${absolute}`);
	}
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch (error) {
		throw new Error(`--data file is not valid JSON: ${absolute} (${error instanceof Error ? error.message : String(error)})`);
	}
	if (data === null || typeof data !== "object" || Array.isArray(data)) throw new Error(`--data file must hold a JSON object: ${absolute}`);
	return absolute;
}

/** A vault id as Obsidian generates them (16 hex chars). */
export function newVaultId(): string {
	return randomBytes(8).toString("hex");
}

/**
 * The profile's vault registry: only the temp vault, open; app updates off,
 * so Obsidian opens that vault on start and never downloads an update.
 */
export function profileRegistry(vaultPath: string, vaultId: string, now: number): string {
	return JSON.stringify({ updateDisabled: true, vaults: { [vaultId]: { path: vaultPath, ts: now, open: true } } });
}

export interface TempSession {
	/** Real path of the temp root (holds vault and profile). */
	root: string;
	vault: string;
	profile: string;
}

export interface TempSessionOptions {
	pluginDir: string;
	empty: boolean;
	/** Written into `.mason-dev.json`; null writes none. */
	catalogDir: string | null;
	/** Copied as data.json (already validated, absolute); null keeps Mason's defaults. */
	dataFile: string | null;
	/** Manual test notes to seed (manualNotes.ts). */
	manual?: Record<string, string>;
	tmpRoot?: string;
}

/** Writes the temp root; on failure nothing is left behind. */
export async function createTempSession(options: TempSessionOptions): Promise<TempSession> {
	const root = await realpath(await mkdtemp(path.join(options.tmpRoot ?? tmpdir(), ROOT_PREFIX)));
	const at = (rel: string): string => path.join(root, ...rel.split("/"));
	try {
		const copies = pluginCopies(options.pluginDir, root, existsSync, options.dataFile);
		for (const [rel, content] of Object.entries(sessionFiles(options))) {
			await mkdir(path.dirname(at(rel)), { recursive: true });
			await writeFile(at(rel), content, "utf8");
		}
		await mkdir(at(PLUGIN_TARGET), { recursive: true });
		for (const copy of copies) await copyFile(copy.from, copy.to);
		const vault = at(VAULT);
		const profile = at(PROFILE);
		await mkdir(profile);
		await writeFile(path.join(profile, "obsidian.json"), profileRegistry(vault, newVaultId(), Date.now()), "utf8");
		return { root, vault, profile };
	} catch (error) {
		await rm(root, { recursive: true, force: true });
		throw error;
	}
}

/** What to delete afterwards: the profile always, the whole root unless `keep`. */
export function cleanupDirs(session: TempSession, keep: boolean): string[] {
	return keep ? [session.profile] : [session.root];
}

/**
 * Defence in depth before anything is deleted: the root must be a
 * `mason-live-*` folder directly under `tmpBase` (the real OS temp dir),
 * and `dir` must be that root or its profile. Throws otherwise.
 */
export function assertRemovable(dir: string, session: TempSession, tmpBase: string): void {
	const root = path.resolve(session.root);
	const target = path.resolve(dir);
	const rootOk = path.basename(root).startsWith(ROOT_PREFIX) && path.dirname(root) === path.resolve(tmpBase);
	const dirOk = target === root || target === path.join(root, PROFILE);
	if (!rootOk || !dirOk) throw new Error(`Refusing to delete ${target}: not a ${ROOT_PREFIX}* temp folder (or its ${PROFILE}/) directly under ${tmpBase}`);
}

/** {@link cleanupDirs}, each checked by {@link assertRemovable} against the real OS temp dir. */
export function removableDirs(session: TempSession, keep: boolean, tmpBase: string = realpathSync(tmpdir())): string[] {
	const dirs = cleanupDirs(session, keep);
	for (const dir of dirs) assertRemovable(dir, session, tmpBase);
	return dirs;
}
