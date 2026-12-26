## [0.12.0](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.11.1...0.12.0) (2026-12-26)

### Features

* **catalog:** ship the Backtick code tokens script and Perplexity v5 ([#112](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/112)) ([acb0664](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/acb06643af1f4ddb7b0ded8d0e63c3cf0e430e77)), references [MMoMM-org/markdown-mason-scripts#8](https://github.com/MMoMM-org/markdown-mason-scripts/issues/8) [#111](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/111)

## [0.11.1](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.11.0...0.11.1) (2026-12-20)

### Bug Fixes

* **deps:** indent the codeql-action group under the actions entry ([#103](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/103)) ([24f86d4](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/24f86d428e520508322898eeac02abcbe8471990))

## [0.11.0](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.10.0...0.11.0) (2026-12-02)

### Features

* **settings:** brand header and brick-wall sidebar icon ([#64](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/64)) ([756b555](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/756b55518af6ef4ae719eb06fddd5bdaec8abd5c)), closes [#57](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/57)

## [0.10.0](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.9.4...0.10.0) (2026-12-01)

### Features

* **settings:** settings search finds every option and script (spec 010) ([#60](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/60)) ([737ac57](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/737ac570ae558d898d51dc372d31cd8c671c50a8))

## [0.9.4](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.9.3...0.9.4) (2026-11-21)

### Bug Fixes

* **scripts:** drop dead FsScriptLoader so main.js no longer imports node:fs ([d41483f](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/d41483ffc7a9dd0f4e37f17488750342e5ff1218))

## [0.9.3](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.9.2...0.9.3) (2026-11-21)

### Bug Fixes

* **release:** commit the catalog pin so releases rebuild reproducibly ([f98c0f6](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/f98c0f67aa8d9a58219514cc349e22d83fc442f3))

## [0.9.2](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.9.1...0.9.2) (2026-09-07)

### Bug Fixes

* **ui:** show fix bullets in the update splash, not features only ([e20a742](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/e20a742323be103e7e3b6ab4c02db9d22c1d2636))

## [0.9.1](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.9.0...0.9.1) (2026-09-07)

### Bug Fixes

* **reflow:** keep list nesting instead of flattening every item to level 0 ([812773f](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/812773f0af5fe17bfa1405fed8ee067c938074d6))

## [0.9.0](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.8.1...0.9.0) (2026-09-02)

### Features

* **paste:** fit pasted content to the cursor's list context ([1bf6097](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/1bf6097eecb57c997bbcfb495cb07780e1f2bffc))
* **ui:** show release notes in the update splash ([201121e](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/201121e8b0118976f449e7e559669b2dd116c7d2))

### Bug Fixes

* **paste:** collapse an accidental double space after the caret's marker ([c031564](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/c0315644dc9759deb8b6f3ac1205559e729c9cf6))

## [0.8.1](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.8.0...0.8.1) (2026-08-31)

### Bug Fixes

* **scripts:** pass local id to removeCommand so script commands actually unregister ([#35](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/35)) ([3bfde5a](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/3bfde5ab862b1b07256647b494b232a324395346)), closes [#25](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/25)

## [0.8.0](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.7.1...0.8.0) (2026-07-23)

### Features

* **cleanup:** box-drawing table → Markdown table transform (spec 007) ([#26](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/26)) ([de33b9c](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/de33b9cb807ab396b1a4aa63e4f8416b7e238751))

## [0.7.1](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.7.0...0.7.1) (2026-07-13)

### Bug Fixes

* **lint:** clear scorecard warnings and wire obsidianmd ruleset for local hub parity ([#24](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/24)) ([6e871f6](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/6e871f631c392d99986fa5f12485d871d5fe2a43))

## [0.7.0](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.6.2...0.7.0) (2026-07-09)

### Features

* **cleanup:** add reflow transform for OCR/slide text (spec 006) ([#23](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/23)) ([94cdb72](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/94cdb72d91753b07f3af110361c9287b20daaa4e))

## [0.6.2](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.6.1...0.6.2) (2026-07-01)

### Bug Fixes

* **release:** conventionalcommits preset so semantic-release keeps ! commits ([#22](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/22)) ([a21e899](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/a21e8990009f9e08ce51a8a91d470b21734928bf))

## [0.6.1](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.6.0...0.6.1) (2026-06-30)


### Bug Fixes

* **release:** drop spurious issue links from 0.6.0 changelog ([#21](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/21)) ([86431e9](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/86431e9f79d89cad4870814ba7be19fb96b00765))

# [0.6.0](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.5.0...0.6.0) (2026-06-30)


### Features

* paste command UX — Paste and format, Paste and run scripts, settings marker + logging [spec 005] ([#20](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/20)) ([cb5b194](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/cb5b1943fdfc2a44cbcb73e573c0624d2c035a89))

# [0.5.0](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.4.0...0.5.0) (2026-06-29)


### Features

* text format transforms — six markdown-aware cleanup/list transforms [spec 004] ([#19](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/19)) ([438e4eb](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/438e4eb66e2e60b163c74fb6b3c545c60b972a70))

# [0.4.0](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.3.0...0.4.0) (2026-06-28)


### Features

* configurable Format selection recipe (5 per-step toggles) [spec 003] ([#17](https://github.com/MMoMM-org/obsidian-markdown-mason/issues/17)) ([9acc818](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/9acc818057e67ea64ecfec28b5757ce42c89dedb))

# [0.3.0](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.2.0...0.3.0) (2026-06-28)


### Bug Fixes

* **scripts:** wire live catalog and log catalog fetch failures ([ad888eb](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/ad888eb20515493c41f8b66d4d21b399da8ead30))


### Features

* **catalog:** inject RAW_BASE/PINNED_REF at build time and auto-pin on release ([bef667c](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/bef667cce3e1c8bac94c7c855e4b23a68d873c4e))

# [0.2.0](https://github.com/MMoMM-org/obsidian-markdown-mason/compare/0.1.1...0.2.0) (2026-06-26)


### Features

* **footnotes:** Resources section at any heading level ([7dffab4](https://github.com/MMoMM-org/obsidian-markdown-mason/commit/7dffab47ddc76420014bb9dd866102c97562f733))

# Changelog

All notable changes to this project are documented here. From 0.2.0 onward this
file is maintained automatically by [semantic-release](https://semantic-release.gitbook.io/)
from the Conventional Commit history; entries below 0.2.0 were recorded manually.

## 0.1.1 (2026-06-26)

### Fixes

- Clear the Obsidian community scorecard for the published build: resolve the
  `no-unsupported-api` failure (retype the command host so `.settings` no longer
  depends on the Obsidian 1.13.0 / Catalyst-beta `Plugin.settings` slot; set
  `minAppVersion` to 1.7.2 for `removeCommand`), attest `styles.css` alongside
  `main.js`, replace the `builtin-modules` package with Node's native
  `module.builtinModules`, and clear the type-assertion / unsafe-assignment /
  misused-promise lint warnings. Disclose filesystem and clipboard access in the
  README.

## 0.1.0 (2026-06-25)

- Initial release: heading cascade, footnote renumbering and dedup, and the
  consent-gated runnable script library.
