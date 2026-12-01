/**
 * Spec 010 T1.3 — pluginIdentity unit tests.
 *
 * The Documentation action row is the plugin's identity surface in the
 * declarative settings tab (SDD ADR-3): version + author in the desc, and a
 * click that opens the repository.
 *
 * HOUSE STYLE: tabs, double quotes, no default exports.
 */

import { describe, it, expect, vi } from "vitest";
import type { PluginManifest, Setting as ObsidianSetting, SettingGroup } from "obsidian";
import { Setting, type MockHTMLElement } from "../__mocks__/obsidian";
import { buildBrandHeaderRow, buildDocumentationRow, parseAuthorName, REPO_URL, TAGLINE } from "../../src/ui/pluginIdentity";

function makeManifest(overrides?: Partial<PluginManifest>): PluginManifest {
	return {
		id: "markdown-mason",
		name: "Markdown Mason",
		version: "1.2.3",
		minAppVersion: "1.13.1",
		description: "Test description.",
		author: "Marcus Breiden",
		isDesktopOnly: true,
		...overrides,
	};
}

const ROW_ELEMENT = {} as HTMLElement;

describe("REPO_URL", () => {
	it("points at the plugin repository over https", () => {
		expect(REPO_URL).toBe("https://github.com/MMoMM-org/obsidian-markdown-mason");
	});
});

describe("parseAuthorName", () => {
	it("returns a plain name unchanged", () => {
		expect(parseAuthorName("Marcus Breiden")).toBe("Marcus Breiden");
	});

	it("strips a trailing <email>", () => {
		expect(parseAuthorName("Marcus Breiden <marcus@example.com>")).toBe("Marcus Breiden");
	});

	it("trims surrounding whitespace", () => {
		expect(parseAuthorName("  Marcus Breiden  ")).toBe("Marcus Breiden");
	});

	it("returns an empty string for a missing author", () => {
		expect(parseAuthorName(undefined)).toBe("");
		expect(parseAuthorName("")).toBe("");
	});

	it("returns an empty string when only an email is given", () => {
		expect(parseAuthorName("<marcus@example.com>")).toBe("");
	});
});

describe("buildDocumentationRow — definition", () => {
	it("is named \"Documentation\"", () => {
		expect(buildDocumentationRow(makeManifest()).name).toBe("Documentation");
	});

	it("describes the plugin as \"<name> v<version> · <author>\"", () => {
		expect(buildDocumentationRow(makeManifest()).desc).toBe("Markdown Mason v1.2.3 · Marcus Breiden");
	});

	it("strips the author email from the desc", () => {
		const row = buildDocumentationRow(makeManifest({ author: "Marcus Breiden <marcus@example.com>" }));
		expect(row.desc).toBe("Markdown Mason v1.2.3 · Marcus Breiden");
	});

	it("omits the author segment and its separator when the author is missing", () => {
		const withoutAuthor = makeManifest() as Partial<PluginManifest>;
		delete withoutAuthor.author;
		expect(buildDocumentationRow(withoutAuthor as PluginManifest).desc).toBe("Markdown Mason v1.2.3");
		expect(buildDocumentationRow(makeManifest({ author: "   " })).desc).toBe("Markdown Mason v1.2.3");
	});

	it("is findable by the aliases \"help\" and \"version\"", () => {
		const aliases = buildDocumentationRow(makeManifest()).aliases ?? [];
		expect(aliases).toContain("help");
		expect(aliases).toContain("version");
	});

	it("is an action row: an action callback and no control", () => {
		const row = buildDocumentationRow(makeManifest());
		expect(typeof row.action).toBe("function");
		expect(row.control).toBeUndefined();
	});

	it("uses sentence case for its literal UI text", () => {
		const row = buildDocumentationRow(makeManifest());
		expect(row.name).toMatch(/^[A-Z][a-z]+$/);
		for (const alias of row.aliases ?? []) {
			expect(alias).toBe(alias.toLowerCase());
		}
	});
});

describe("buildDocumentationRow — action", () => {
	it("opens REPO_URL exactly once per click", () => {
		const openUrl = vi.fn();
		buildDocumentationRow(makeManifest(), openUrl).action(ROW_ELEMENT, 0);
		expect(openUrl).toHaveBeenCalledTimes(1);
		expect(openUrl).toHaveBeenCalledWith(REPO_URL);
	});

	it("does not open anything while the row is only being built", () => {
		const openUrl = vi.fn();
		buildDocumentationRow(makeManifest(), openUrl);
		expect(openUrl).not.toHaveBeenCalled();
	});

	it("never opens a manifest-supplied URL", () => {
		const openUrl = vi.fn();
		const manifest = makeManifest({ authorUrl: "https://evil.example", author: "https://evil.example" });
		buildDocumentationRow(manifest, openUrl).action(ROW_ELEMENT, 0);
		expect(openUrl).toHaveBeenCalledWith(REPO_URL);
	});
});

