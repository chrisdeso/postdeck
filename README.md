# postdeck

postdeck shows a blog post as a 16:9 slideshow, from the same page and the same HTML.

Readers see an ordinary article. A Present button (or Shift+F) shows the post one slide at a time, with step reveals, speaker notes, a speaker window, links to single slides and printing to PDF. Without the script, the page is still the article.

## Install

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/postdeck@0.1.0/dist/postdeck.min.css">
<script defer src="https://cdn.jsdelivr.net/npm/postdeck@0.1.0/dist/postdeck.min.js"></script>
```

Or `npm install postdeck`, then `import postdeck from "postdeck"`, `import "postdeck/css"` and call `postdeck.init()`.

## Example

```html
<article data-postdeck>
  <h1>Notes on caching</h1>
  <p>The heading and this paragraph form the title slide.</p>

  <section>
    <h2>Why cache</h2>
    <ul>
      <li>Fewer round trips</li>
      <li data-step>Less load on the database</li>
    </ul>
    <aside class="notes">Mention the hit rate from last week.</aside>
  </section>
</article>
```

A post rendered from Markdown has no `<section>` tags. In that case postdeck starts a new slide at each `<h2>`, so adding the two tags above is enough. See [examples/](examples/).

## Markup

| Markup | Effect |
|---|---|
| `data-postdeck` | Marks the root. Without it, the page's only `<article>` is used, else `<main>`. |
| `<section>` (direct child of the root) | One slide. With no sections, each `<h2>` starts a slide. |
| Content before the first slide | The title slide. |
| `data-step`, `data-step="2"` | Hidden until a click. Bare steps follow document order; numbers set the order. |
| `<aside class="notes">` | Speaker notes. Hidden in the article and on the slide. |
| `data-only="post"` / `data-only="slides"` | Shown in one view only. A `data-only="post"` section is not a slide. |
| `data-noadvance` | Clicks inside do not advance. |
| `data-play` | Receives the `postdeck:play` event when A is pressed. |
| `data-postdeck-button` on another element | The Present button goes inside it. |
| `#slide-3` in the URL | Opens the post presenting slide 3. |
| `?print` in the URL | Opens the print dialog with one slide per page. |
| `?postdeck=validate` in the URL | Logs a markup report to the console. |

`class="fragment"` and `data-fragment-index` from reveal.js work as aliases for `data-step`.

## Options

Set these on the root element.

| Attribute | Default | Effect |
|---|---|---|
| `data-postdeck-size` | `1280x720` | Stage size in CSS pixels. |
| `data-postdeck-split` | `section`, else `h2` | Tag that starts a slide, for example `h3`. |
| `data-postdeck-button` | | `none` hides the Present button. |
| `data-postdeck-fit` | on | `off` stops shrinking text that does not fit the stage. |
| `data-postdeck-keys` | on | `off` turns off Shift+F. |
| `data-postdeck-debug` | | Runs the validator on load. |

Theme with CSS custom properties: `--pd-bg`, `--pd-fg`, `--pd-stage`, `--pd-accent`, `--pd-font`, `--pd-font-size` (26px), `--pd-pad`. Slides inherit the blog's fonts and colours. All postdeck CSS sits in `@layer postdeck`, so the page's own rules take precedence. For present-mode styles, use `html[data-pd-mode="present"]`; the current slide has the class `pd-cur`.

## Keys

| Key | Action |
|---|---|
| Shift+F | Start or stop presenting |
| Right, Down, Space, Page Down | Next step or slide |
| Left, Up, Page Up | Previous step or slide |
| Home, End | First or last slide |
| F | Full screen |
| N | Notes overlay |
| S | Speaker window with notes, timer and the next slide |
| G or O | Overview of all slides |
| P | Print, one slide per page |
| A | Play or pause media on the slide |
| Esc | Close the overlay, then stop presenting |

Letter keys only work while presenting. On touch screens, swipe, or tap the left third of the screen to go back.

## JavaScript

`window.postdeck` (or the ESM default export) has `start(i)`, `stop()`, `next()`, `prev()`, `go(i, step)`, `print()`, `validate()`, `init(root)`, and the read-only `version`, `index`, `step`, `presenting` and `slides`. Indexes start at 0.

Events bubble from the root: `postdeck:enter`, `postdeck:exit` and `postdeck:change` (`detail: {index, step, slide}`). `postdeck:play` is sent to the element chosen by the A key; call `preventDefault()` to handle it yourself.

`postdeck.validate()` returns a list of `{code, level, message, fix, element}` and logs each one with a `Fix:` line. The codes are listed in [llms.txt](llms.txt).

## Audio clip plugin

`dist/postdeck-clip.js` and `dist/postdeck-clip.css` turn `<figure class="pd-clip" data-audio="call.mp3"><img …></figure>` into a player drawn over a spectrogram image. A plays the clip while presenting. See [examples/birdclef.html](examples/birdclef.html).

## Accessibility

In the article, postdeck adds one button and changes nothing else. While presenting:

- the rest of the page is `inert`, and hidden slides and steps are hidden from screen readers;
- each slide is a labelled group, and a polite live region announces "Slide 3 of 12: heading";
- focus moves to the deck when it starts and back to the Present button when it stops;
- the toolbar buttons are 44px with names, and motion is off with `prefers-reduced-motion`.

Known gaps: the speaker window is a popup, and iPhone Safari has no full screen for pages.

## Browser support

Current Chrome, Edge and Firefox, and Safari 16.4 or later. Tests run in Chromium, Firefox, WebKit and a mobile Chromium profile.

## Compared with other tools

reveal.js and similar tools treat the deck as the main document and are better for decks written as decks. postdeck keeps the article as the main document and adds a presenting view to it. W3C's b6+ uses the same idea; postdeck packages it for blogs as an npm and CDN file pair.

## Give this to your AI

```text
Convert my blog post into a postdeck slideshow. Rules:
- Add to <head>: <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/postdeck@0.1/dist/postdeck.min.css">
  and <script defer src="https://cdn.jsdelivr.net/npm/postdeck@0.1/dist/postdeck.min.js"></script>
- Put data-postdeck on the post's <article>. Wrap each slide in a direct-child <section> that starts with an <h2>.
  Do not nest sections. The h1 and intro become the title slide.
- Add data-step to elements that should appear one click at a time.
- Put speaker notes in <aside class="notes"> inside the section.
- No JavaScript setup and no reveal.js wrappers. Keep the article's text unchanged; only add markup.
- Keep each slide short; move long text into notes or mark it data-only="post".
Full spec: https://cdn.jsdelivr.net/npm/postdeck@0.1/llms.txt
```

## Size

Version 0.1.0: 15.4 KB minified JavaScript (6.5 KB gzip) and 4.9 KB minified CSS (1.7 KB gzip). No runtime dependencies.

## License

MIT
