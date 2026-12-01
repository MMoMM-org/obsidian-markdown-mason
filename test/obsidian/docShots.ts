// docShots.ts — the pure parts of `npm run docs:screenshots`
// (docs/live-testing.md, "Docs screenshots"): the shot list, the script
// state set up before them, the arguments, the clip math and the PNG check.
// Idea ported from obsidian-manabi's test/live/{docShots,png}.ts, cut down
// to Mason's two settings shots.

import path from "node:path";

/**
 * The viewport of the settings window during a shot: fixed CSS size at
 * device scale factor 1, so the images are the same size on every Mac
 * (Retina or not) and show at their natural size in the docs. 1060 wide
 * makes the settings content pane about 845 px, the width of the old images.
 */
export const SHOT_WINDOW = { width: 1060, height: 720, deviceScaleFactor: 1, mobile: false } as const;

/** Space kept below the last row of a page (CSS px). */
export const CONTENT_PAD = 24;

/**
 * What is installed before the shots, through the plugin's own lifecycle
 * code (Browse official's enableOfficial) from the repo's catalog/dist:
 * every official script, one disabled again (so both states show), and a
 * named command on one enabled script (so the Commands page shows a filled
 * name field and a toggle that is on).
 */
export const SCRIPT_SETUP = {
	install: ["perplexity-app", "perplexity-web", "perplexity-web-download", "backtick-code-tokens"],
	disable: ["backtick-code-tokens"],
	command: { id: "perplexity-app", name: "Perplexity app paste" },
} as const;

export type ShotName = "scripts" | "commands";

export interface DocShot {
	name: ShotName;
	/** File name in the output folder (default `<repo>/assets`), as the docs reference it. */
	file: string;
	/** Mason's settings sub-page (`app.setting.openPagePath(id, [page])`). */
	page: string;
	/** A row name only this page has: the page is shown. */
	marker: string;
	/** Script ids whose rows must be rendered before the shot. */
	rows: readonly string[];
}

const ENABLED = SCRIPT_SETUP.install.filter((id) => !(SCRIPT_SETUP.disable as readonly string[]).includes(id));

export const DOC_SHOTS: readonly DocShot[] = [
	{ name: "scripts", file: "settings-scripts.png", page: "Scripts", marker: "Browse official", rows: SCRIPT_SETUP.install },
	// The Commands page lists the enabled scripts only.
	{ name: "commands", file: "settings-commands.png", page: "Commands", marker: "Script commands", rows: ENABLED },
];

const SHOT_NAMES = DOC_SHOTS.map((s) => s.name);

export interface ShotOptions {
	/** Shots to take; null: all. */
	only: ShotName[] | null;
	/** Absolute output folder; null: `<repo>/assets`. */
	out: string | null;
	help: boolean;
}

export const SHOTS_USAGE = `Usage: npm run docs:screenshots -- [--only <name>[,<name>]] [--out <dir>]
  Retakes the settings screenshots of the user docs in a throw-away Obsidian
  (temp profile, temp vault) with the plugin from the repo root (MASON_PLUGIN_DIR
  overrides) and the official scripts installed from the repo's catalog/dist.
  --only <names>  only these shots: ${SHOT_NAMES.join(", ")}
  --out <dir>     write the PNGs there instead of <repo>/assets
Exit code 1 when a shot failed.`;

/** Parses the arguments; `base` resolves a relative `--out` (where the user ran npm). */
export function parseShotArgs(argv: readonly string[], base: string): ShotOptions {
	const options: ShotOptions = { only: null, out: null, help: false };
	const valueOf = (arg: string, name: string, i: number): { value: string; next: number } => {
		if (arg.startsWith(`${name}=`)) return { value: arg.slice(name.length + 1), next: i };
		const value = argv[i + 1] ?? "";
		return value.startsWith("--") ? { value: "", next: i } : { value, next: i + 1 };
	};
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i] ?? "";
		if (arg === "--") continue;
		if (arg === "--help" || arg === "-h") options.help = true;
		else if (arg === "--only" || arg.startsWith("--only=")) {
			const { value, next } = valueOf(arg, "--only", i);
			i = next;
			const names = value.split(",").map((n) => n.trim()).filter((n) => n !== "");
			if (names.length === 0) throw new Error(`--only needs shot names: ${SHOT_NAMES.join(", ")}`);
			for (const name of names) if (!(SHOT_NAMES as string[]).includes(name)) throw new Error(`Unknown shot "${name}". Valid names: ${SHOT_NAMES.join(", ")}`);
			options.only = [...new Set([...(options.only ?? []), ...(names as ShotName[])])];
		} else if (arg === "--out" || arg.startsWith("--out=")) {
			const { value, next } = valueOf(arg, "--out", i);
			i = next;
			if (value === "") throw new Error(`--out needs a folder\n${SHOTS_USAGE}`);
			options.out = path.resolve(base, value);
		} else throw new Error(`Unknown option ${arg}\n${SHOTS_USAGE}`);
	}
	return options;
}

export interface Rect {
	x: number;
	y: number;
	width: number;
	height: number;
}

/**
 * The clip of a shot: the settings content pane, cut `pad` below the bottom
 * of its last row (never past the pane), rounded outward to whole pixels.
 * Throws when the pane has no size, lies outside the viewport, or its
 * content runs past it (the picture would be cut off).
 */
export function contentClip(pane: Rect, contentBottom: number, viewport: { width: number; height: number }, pad: number = CONTENT_PAD): Rect {
	if (pane.width <= 0 || pane.height <= 0) throw new Error("The settings content pane has no size");
	const x = Math.floor(pane.x);
	const y = Math.floor(pane.y);
	const right = Math.ceil(pane.x + pane.width);
	const paneBottom = Math.ceil(pane.y + pane.height);
	if (x < 0 || y < 0 || right > viewport.width || paneBottom > viewport.height) {
		throw new Error(`The settings content pane (${x},${y} to ${right},${paneBottom}) lies outside the ${viewport.width} × ${viewport.height} viewport`);
	}
	if (contentBottom > paneBottom) throw new Error(`The page content ends at ${Math.ceil(contentBottom)}, below the pane's bottom ${paneBottom}: the picture would be cut off`);
	const bottom = Math.min(Math.ceil(contentBottom + pad), paneBottom);
	return { x, y, width: right - x, height: bottom - y };
}

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/** Width and height of a PNG from its IHDR chunk; throws when it is not a PNG. */
export function pngSize(png: Buffer): { width: number; height: number } {
	if (png.length < 24 || !png.subarray(0, 8).equals(PNG_SIGNATURE) || png.toString("ascii", 12, 16) !== "IHDR") throw new Error("Not a PNG");
	return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

/** Escapes for the characters JSON.stringify leaves raw but code embedding must not (HTML-significant or line separators). */
const UNSAFE_IN_CODE: Readonly<Record<string, string>> = {
	"<": "\\u003C",
	">": "\\u003E",
	"/": "\\u002F",
	"\u2028": "\\u2028",
	"\u2029": "\\u2029",
};

/**
 * `value` as a JavaScript literal, safe to splice into source evaluated over
 * CDP: JSON.stringify, then the remaining unsafe characters escaped.
 */
export function jsLiteral(value: unknown): string {
	return JSON.stringify(value).replace(/[<>\/\u2028\u2029]/g, (ch) => UNSAFE_IN_CODE[ch] ?? ch);
}