describe("buildDocumentationRow — hostile manifest strings", () => {
	it("keeps markup in the version and name as plain string text", () => {
		const row = buildDocumentationRow(makeManifest({
			name: "<b>Mason</b>",
			version: "<img src=x onerror=alert(1)>",
			author: "",
		}));
		expect(typeof row.desc).toBe("string");
		expect(row.desc).toBe("<b>Mason</b> v<img src=x onerror=alert(1)>");
	});

	it("keeps a hostile author as plain string text", () => {
		const row = buildDocumentationRow(makeManifest({ author: "\"><script>alert(1)</script>" }));
		expect(typeof row.desc).toBe("string");
		expect(row.desc).toContain("Markdown Mason v1.2.3 · ");
	});

	it("leaves the row name untouched by manifest content", () => {
		const row = buildDocumentationRow(makeManifest({ name: "<script>x</script>" }));
		expect(row.name).toBe("Documentation");
	});
});

// ---------------------------------------------------------------------------
// Brand header (#57) — the first row of the main settings page
// ---------------------------------------------------------------------------

/** Direct children of a mock element (its child list is private). */
function childrenOf(el: MockHTMLElement): MockHTMLElement[] {
	return (el as unknown as { _children: MockHTMLElement[] })._children;
}

/** Renders the header row into a mock Setting pre-filled the way Obsidian fills a render row. */
function renderHeader(manifest: PluginManifest): { setting: Setting; result: unknown } {
	const row = buildBrandHeaderRow(manifest);
	const setting = new Setting(null).setName(row.name).setDesc(row.desc as string);
	const result = row.render(setting as unknown as ObsidianSetting, {} as SettingGroup);
	return { setting, result };
}

describe("buildBrandHeaderRow — definition", () => {
	it("is a render row named after the plugin, with the tagline as desc", () => {
		const row = buildBrandHeaderRow(makeManifest());
		expect(row.name).toBe("Markdown Mason");
		expect(row.desc).toBe(TAGLINE);
		expect(TAGLINE).toBe("Solid formatting, block by block.");
		expect(typeof row.render).toBe("function");
	});

	it("is excluded from settings search (the Documentation row is the search target)", () => {
		const row = buildBrandHeaderRow(makeManifest());
		expect(row.searchable).toBe(false);
		expect(row.aliases).toBeUndefined();
	});
});

describe("buildBrandHeaderRow — render", () => {
	it("returns undefined, never a value Obsidian would call as cleanup", () => {
		expect(renderHeader(makeManifest()).result).toBeUndefined();
	});

	it("marks the row as the brand header", () => {
		expect(renderHeader(makeManifest()).setting.settingEl._hasClass("mason-settings-header")).toBe(true);
	});

	it("appends version, author and a Documentation link after the plugin name", () => {
		const { setting } = renderHeader(makeManifest({ author: "Marcus Breiden <m@example.com>" }));
		expect(setting.nameEl._text).toBe("Markdown Mason");
		const parts = childrenOf(setting.nameEl).map((child) => child._text);
		expect(parts).toEqual(["v1.2.3", "·", "Marcus Breiden", "·", "Documentation"]);
	});

	it("links Documentation to the repository in a new browser context", () => {
		const { setting } = renderHeader(makeManifest());
		const link = childrenOf(setting.nameEl).find((child) => child.tagName === "a");
		expect(link?._text).toBe("Documentation");
		expect(link?._attr("href")).toBe(REPO_URL);
		expect(link?._attr("target")).toBe("_blank");
		expect(link?._attr("rel")).toBe("noopener noreferrer");
	});

	it("drops the author part when the manifest has no author", () => {
		const { setting } = renderHeader(makeManifest({ author: "" }));
		expect(childrenOf(setting.nameEl).map((child) => child._text)).toEqual(["v1.2.3", "·", "Documentation"]);
	});

	it("keeps manifest strings as plain text, never markup", () => {
		const { setting } = renderHeader(makeManifest({ version: "<b>9</b>", author: "<img src=x onerror=alert(1)>" }));
		const parts = childrenOf(setting.nameEl);
		expect(parts[0]?._text).toBe("v<b>9</b>");
		expect(parts.every((child) => child.tagName === "span" || child.tagName === "a")).toBe(true);
	});
});
