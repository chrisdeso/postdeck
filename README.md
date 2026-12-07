# postdeck

Present a blog post as slides, from the same page and the same HTML.

Readers see the post as usual. The Present button, or Shift+F, shows it one slide at a time (16:9, or a taller stage on an upright screen), with step reveals, speaker notes and print to PDF. If the script fails to load, the page is still the post.

Live pages, made with the code postdeck was extracted from: the [BirdCLEF post](https://chrisdeso.com/blog/2026/12/listening-to-the-pantanal/) and the [rtpscope talk](https://chrisdeso.com/rtpscope/talk/).

## Install

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/postdeck@0.1.0/dist/postdeck.min.css">
<script defer src="https://cdn.jsdelivr.net/npm/postdeck@0.1.0/dist/postdeck.min.js"></script>
```

With a bundler: `npm install postdeck`, then `import postdeck from "postdeck"`, `import "postdeck/css"` and call `postdeck.init()`.

About 15 KB of minified JavaScript (6.5 KB gzip) and 5 KB of CSS. No dependencies.

## Example

```html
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

Posts rendered from Markdown have no `<section>` tags. postdeck then starts a slide at each `<h2>`, so `data-postdeck` may be the only change you need. More in [examples/](examples/).

## Markup

| Markup | Effect |
|---|---|
| `data-postdeck` | The element that holds the post. Without it, postdeck uses the page's only `<article>`, else `<main>`. |
| `<section>`, direct child of the root | One slide. With no sections, each `<h2>` starts a slide. |
| Content before the first slide | The title slide. |
| `data-step` | Hidden until the next click. `data-step="2"` sets the order; equal numbers appear together. |
| `<aside class="notes">` | Speaker notes. Hidden in the post and on the slide. |
| `data-only="post"`, `data-only="slides"` | Shown in one view only. A `data-only="post"` section is not a slide. |
| `data-noadvance` | Clicks inside do not advance. Links, buttons and form fields already work this way. |
| `data-play` | The A key sends it a cancelable `postdeck:play` event, then plays or pauses the audio or video inside it unless a listener called `preventDefault()` or already did. Without `data-play`, A goes to the slide's last audio or video. |

reveal.js's `class="fragment"` and `data-fragment-index` work as aliases for `data-step`. A reveal.js vertical stack becomes one flat section per sub-slide, or one slide with `data-step` items.

## Options

Attributes on the root:

| Attribute | Default | Effect |
|---|---|---|
| `data-postdeck-size` | `1280x720` | Stage size in CSS pixels. On an upright screen the stage is as wide as this height and takes the screen's shape, so the slide reflows with larger text. |
| `data-postdeck-split` | `section`, else `h2` | Tag that starts a slide, for example `h3`. |
| `data-postdeck-button` | | `none` removes the Present button. On any other element, the button goes inside it. |
| `data-postdeck-fit` | on | `off` stops shrinking text that overflows the stage. |
| `data-postdeck-keys` | on | `off` turns off Shift+F. |
| `data-postdeck-debug` | | Run the validator on load. |

Slides use the blog's fonts and colours. If nothing around the post has a background, slides get the browser's default, which is dark in dark mode only when the page sets `color-scheme: light dark`. To change them, set `--pd-bg`, `--pd-fg`, `--pd-stage` (around the stage), `--pd-accent`, `--pd-font`, `--pd-font-size` (26px) or `--pd-pad`. All postdeck CSS is in `@layer postdeck`, so the page's own rules win. While presenting, `<html>` has `data-pd-mode="present"` and the current slide has the class `pd-cur`.

## Keys

| Key | Action |
|---|---|
| Shift+F | Start or stop presenting |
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

Letter keys work only while presenting. A click on the slide advances. On touch screens, swipe, or tap the left third to go back.

URLs: `post.html#slide-3` opens at slide 3, `?print` opens the print dialog, and `?postdeck=validate` logs a markup report.

## JavaScript

The script sets `window.postdeck`; the npm module exports the same object. It has `start(i)`, `stop()`, `next()`, `prev()`, `go(i, step)`, `print()`, `validate()` and `init(root)`, and read-only `version`, `index`, `step`, `presenting` and `slides`. Indexes start at 0.

The root fires `postdeck:enter`, `postdeck:exit` and `postdeck:change` (`detail: {index, step, slide}`). They bubble.

`validate()` returns `[{code, level, message, fix, element}]` and logs each problem with a `Fix:` line. The codes are in [llms.txt](llms.txt).

The optional audio plugin (`dist/postdeck-clip.min.js` and `dist/postdeck-clip.min.css`, loaded after the core files) turns `<figure class="pd-clip" data-audio="call.mp3"><img ...></figure>` into a player over a spectrogram. A click on the image plays from that point, and A plays or pauses it while presenting. `data-missing="text"` on the figure is added to the caption if the audio fails to load. See [examples/birdclef.html](examples/birdclef.html).

## Accessibility

In the post, postdeck adds one button. While presenting, the rest of the page is `inert` and hidden slides and steps are hidden from screen readers. A live region announces "Slide 3 of 12: heading". Focus moves to the slides on start and back to the button on stop. Toolbar buttons are 44px and labelled. Transitions are off with `prefers-reduced-motion`.

Known gaps: the speaker window is a popup, and iPhone Safari cannot show a page full screen.

## Browser support

Current Chrome, Edge and Firefox, and Safari 16.4 or later. Tests run in Chromium, Firefox, WebKit and mobile Chromium.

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

## License

MIT
