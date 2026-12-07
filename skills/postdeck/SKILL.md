---
name: postdeck
description: Turn a blog post (HTML or Markdown) into a postdeck slideshow by adding sections, step reveals and speaker notes, then validate it. Use when the user wants to present a post, make slides from an article, or add postdeck to a site.
---

# postdeck

1. Read the spec: https://cdn.jsdelivr.net/npm/@chrisdeso/postdeck@0.1.0/llms.txt (or `llms.txt` in the postdeck package).
2. Add the stylesheet and script from the spec to the page `<head>`, and `data-postdeck` to the post's root element.
3. Plan slides from the post's `<h2>` outline: one idea per slide, about 40 visible words. Either make every slide a direct-child `<section>`, or use no sections and let each `<h2>` start a slide; do not wrap only some of them. A comments or related `<section>` inside the root counts too: mark it `data-only="post"` (PD011).
4. Add markup without changing the post's text. Mark long paragraphs `data-only="post"`. Put what the speaker should say in `<aside class="notes">`. For a deck ported from reveal.js, make each vertical sub-slide its own section and each fragment `data-step`. For audio over a spectrogram, use the clip plugin in the spec's Plugins section.
5. Open the page with `?postdeck=validate`, or run `postdeck.validate()` in the browser console. A plain page load does not list the problems.
6. Fix each reported problem using its `Fix:` line. Repeat until the report is empty.
