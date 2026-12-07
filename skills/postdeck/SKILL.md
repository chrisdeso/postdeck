---
name: postdeck
description: Turn a blog post (HTML or Markdown) into a postdeck slideshow by adding sections, step reveals and speaker notes, then validate it. Use when the user wants to present a post, make slides from an article, or add postdeck to a site.
---

# postdeck

postdeck shows a blog post as a 16:9 slideshow from the same HTML. Slides come from the post's markup. There is no config object and no init call.

## Setup

Add to the page `<head>`:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/postdeck@0.1/dist/postdeck.min.css">
<script defer src="https://cdn.jsdelivr.net/npm/postdeck@0.1/dist/postdeck.min.js"></script>
```

## Markup rules

1. Put `data-postdeck` on the element that holds the post, usually `<article>`.
2. Each direct-child `<section>` of that element is a slide. Start each with an `<h2>`. Do not nest sections.
3. The `<h1>` and anything before the first section form the title slide.
4. If the post has no sections (rendered Markdown), each direct-child `<h2>` starts a slide. Adding `data-postdeck` may be the only change needed.
5. `data-step` on an element hides it until the next click. `data-step="2"` sets the order.
6. `<aside class="notes">` inside a section holds speaker notes.
7. `data-only="post"` keeps an element (or a whole section) out of the slides. `data-only="slides"` hides it in the article.
8. `data-noadvance` on interactive figures stops clicks inside them from advancing.

Do not add `Reveal.initialize`, `.reveal` or `.slides` wrappers, or any JavaScript.

## Procedure

1. Find the post's root element and add `data-postdeck`.
2. Plan slides from the post's `<h2>` outline. Aim for one idea per slide and about 40 visible words.
3. Add markup without changing the post's prose. Move long paragraphs out of the slide view with `data-only="post"`, and put what the speaker should say in `<aside class="notes">`.
4. Open the page with `?postdeck=validate`, or run `postdeck.validate()` in the browser console.
5. Fix every reported code using its `Fix:` line, then check again until the report is empty.

## Problem codes

PD001 no root · PD002 no slides · PD003 nested section · PD004 slide does not fit · PD005 step numbers with gaps · PD006 notes outside a slide · PD007 reveal.js wrapper · PD008 fragment alias (info) · PD009 transformed ancestor (info) · PD010 slide without heading

The full spec is in `llms.txt` in the postdeck package.
