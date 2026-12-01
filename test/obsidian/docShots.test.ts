// @vitest-environment node
// docShots.test.ts — the pure parts of `npm run docs:screenshots`: arguments,
// the shot list, the clip math and the PNG size check.
import { readFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { contentClip, DOC_SHOTS, jsLiteral, parseShotArgs, pngSize, SCRIPT_SETUP, SHOT_WINDOW } from "./docShots";

const REPO = path.resolve(__dirname, "../..");

describe("jsLiteral", () => {
	it("round-trips strings, arrays and objects as JavaScript source", () => {
		for (const value of ["scripts", "data-mason-shot", ["a", "b"], { install: ["x"], n: 1 }, 'quote " and \\ backslash']) {
			expect(new Function(`return ${jsLiteral(value)};`)()).toEqual(value);
		}
	});
	it("escapes the characters JSON.stringify leaves raw in code (<, >, /, U+2028, U+2029)", () => {
		const tricky = "</script><!-- a/b \u2028 \u2029";
		const literal = jsLiteral(tricky);
		expect(literal).not.toMatch(/[<>\/\u2028\u2029]/);
		expect(new Function(`return ${literal};`)()).toBe(tricky);
	});
});

describe("parseShotArgs", () => {
	const base = "/work";
	it("defaults to every shot into the default folder", () => {
		expect(parseShotArgs([], base)).toEqual({ only: null, out: null, help: false });
	});
	it("parses --only <name> and --only=<name>, ignoring a bare --", () => {
		expect(parseShotArgs(["--", "--only", "scripts"], base).only).toEqual(["scripts"]);
		expect(parseShotArgs(["--only=commands"], base).only).toEqual(["commands"]);
	});
	it("accepts a comma list and repeated --only without duplicates", () => {
		expect(parseShotArgs(["--only", "scripts,commands", "--only", "scripts"], base).only).toEqual(["scripts", "commands"]);
	});
	it("rejects an unknown shot name, naming the valid ones", () => {
		expect(() => parseShotArgs(["--only", "general"], base)).toThrow(/Unknown shot "general"[\s\S]*scripts, commands/);
	});
	it("rejects --only without a name", () => {
		expect(() => parseShotArgs(["--only"], base)).toThrow(/--only needs/);
		expect(() => parseShotArgs(["--only", "--out", "x"], base)).toThrow(/--only needs/);
		expect(() => parseShotArgs(["--only="], base)).toThrow(/--only needs/);
	});
	it("resolves --out against the base directory", () => {
		expect(parseShotArgs(["--out", "shots"], base).out).toBe(path.resolve(base, "shots"));
		expect(parseShotArgs(["--out=/abs/dir"], base).out).toBe("/abs/dir");
	});
	it("rejects --out without a folder", () => {
		expect(() => parseShotArgs(["--out"], base)).toThrow(/--out needs a folder/);
		expect(() => parseShotArgs(["--out", "--only"], base)).toThrow(/--out needs a folder/);
	});
	it("parses --help and rejects unknown options with the usage", () => {
		expect(parseShotArgs(["-h"], base).help).toBe(true);
		expect(() => parseShotArgs(["--keep"], base)).toThrow(/Unknown option --keep[\s\S]*Usage/);
	});
});

describe("DOC_SHOTS", () => {
	it("has the two settings shots the docs reference, each file referenced by a doc page", () => {
		expect(DOC_SHOTS.map((s) => s.name)).toEqual(["scripts", "commands"]);
		const docs = ["docs/usage.md", "docs/commands-reference.md"].map((f) => readFileSync(path.join(REPO, f), "utf8")).join("\n");
		for (const shot of DOC_SHOTS) expect(docs).toContain(`../assets/${shot.file}`);
	});
	it("waits on the Scripts page for every installed script and on the Commands page for the enabled ones", () => {
		const [scripts, commands] = DOC_SHOTS;
		expect(scripts?.rows).toEqual(SCRIPT_SETUP.install);
		const disabled: readonly string[] = SCRIPT_SETUP.disable;
		const enabled = SCRIPT_SETUP.install.filter((id) => !disabled.includes(id));
		expect(commands?.rows).toEqual(enabled);
		expect(enabled).toContain(SCRIPT_SETUP.command.id);
	});
	it("installs several scripts, leaving at least one enabled", () => {
		expect(SCRIPT_SETUP.install.length).toBeGreaterThan(2);
		expect(SCRIPT_SETUP.install.length).toBeGreaterThan(SCRIPT_SETUP.disable.length);
	});
});

describe("contentClip", () => {
	const view = { width: SHOT_WINDOW.width, height: SHOT_WINDOW.height };
	it("crops the pane at the content's bottom plus padding, rounded outward", () => {
		expect(contentClip({ x: 215.4, y: 30.2, width: 844.6, height: 689.8 }, 400.3, view, 24)).toEqual({ x: 215, y: 30, width: 845, height: 395 });
	});
	it("stops at the pane's bottom when the padding would run past it", () => {
		expect(contentClip({ x: 0, y: 0, width: 500, height: 300 }, 290, view, 24)).toEqual({ x: 0, y: 0, width: 500, height: 300 });
	});
	it("throws when the content runs past the pane (a cut-off picture)", () => {
		expect(() => contentClip({ x: 0, y: 0, width: 500, height: 300 }, 320, view, 24)).toThrow(/cut off/);
	});
	it("throws when the pane lies outside the viewport or has no size", () => {
		expect(() => contentClip({ x: 900, y: 0, width: 500, height: 300 }, 100, view, 24)).toThrow(/outside/);
		expect(() => contentClip({ x: 0, y: 0, width: 0, height: 300 }, 100, view, 24)).toThrow(/no size/);
	});
});

describe("pngSize", () => {
	const png = (width: number, height: number): Buffer => {
		const chunk = (type: string, body: Buffer): Buffer => {
			const length = Buffer.alloc(4);
			length.writeUInt32BE(body.length);
			return Buffer.concat([length, Buffer.from(type, "ascii"), body, Buffer.alloc(4)]);
		};
		const ihdr = Buffer.alloc(13);
		ihdr.writeUInt32BE(width, 0);
		ihdr.writeUInt32BE(height, 4);
		ihdr[8] = 8;
		ihdr[9] = 2;
		const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
		return Buffer.concat([signature, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.alloc(1))), chunk("IEND", Buffer.alloc(0))]);
	};
	it("reads width and height from the IHDR chunk", () => {
		expect(pngSize(png(845, 395))).toEqual({ width: 845, height: 395 });
	});
	it("rejects what is not a PNG", () => {
		expect(() => pngSize(Buffer.from("not a png at all, not at all"))).toThrow(/Not a PNG/);
	});
});
