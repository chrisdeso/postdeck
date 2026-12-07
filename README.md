# postdeck

Present a blog post as slides, from the same page and the same HTML.

![Clicking Present on the BirdCLEF post, stepping through three slides, and Esc back to the post](docs/media/post-to-slides.gif)

Readers see the post as usual. The Present button, or Shift+F, shows it one slide at a time (16:9, or a taller stage on an upright screen), with step reveals, speaker notes and print to PDF. If the script fails to load, the page is still the post. The recordings are from two talks that use postdeck: the [BirdCLEF post](https://chrisdeso.com/blog/2026/12/listening-to-the-pantanal/) and the [rtpscope talk](https://chrisdeso.com/rtpscope/talk/).

## Getting started

1. Add two lines to the page's `<head>`:

   ```html
   <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/postdeck@0.1.0/dist/postdeck.min.css">
   <script defer src="https://cdn.jsdelivr.net/npm/postdeck@0.1.0/dist/postdeck.min.js"></script>
   ```

2. Put `data-postdeck` on the element that holds the post, usually its `<article>`.
3. Open the page and click Present under the title, or press Shift+F.

Save this as a `.html` file and open it:

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Notes on caching</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/postdeck@0.1.0/dist/postdeck.min.css">
<script defer src="https://cdn.jsdelivr.net/npm/postdeck@0.1.0/dist/postdeck.min.js"></script>

<article data-postdeck>
  <h1>Notes on caching</h1>
  <p>The heading and this paragraph make the title slide.</p>

  <section>
    <h2>Benefits of a cache</h2>
    <ul>
      <li>Fewer round trips</li>
      <li data-step>Less load on the database</li>
    </ul>
    <aside class="notes">Mention last week's hit rate.</aside>
  </section>

  <section>
    <h2>When to invalidate</h2>
    <p>Invalidate on write, or set a short expiry.</p>
  </section>
</article>
```

- Markdown posts: no `<section>` tags needed. Each `<h2>` starts a slide.
- Step reveals: an element with `data-step` stays hidden until the next click.
- Speaker notes: `<aside class="notes">` inside a slide. Press N or S while presenting to see them.
- Check the markup: open the page with `?postdeck=validate` and read the browser console, or run `postdeck.validate()`. An empty array means no problems.
- Jekyll, Hugo, Eleventy, Astro: put the two lines in the post layout's `<head>`, and `data-postdeck` on the element around the post body (`{{ content }}` in Jekyll and Eleventy, `{{ .Content }}` in Hugo, `<slot />` in Astro).
- npm: `npm install postdeck`, then `import postdeck from "postdeck"`, `import "postdeck/css"` and `postdeck.init()`.
- With an AI: give it [llms.txt](llms.txt) and your post, and ask "Add postdeck to this post as llms.txt describes, then run postdeck.validate() and fix what it reports."

More pages in [examples/](examples/). 16.7 KB of minified JavaScript (7.3 KB gzip) and 5.7 KB of CSS (1.9 KB gzip), no dependencies.

## Markup

- Root: the element with `data-postdeck`, else the page's only `<article>`, else `<main>`.
- Slides: each direct-child `<section>`, if the root has two or more (or one and no `<h2>`). Otherwise each `<h2>` starts a slide. Footnote and `hidden` sections are never slides.
- `data-step="2"` sets the step order; equal numbers appear together.
- Notes stay hidden in the post, also when the script does not load.
- `data-only="post"` or `data-only="slides"` shows an element in one view only. A `data-only="post"` section is not a slide.
- `data-noadvance`: clicks inside do not advance. Links, buttons and form fields already work this way.
- `data-play`: A plays or pauses the media inside it, after a cancelable `postdeck:play` event. Without it, A uses the slide's last audio or video.

Porting from reveal.js: [llms.txt](llms.txt) maps its markup to postdeck's, and the validator reports leftovers as PD007.

![An rtpscope slide: a click reveals a step, N shows the notes under the slide](docs/media/steps-and-notes.gif)

## Options

Attributes on the root:

- `data-postdeck-size="1600x900"`: stage size in CSS pixels (default `1280x720`). On an upright screen the stage is this height wide and takes the screen's shape.
- `data-postdeck-split="h3"`: the tag that starts a slide.
- `data-postdeck-button="none"`: no Present button. On another element, the button goes inside it.
- `data-postdeck-fit="off"`: do not shrink content that overflows the stage.
- `data-postdeck-keys="off"`: no Shift+F.
- `data-postdeck-notes="post"`: show the notes in the post too.
- `data-postdeck-debug`: run the validator on load.

<img src="docs/media/phone.gif" width="280" alt="BirdCLEF slides on an upright phone, reflowed to the portrait screen">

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

![The speaker window: notes, a timer and the next slide](docs/media/speaker-window.gif)

## JavaScript

`window.postdeck` (also the npm default export) has `start(i)`, `stop()`, `next()`, `prev()`, `go(i, step)`, `print()`, `validate()` and `init(root)`, and read-only `version`, `index`, `step`, `presenting` and `slides`, counting from 0. The root fires bubbling `postdeck:enter` and `postdeck:change` events (`detail: {index, step, slide}`) and `postdeck:exit` (`{index}`). With client-side navigation, call `init()` after each page change.

`validate()` returns `[{code, level, message, fix, element}]` and logs each problem with a `Fix:` line; [llms.txt](llms.txt) lists the codes. A plain page load logs at most one `console.debug` line.

An optional plugin draws an audio player over a spectrogram image: see the Plugins section of [llms.txt](llms.txt) and [examples/birdclef.html](examples/birdclef.html). With a bundler, import `postdeck/clip` and `postdeck/clip.css` in browser code only, since it sets itself up on import.

![The BirdCLEF post printed to PDF](docs/media/print.png)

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

## AI benchmark

Given only [llms.txt](llms.txt) (under 6 KB), Claude Haiku, Sonnet and Opus built a working page for the task in 76 of 78 runs; with no docs, in 0 of 18. Tasks, outputs, the scorer, runtime timings and before-and-after numbers for the two talks are in [bench/](bench/README.md).

## License

MIT. The audio and images in `examples/assets` are CC BY-NC-SA 4.0 and not covered by MIT; see [CREDITS.txt](examples/assets/CREDITS.txt).
