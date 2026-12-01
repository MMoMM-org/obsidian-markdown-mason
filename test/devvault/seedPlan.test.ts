// seedPlan.test.ts — pure planning and arg parsing of `npm run vault:seed`.
import { describe, it, expect } from "vitest";
import { parseSeedArgs, planSeed, seedSummary } from "./seedPlan";

const files = { "mason/a.md": "a", "mason/b.md": "b" };

describe("parseSeedArgs", () => {
	it("defaults to no flags", () => {
		expect(parseSeedArgs([])).toEqual({ force: false, dryRun: false, help: false });
	});
	it("parses --force, --dry-run, --help and ignores a bare --", () => {
		expect(parseSeedArgs(["--", "--force", "--dry-run", "-h"])).toEqual({ force: true, dryRun: true, help: true });
	});
	it("rejects unknown options with the usage text", () => {
		expect(() => parseSeedArgs(["--nope"])).toThrow(/Unknown option --nope[\s\S]*Usage/);
	});
});

describe("planSeed", () => {
	it("writes what is missing", () => {
		expect(planSeed(files, new Set(), { force: false }).map((s) => s.action)).toEqual(["write", "write"]);
	});
	it("keeps existing files without --force", () => {
		const plan = planSeed(files, new Set(["mason/a.md"]), { force: false });
		expect(plan[0]).toEqual({ path: "mason/a.md", action: "keep", reason: "exists" });
		expect(plan[1]?.action).toBe("write");
	});
	it("overwrites existing seed files with --force", () => {
		expect(planSeed(files, new Set(["mason/a.md"]), { force: true })[0]?.action).toBe("overwrite");
	});
});

describe("seedSummary", () => {
	it("counts actions, in dry-run wording when asked", () => {
		const plan = planSeed(files, new Set(["mason/a.md"]), { force: false });
		expect(seedSummary(plan, false)).toBe("1 written, 0 overwritten, 1 kept");
		expect(seedSummary(plan, true)).toBe("dry run: 1 to write, 0 to overwrite, 1 kept");
	});
});
