# postdeck

postdeck turns a blog post into a slide deck on the same page. Add a stylesheet and a script, and the post gets a Present button: each section becomes a slide, with step reveals, speaker notes and print to PDF. Readers who never click it see the post as usual, and if the script fails to load, the page is still the post.

![Clicking Present on the BirdCLEF post, stepping through three slides, and Esc back to the post](https://raw.githubusercontent.com/chrisdeso/postdeck/main/docs/media/post-to-slides.gif)

The recordings are from two real talks that are being moved to postdeck: the [BirdCLEF post](https://chrisdeso.com/blog/2026/12/listening-to-the-pantanal/) and the [rtpscope talk](https://chrisdeso.com/rtpscope/talk/).

Step reveals on click, and speaker notes under the slide with N:

![An rtpscope slide: a click reveals a step, N shows the notes under the slide](https://raw.githubusercontent.com/chrisdeso/postdeck/main/docs/media/steps-and-notes.gif)

A speaker window with notes, a timer and the next slide, with S:

![The speaker window under the deck, following it from slide to slide](https://raw.githubusercontent.com/chrisdeso/postdeck/main/docs/media/speaker-window.gif)

On a phone held upright, slides reflow to fill the screen. Swipe to move.

<img src="https://raw.githubusercontent.com/chrisdeso/postdeck/main/docs/media/phone.gif" width="280" alt="BirdCLEF slides on an upright phone, reflowed to the portrait screen">

Print or save as PDF, one slide per page:

![The BirdCLEF post printed to PDF](https://raw.githubusercontent.com/chrisdeso/postdeck/main/docs/media/print.png)

## Getting started

1. Add two lines to the page's `<head>`:

   ```html
   <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@chrisdeso/postdeck@0.1.0/dist/postdeck.min.css">
   <script defer src="https://cdn.jsdelivr.net/npm/@chrisdeso/postdeck@0.1.0/dist/postdeck.min.js"></script>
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
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@chrisdeso/postdeck@0.1.0/dist/postdeck.min.css">
<script defer src="https://cdn.jsdelivr.net/npm/@chrisdeso/postdeck@0.1.0/dist/postdeck.min.js"></script>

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
- npm: [@chrisdeso/postdeck](https://www.npmjs.com/package/@chrisdeso/postdeck). `npm install @chrisdeso/postdeck`, then `import postdeck from "@chrisdeso/postdeck"`, `import "@chrisdeso/postdeck/css"` and `postdeck.init()`.
- With an AI: give it [llms.txt](https://github.com/chrisdeso/postdeck/blob/main/llms.txt) and your post, and ask "Add postdeck to this post as llms.txt describes, then run postdeck.validate() and fix what it reports."

More pages in [examples/](https://github.com/chrisdeso/postdeck/tree/main/examples). 16.7 KB of minified JavaScript (7.3 KB gzip) and 5.7 KB of CSS (1.9 KB gzip), no dependencies.

## More

- [Reference](https://github.com/chrisdeso/postdeck/blob/main/docs/reference.md): markup, options, keys, JavaScript API, accessibility, known limitations.
- [llms.txt](https://github.com/chrisdeso/postdeck/blob/main/llms.txt): the whole spec in under 6 KB for AI assistants. Given only this file, Claude models built a working page in 76 of 78 runs, and in 0 of 18 without it. Details, runtime timings and before-and-after numbers for the two talks are in [bench/](https://github.com/chrisdeso/postdeck/blob/main/bench/README.md).
- MIT license. The audio and images in `examples/assets` are CC BY-NC-SA 4.0 and not covered by MIT; see [CREDITS.txt](https://github.com/chrisdeso/postdeck/blob/main/examples/assets/CREDITS.txt).
