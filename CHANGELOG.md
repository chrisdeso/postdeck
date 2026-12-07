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
- Section mode needs two or more direct-child sections, or one and no `<h2>`. Footnote sections (`.footnotes`, `data-footnotes`, `role="doc-endnotes"`) and `hidden` sections are never slides. Before, a Markdown post with a footnotes section became a title slide holding the whole post.
- Shrink-to-fit zooms the slide's content, so text sized in rem or px shrinks too.
- With a gradient or image page background, slides are white or near-black, whichever contrasts with the text colour. Before, they were white under light text.
- `postdeck:enter` fires before the first `postdeck:change` and has the same detail.
- On stop, focus goes to the Present button only if presenting started there; otherwise to the current slide's heading.
- The full screen button keeps the label "Full screen" and reports its state with `aria-pressed`. The toolbar is `role="group"`.
- PD007 also reports `class="fragment"`.
- Calling `init()` again with another root, or after the old root left the page, moves postdeck to the new root.

### Fixed

- While presenting, the post's ancestors lose transforms (including `translate`, `scale`, `rotate`), filters, `backdrop-filter`, `perspective`, `clip-path`, `mask`, opacity, zoom, `contain`, `content-visibility`, `will-change` and their stacking, so a theme can no longer move the slide off screen, clip, dim or cover it.
- Page CSS for `button`, `svg` and `:focus` no longer restyles the toolbar or hides its focus ring.
- Speaker notes stay hidden in a `[data-postdeck]` post when the script does not load.
- The speaker window works again after the deck reloads, and a second deck takes it over cleanly.
- The h2 split moves nodes with `moveBefore()` where the browser has it, so iframes and media keep their state.
- Caps Lock no longer turns F (full screen) into Shift+F (stop). Letter keys work on non-Latin keyboard layouts. Shift+F no longer starts presenting from an input inside a shadow root.
- Arrow keys go to a focused slider or video, and a swipe that starts on a form field, slider or media does not change slides.
- The grid scrolls by touch, and slides allow pinch zoom.
- The toolbar and slide counter stay in order on right-to-left pages.
- `go(i, step)` clamps the step. `validate()` keeps the scroll position and fires no events. The URL is updated only on a new slide. Stopping restores the page's own hash. Printing restores `loading="lazy"`. `?print-view` no longer opens the print dialog.
- The speaker window has the page's `lang`. The first slide announcement is no longer lost.
- Clip plugin: one animation loop per clip, a focus ring that shows on light and dark spectrograms, and each button is described by its caption.

### Removed

- The reveal.js aliases `class="fragment"`, `data-fragment-index` and the `.reveal > .slides` root. Use `data-step` and `data-postdeck`; the README has the mapping.
- Validator codes PD008 (fragment alias) and PD009 (transformed ancestor). The codes will not be reused.

### Added

- `dist/postdeck-clip.min.css`, so the plugin files follow the core's names.
- Regression tests for footnotes, hostile themes, transformed ancestors, rem text, Caps Lock, shadow DOM inputs, right-to-left pages, iframes in the h2 split and the speaker window after a reload.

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
