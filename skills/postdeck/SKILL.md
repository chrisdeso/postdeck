---
name: postdeck
description: Turn a blog post (HTML or Markdown) into a postdeck slideshow by adding sections, step reveals and speaker notes, then validate it. Use when the user wants to present a post, make slides from an article, or add postdeck to a site.
---

# postdeck

1. Read the spec: https://cdn.jsdelivr.net/npm/postdeck@0.1.0/llms.txt (or `llms.txt` in the postdeck package).
2. Add the stylesheet and script from the spec to the page `<head>`, and `data-postdeck` to the post's root element.
3. Plan slides from the post's `<h2>` outline: one idea per slide, about 40 visible words.
4. Add markup without changing the post's text. Mark long paragraphs `data-only="post"`. Put what the speaker should say in `<aside class="notes">`.
5. Open the page with `?postdeck=validate`, or run `postdeck.validate()` in the browser console.
6. Fix each reported problem using its `Fix:` line. Repeat until the report is empty.
