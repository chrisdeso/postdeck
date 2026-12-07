# postdeck reference

Details beyond [Getting started](../README.md#getting-started). The same spec, condensed for AI assistants, is in [llms.txt](../llms.txt).

## Markup

- Root: the element with `data-postdeck`, else the page's only `<article>`, else `<main>`.
- Slides: each direct-child `<section>`, if the root has two or more (or one and no `<h2>`). Otherwise each `<h2>` starts a slide. Footnote and `hidden` sections are never slides.
- `data-step="2"` sets the step order; equal numbers appear together.
- Notes stay hidden in the post, also when the script does not load.
- `data-only="post"` or `data-only="slides"` shows an element in one view only. A `data-only="post"` section is not a slide.
- `data-noadvance`: clicks inside do not advance. Links, buttons and form fields already work this way.
- `data-play`: A plays or pauses the media inside it, after a cancelable `postdeck:play` event. Without it, A uses the slide's last audio or video.

Porting from reveal.js: [llms.txt](../llms.txt) maps its markup to postdeck's, and the validator reports leftovers as PD007.

## Options

Attributes on the root:

- `data-postdeck-size="1600x900"`: stage size in CSS pixels (default `1280x720`). On an upright screen the stage is this height wide and takes the screen's shape.
- `data-postdeck-split="h3"`: the tag that starts a slide.
- `data-postdeck-button="none"`: no Present button. On another element, the button goes inside it.
- `data-postdeck-fit="off"`: do not shrink content that overflows the stage.
- `data-postdeck-keys="off"`: no Shift+F.
- `data-postdeck-notes="post"`: show the notes in the post too.
- `data-postdeck-debug`: run the validator on load.

Slides use the blog's fonts and the nearest opaque background colour around the post (white or near-black over a gradient or image). To change them, set `--pd-bg`, `--pd-fg`, `--pd-stage` (around the stage), `--pd-accent`, `--pd-font`, `--pd-font-size` (26px, which `em` follows and `rem` does not) or `--pd-pad` on the post or `:root`. Content that does not fit is zoomed down to half size.

postdeck CSS is in `@layer postdeck`, so page rules override it, except the `!important` stage, toolbar and focus ring. While presenting, the post's ancestors lose transforms, filters, clipping, opacity and zoom, `<html>` has `data-pd-mode="present"`, and the current slide has class `pd-cur`.

## Keys

| Key | Action |
|---|---|
| Shift+F | Start presenting (outside form fields), or stop |
| Right, Down, Space, Page Down | Next step or slide |
| Left, Up, Page Up | Previous step or slide |
| Home, End | First or last slide |
| F | Full screen |
| N | Notes under the slide |
| S | Speaker window with notes, a timer and the next slide |
| G or O | All slides as a grid |
| P | Print, one slide per page |
| A | Play or pause media on the slide |
| Esc | Close the grid or notes, then stop presenting |

Letter keys other than Shift+F work only while presenting, on any keyboard layout. Arrow keys go to a focused slider or video. A click advances; on touch, swipe or tap the left third to go back. `post.html#slide-3` opens at slide 3, `?print` opens the print dialog.

## JavaScript

`window.postdeck` (also the npm default export) has `start(i)`, `stop()`, `next()`, `prev()`, `go(i, step)`, `print()`, `validate()` and `init(root)`, and read-only `version`, `index`, `step`, `presenting` and `slides`, counting from 0. The root fires bubbling `postdeck:enter` and `postdeck:change` events (`detail: {index, step, slide}`) and `postdeck:exit` (`{index}`). With client-side navigation, call `init()` after each page change.

`validate()` returns `[{code, level, message, fix, element}]` and logs each problem with a `Fix:` line; [llms.txt](../llms.txt) lists the codes. A plain page load logs at most one `console.debug` line.

An optional plugin draws an audio player over a spectrogram image: see the Plugins section of [llms.txt](../llms.txt) and [examples/birdclef.html](../examples/birdclef.html). With a bundler, import `@chrisdeso/postdeck/clip` and `@chrisdeso/postdeck/clip.css` in browser code only, since it sets itself up on import.

## Accessibility

In the post, postdeck adds one button. While presenting, the rest of the page is `inert`, hidden slides and steps are hidden from screen readers, and a live region announces "Slide 3 of 12: heading". Focus moves to the slides on start, and back to the Present button or the slide's heading on stop. Toolbar buttons are 44px and labelled. Nothing animates.

## Browser support

Current Chrome, Edge, Firefox and Safari. Tests run in Chromium, Firefox and mobile Chromium.

## Known limitations

- A comments or related-posts `<section>` inside an h2-split post makes it one title slide (PD011). Mark it `data-only="post"` or move it out of the root.
- Without `moveBefore()`, iframes and media in an h2-split post reload when presenting starts and stops. Use `<section>` slides for embeds.
- `oklch()`, `lab()` and `color()` page backgrounds are read through a canvas, which resistFingerprinting or Brave can block or randomise. Set `--pd-bg`.
- A section's own `background` is overridden. Set `--pd-bg` on the section.
- A slide is a flex column, so `display: grid` on a `<section>` is overridden. Put the columns in a child element.
- After presenting from the Present button, focus returns to it, so the next Tab scrolls to the top. Shift+F or a `#slide-N` link leaves focus on the slide.
- A cookie banner or chat widget added while presenting can sit above the slide. Close it.
- On a touch screen near 16:9, the toolbar stays at 60% opacity over about 24 px at the slide's bottom right. Leave room under the last line.
- On an upright screen the grid shows one slide per row.
- In dark mode with default colours, the slide edge barely shows against the stage. Set `--pd-stage`.
- The speaker window is a popup. Its next-slide preview has no iframes, audio or video, and is not shrunk to fit.
- Controls and announcements are in English only.
- iPhone Safari cannot show a page full screen, so the full-screen button is hidden there.
- Safari may ignore the print page size. Choose landscape paper in the print dialog.
- The test suite has not run in WebKit yet.

## Compared with reveal.js

reveal.js is the better choice for a deck written as a deck. postdeck is for a post you also want to present. W3C's [b6+](https://www.w3.org/Talks/Tools/b6plus/) had this idea first; postdeck packages it for blogs.
