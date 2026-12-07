# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/); before 1.0, a minor version may change the markup.

## [Unreleased]

## [0.1.0] - 2026-12-07

First release.

### Added

- Present mode: each direct-child `<section>` of the post is a slide, or the post is split at each `<h2>`.
- Title slide from the content before the first slide.
- Steps with `data-step`, with `class="fragment"` and `data-fragment-index` as aliases.
- Speaker notes in `<aside class="notes">`, shown under the slide (N) or in a speaker window with a timer and the next slide (S).
- `data-only="post"`, `data-only="slides"`, `data-noadvance` and `data-play`.
- Keyboard, click, swipe and tap navigation, full screen, a grid of all slides and `#slide-N` links.
- Print with one slide per page, from the P key or `?print`.
- Text that overflows the stage is shrunk to fit, with a console warning.
- `postdeck.validate()` and `?postdeck=validate`, with problem codes PD001 to PD010.
- Events `postdeck:enter`, `postdeck:exit`, `postdeck:change` and `postdeck:play`.
- Script and ES module builds, TypeScript types and an audio clip plugin.

[Unreleased]: https://github.com/chrisdeso/postdeck/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/chrisdeso/postdeck/releases/tag/v0.1.0
