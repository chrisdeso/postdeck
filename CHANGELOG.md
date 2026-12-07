# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/); before 1.0, a minor version may change the markup.

## 0.1.0 - 2026-12-07

First release.

### Added

- Present mode: each direct-child `<section>` of the post is a slide, or the post is split at each `<h2>`. Section mode needs two or more direct-child sections, or one and no `<h2>`. Footnote sections (`.footnotes`, `data-footnotes`, `role="doc-endnotes"`) and `hidden` sections are never slides.
- Title slide from the content before the first slide.
- On an upright screen the stage takes the screen's shape (720 px wide by default), so text reflows at about twice the size of a scaled 16:9 slide. Print and the speaker window stay 16:9.
- Steps with `data-step`.
- Speaker notes in `<aside class="notes">`, shown under the slide (N) or in a speaker window with a timer and the next slide (S). Notes stay hidden in a `[data-postdeck]` post when the script does not load. `data-postdeck-notes="post"` on the root also shows them in the post. The speaker window's next-slide preview uses the deck's `data-postdeck-size`.
- `data-only="post"`, `data-only="slides"`, `data-noadvance` and `data-play`. A sends a cancelable `postdeck:play` to the last revealed `[data-play]` on the slide, else to the last audio or video, then plays or pauses it unless a listener handled it.
- Keyboard, click, swipe and tap navigation, full screen, a grid of all slides and `#slide-N` links. Letter keys follow Shift, not Caps Lock, and work on non-Latin keyboard layouts.
- A toolbar at the bottom right, in the slide's bottom padding, that moves to the top right while the notes are open. It stays in order on right-to-left pages.
- Print with one slide per page, from the P key or `?print`.
- Content that does not fit the stage is zoomed down to half size, whatever units its text uses.
- Slide text size (`--pd-font-size`) is set on the slide, not on `<html>`, so `rem` sizes in the page's CSS stay the same while presenting. `--pd-accent` set on the post also reaches the toolbar and progress bar.
- Slides use the nearest opaque background colour around the post. `rgb()` colours are read directly, so blocked canvas readback does not change them. With a gradient or image background, they are white or near-black, whichever contrasts with the text.
- While presenting, the post's ancestors lose transforms, filters, clipping, opacity, zoom and stacking, so a theme cannot move, clip, dim or cover the slide. Page CSS for `button`, `svg` and `:focus` does not restyle the toolbar.
- The h2 split moves nodes with `moveBefore()` where the browser has it, so iframes and media keep their state.
- `postdeck.validate()` and `?postdeck=validate`, with problem codes PD001 to PD007, PD010 and PD011 (an `<h2>` outside the `<section>` slides, for example when a comments section switches an h2 post to section mode). A plain page load logs one `console.debug` line at most.
- Events `postdeck:enter`, `postdeck:exit`, `postdeck:change` and `postdeck:play`.
- `init()` again with another root, or after the old root left the page, moves postdeck to the new root.
- Script and ES module builds, TypeScript types, and an audio clip plugin (`dist/postdeck-clip.min.js` and `dist/postdeck-clip.min.css`).

[Repository](https://github.com/chrisdeso/postdeck)
