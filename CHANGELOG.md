# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/). Before 1.0, a minor version may change the markup.

## [Unreleased]

## [0.1.0] - 2026-12-07

### Added

- Present mode for a post: direct-child `<section>` elements are slides, or the post is split at each `<h2>`.
- Title slide from the content before the first slide.
- Steps with `data-step`, plus `class="fragment"` and `data-fragment-index` as aliases.
- Speaker notes in `<aside class="notes">`, a notes overlay and a speaker window with a timer and the next slide.
- `data-only="post"` and `data-only="slides"`, `data-noadvance`, `data-play`.
- Keyboard, click, swipe and tap navigation, full screen, an overview grid and `#slide-N` links.
- Print with one slide per page (P key or `?print`).
- Text that does not fit the stage is shrunk, with a console warning.
- `postdeck.validate()` and `?postdeck=validate` with problem codes PD001 to PD010.
- Events `postdeck:enter`, `postdeck:exit`, `postdeck:change` and `postdeck:play`.
- Classic script and ESM builds, TypeScript types, and an audio clip plugin.

[Unreleased]: https://github.com/OWNER/postdeck/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/OWNER/postdeck/releases/tag/v0.1.0
