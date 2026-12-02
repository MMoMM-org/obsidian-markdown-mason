import type { PluginManifest, Setting, SettingDefinitionAction, SettingDefinitionRender } from "obsidian";

// ---------------------------------------------------------------------------
// pluginIdentity — who the plugin is, as shown in the settings tab
//
// Two surfaces: the brand header, the first row of the main page (#57), and
// the "Documentation" action row that closes Advanced (spec 010, ADR-3). The
// header is left out of settings search; the Documentation row is what search
// finds for "help" or "version".
//
// COMMUNITY COMPLIANCE
// - Manifest strings are only ever concatenated into a plain-string desc —
//   never parsed as HTML or turned into a fragment.
// - All literal UI text follows SENTENCE CASE.
// ---------------------------------------------------------------------------

/** Repository URL the Documentation link opens. */
export const REPO_URL = "https://github.com/MMoMM-org/obsidian-markdown-mason";

/** One-sentence tagline under the header's identity line (same as the README's). */
export const TAGLINE = "Solid formatting, block by block.";

const DESC_SEPARATOR = " · ";

/**
 * Parse Obsidian's "Full Name <email>" convention.
 * Returns the part before "<", trimmed; empty when there is no author.
 */
export function parseAuthorName(author: string | undefined): string {
	if (author === undefined) return "";
	const bracketIdx = author.indexOf("<");
	const name = bracketIdx === -1 ? author : author.slice(0, bracketIdx);
	return name.trim();
}

function openInBrowser(url: string): void {
	window.open(url, "_blank", "noopener,noreferrer");
}

/**
 * Build the "Documentation" action row: desc "<name> v<version> · <author>",
 * clicking it opens the repository.
 *
 * @param openUrl test seam; defaults to opening the URL in the browser.
 */
export function buildDocumentationRow(
	manifest: PluginManifest,
	openUrl: (url: string) => void = openInBrowser,
): SettingDefinitionAction {
	const identity = [`${manifest.name} v${manifest.version}`, parseAuthorName(manifest.author)];
	return {
		name: "Documentation",
		desc: identity.filter((part) => part !== "").join(DESC_SEPARATOR),
		aliases: ["help", "version"],
		action: () => openUrl(REPO_URL),
	};
}

/**
 * Build the brand header: the first row of the main settings page.
 * Obsidian fills the row with `name` (the plugin name) and `desc` (the
 * tagline); render appends "v<version> · <author> · Documentation", the last
 * a link to the repository. Not searchable, no aliases.
 */
export function buildBrandHeaderRow(manifest: PluginManifest): SettingDefinitionRender {
	return {
		name: manifest.name,
		desc: TAGLINE,
		searchable: false,
		render: (setting: Setting) => {
			renderBrandHeader(setting, manifest);
		},
	};
}

/** Returns nothing on purpose: a render result other than a function or undefined breaks Obsidian 1.13 on page switch. */
function renderBrandHeader(setting: Setting, manifest: PluginManifest): void {
	setting.settingEl.addClass("mason-settings-header");
	const nameEl = setting.nameEl;
	nameEl.createSpan({ text: `v${manifest.version}`, cls: "mason-settings-header-version" });
	const author = parseAuthorName(manifest.author);
	if (author !== "") {
		nameEl.createSpan({ text: "·", cls: "mason-settings-header-sep" });
		nameEl.createSpan({ text: author, cls: "mason-settings-header-author" });
	}
	nameEl.createSpan({ text: "·", cls: "mason-settings-header-sep" });
	nameEl.createEl("a", {
		text: "Documentation",
		cls: "mason-settings-header-link",
		attr: { href: REPO_URL, target: "_blank", rel: "noopener noreferrer" },
	});
}
