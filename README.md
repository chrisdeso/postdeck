# postdeck

Present a blog post as slides, from the same page and the same HTML.

![The BirdCLEF post: Present is clicked, three slides advance with a step reveal, and Esc returns to the post](docs/media/post-to-slides.gif)

Readers see the post as usual. The Present button, or Shift+F, shows it one slide at a time (16:9, or a taller stage on an upright screen), with step reveals, speaker notes and print to PDF. If the script fails to load, the page is still the post.

postdeck was extracted from the slide code of two real talks, the [BirdCLEF post](https://chrisdeso.com/blog/2026/12/listening-to-the-pantanal/) and the [rtpscope talk](https://chrisdeso.com/rtpscope/talk/), and both are being moved to postdeck. The recordings in this README are from the postdeck versions.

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
    <h2>Why cache</h2>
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
- With an AI: give it [llms.txt](llms.txt) and your post, and ask "Add postdeck to this post as llms.txt describes, then run postdeck.validate() and fix what it reports." A longer prompt is in [Use with an AI](#use-with-an-ai).

More pages in [examples/](examples/). 16.7 KB of minified JavaScript (7.3 KB gzip) and 5.7 KB of CSS (1.9 KB gzip), no dependencies.

## Markup

| Markup | Effect |
|---|---|
| `data-postdeck` | The element that holds the post. Without it, postdeck uses the page's only `<article>`, else `<main>`. |
| `<section>`, direct child of the root | One slide, when the root has two or more sections, or one and no `<h2>`. Otherwise each `<h2>` starts a slide. Footnote sections (`.footnotes`, `data-footnotes`, `role="doc-endnotes"`) and `hidden` sections are never slides. |
| Content before the first slide | The title slide. |
| `data-step` | Hidden until the next click. `data-step="2"` sets the order; equal numbers appear together. |
| `<aside class="notes">` | Speaker notes. Hidden on the slide, and in the post (also when the script does not load) unless the root has `data-postdeck-notes="post"`. |
| `data-only="post"`, `data-only="slides"` | Shown in one view only. A `data-only="post"` section is not a slide. |
| `data-noadvance` | Clicks inside do not advance. Links, buttons and form fields already work this way. |
| `data-play` | The A key sends it a cancelable `postdeck:play` event, then plays or pauses the audio or video inside it unless a listener called `preventDefault()` or already did. Without `data-play`, A goes to the slide's last audio or video. |

![A chart slide from the rtpscope talk: a click reveals the last line, N shows the speaker notes under the slide, and the notes follow to the next slide](docs/media/steps-and-notes.gif)

From reveal.js: replace `class="fragment"` with `data-step` and `data-fragment-index="2"` with `data-step="2"`, remove the `.reveal` and `.slides` wrappers, and make each vertical sub-slide its own section (or one slide with `data-step` items). The validator reports leftover reveal.js markup as PD007.

## Options

Attributes on the root:

| Attribute | Default | Effect |
|---|---|---|
| `data-postdeck-size` | `1280x720` | Stage size in CSS pixels. On an upright screen the stage is as wide as this height and takes the screen's shape, so the slide reflows with larger text. |
| `data-postdeck-split` | `section`, else `h2` | Tag that starts a slide, for example `h3`. |
| `data-postdeck-button` | | `none` removes the Present button. On any other element, the button goes inside it. |
| `data-postdeck-fit` | on | `off` stops shrinking text that overflows the stage. |
| `data-postdeck-keys` | on | `off` turns off Shift+F. |
| `data-postdeck-notes` | | `post` also shows the speaker notes in the post. They never show on a slide. |
| `data-postdeck-debug` | | Run the validator on load. |

<img src="docs/media/phone.gif" width="280" alt="Swiping through the BirdCLEF slides on a phone held upright; each slide reflows to fill the portrait screen">

Slides use the blog's fonts and colours, with the nearest opaque background colour around the post; a translucent tint is skipped. If there is none, or the page has a gradient or image background, slides are white or near-black, whichever contrasts with the text colour. To change them, set `--pd-bg`, `--pd-fg`, `--pd-stage` (around the stage), `--pd-accent`, `--pd-font`, `--pd-font-size` (26px) or `--pd-pad`, on the post or on `:root`. Slide text sizes in `em` follow `--pd-font-size`; sizes in `rem` keep the page's reading size. Content that does not fit is zoomed down to half size, whatever units its text uses.

All postdeck CSS is in `@layer postdeck`, so normal page rules override it; page styles for `button` also style the Present button. The stage layout, the toolbar and the focus ring are `!important` so that page CSS cannot move or restyle them; theme those with the `--pd-` properties. While presenting, the post's ancestors lose transforms, filters, clipping, opacity and zoom, `<html>` has `data-pd-mode="present"` and the current slide has the class `pd-cur`.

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

![The speaker window under the deck: the current slide's notes, a timer and the next slide, updating as the deck advances](docs/media/speaker-window.gif)

Letter keys other than Shift+F work only while presenting. They follow Shift, not Caps Lock, and work on non-Latin keyboard layouts. Arrow keys go to a focused slider or video. A click on the slide advances. On touch screens, swipe, or tap the left third to go back.

URLs: `post.html#slide-3` opens at slide 3, `?print` opens the print dialog, and `?postdeck=validate` logs a markup report.

![The BirdCLEF post printed to PDF, one slide per page](docs/media/print.png)

## JavaScript

The script sets `window.postdeck`; the npm module exports the same object. It has `start(i)`, `stop()`, `next()`, `prev()`, `go(i, step)`, `print()`, `validate()` and `init(root)`, and read-only `version`, `index`, `step`, `presenting` and `slides`. Indexes start at 0.

The root fires `postdeck:enter` and `postdeck:change` with `detail: {index, step, slide}`, and `postdeck:exit` with `detail: {index}`. They bubble. `enter` comes before the first `change`.

On a site with client-side navigation, call `postdeck.init()` again after each page change: when the old root has left the page, or with a new root, postdeck stops presenting and moves to the new root.

`validate()` returns `[{code, level, message, fix, element}]` and logs each problem with a `Fix:` line. The codes are in [llms.txt](llms.txt). A plain page load does not list problems in readers' consoles; it logs one `console.debug` line if it finds any.

The optional audio plugin (`dist/postdeck-clip.min.js` and `dist/postdeck-clip.min.css` on the CDN, loaded after the core files; `import "postdeck/clip"` and `import "postdeck/clip.css"` with a bundler, in browser code only, since it sets itself up on import) turns `<figure class="pd-clip" data-audio="call.mp3"><img ...></figure>` into a player over a spectrogram. A click on the image plays from that point, and A plays or pauses it while presenting. `data-missing="text"` on the figure is added to the caption if the audio fails to load. See [examples/birdclef.html](examples/birdclef.html).

## Accessibility

In the post, postdeck adds one button. While presenting, the rest of the page is `inert` and hidden slides and steps are hidden from screen readers. A live region announces "Slide 3 of 12: heading". Focus moves to the slides on start. On stop it goes back to the Present button if presenting started there or the current slide holds it, else to the current slide's heading. Toolbar buttons are 44px and labelled. postdeck has no animations.

Known gaps: the speaker window is a popup, and iPhone Safari cannot show a page full screen. See also [Known limitations](#known-limitations).

## Browser support

Current Chrome, Edge, Firefox and Safari. Tests run in Chromium, Firefox, WebKit and mobile Chromium.

## Known limitations

- A comments or related-posts `<section>` inside an h2-split post switches it to section mode, so the post becomes one title slide. The validator reports PD011. Mark such sections `data-only="post"` or move them out of the root.
- Browsers without `moveBefore()` reload iframes and restart media in an h2-split post when presenting starts and stops. Use `<section>` slides for posts with embeds.
- A page background in `oklch()`, `lab()` or `color()` is read through a canvas, which Firefox's resistFingerprinting or Brave can block or randomise, so the slide background can be wrong. Set `--pd-bg`. Hex, named, `rgb()` and `hsl()` colours are not affected.
- A section's own `background` is overridden by the slide background. Set `--pd-bg` on the section instead.
- A slide is a flex column, so `display: grid` on a `<section>` is overridden. Put the columns in a child element.
- After presenting from the Present button, focus goes back to that button at the top of the post while the page shows the current slide, so the next Tab scrolls to the top. Start with Shift+F or a `#slide-N` link to get focus on the slide's heading instead.
- A cookie banner or chat widget that a script adds while presenting is not hidden and can sit above the slide. Close it, or stop and start again.
- On a touch screen close to 16:9, the toolbar stays visible at 60% opacity and can cover about 24 px at the bottom right of a full slide. Leave room under the last line.
- On an upright screen the grid shows one slide per row. Turn the device sideways for the grid.
- In dark mode with the default colours, the slide edge barely shows against the stage. Set `--pd-stage`.
- The speaker window's next-slide preview is a scaled copy without iframes, audio or video, and is not shrunk to fit like the real slide.
- Controls, announcements and the speaker window are in English only. There is no setting for this yet.
- Safari may ignore the print page size. Choose a landscape paper size in the print dialog.
- WebKit is in the test configuration but the suite has not run in WebKit yet.

## Compared with reveal.js

reveal.js is the better choice for a deck written as a deck. postdeck is for a post you also want to present, and the post stays the main document. W3C's [b6+](https://www.w3.org/Talks/Tools/b6plus/) had this idea first; postdeck packages it for blogs.

## Use with an AI

[llms.txt](llms.txt) is the whole spec in under 6 KB. Paste this with your post:

```text
Turn this blog post into a postdeck slideshow. The spec is at
https://cdn.jsdelivr.net/npm/postdeck@0.1.0/llms.txt
- Add the postdeck stylesheet and script from that spec to <head>.
- Put data-postdeck on the post's <article>. Make each slide a direct-child
  <section> that starts with an <h2>. Do not nest sections.
- Add data-step to items that should appear one click at a time.
- Put speaker notes in <aside class="notes"> inside the section.
- Keep the post's text. Only add markup. No JavaScript setup.
- Keep slides short. Mark long paragraphs data-only="post".
Then open the page, run postdeck.validate() in the console and fix what it reports.
```

### AI benchmark

Given only llms.txt, Claude models built a page that loads, validates clean, presents and meets the task in 76 of 78 runs across six tasks. Given no docs, they did it in 0 of 18. Run on 2026-12-07 as Claude Code subagents. The tasks, every output, the scorer and the exact conditions are in [bench/](bench/).

| With llms.txt | Haiku (`claude-haiku-5-5`) | Sonnet (`claude-sonnet-5-5`) | Opus (`claude-opus-5-5`) |
|---|---|---|---|
| Runs that passed | 28/30 | 30/30 | 18/18 |

Runtime timings, and a before-and-after for the two real talks, are in [bench/README.md](bench/README.md#real-talks-before-and-after).

## License

MIT. The audio and images in `examples/assets` are CC BY-NC-SA 4.0 and not covered by MIT; see [CREDITS.txt](examples/assets/CREDITS.txt).
