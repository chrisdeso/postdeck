# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/); before 1.0, a minor version may change the markup.

## [Unreleased]

### Changed

- On an upright screen the stage takes the screen's shape (720 px wide by default), so text reflows at about twice the size instead of showing a small 16:9 slide. The "Turn sideways" hint is gone. Print and the speaker view stay 16:9.
- The grid shrinks every slide to fit, not only the current one.
- The toolbar sits at the bottom right, in the slide's bottom padding, and moves to the top right while the notes are open.
- A sends `postdeck:play` to the last revealed `[data-play]` on the slide, and to the last audio or video only if there is none. Before, an `<audio>` inside a `[data-play]` wrapper took the event.
- After `postdeck:play`, postdeck plays or pauses the target's audio or video (the target, or the last one inside it), unless a listener called `preventDefault()` or already played or paused it. Before, a listener that played the audio without `preventDefault()` had it paused again at once.
- llms.txt covers the clip plugin, the reveal.js mapping, slide length and the upright stage.

### Added

- `dist/postdeck-clip.min.css`, so the plugin files follow the core's names.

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
