# AGENTS.md

postdeck is a small browser library that shows a blog post as a slideshow. Source is plain JavaScript and CSS with no runtime dependencies.

## Layout

- `src/postdeck.js`: the library as an ES module with no side effects on import.
- `src/auto.js`: entry for the classic script build; sets `window.postdeck` and calls `init()`.
- `src/postdeck.css`: all styles, inside `@layer postdeck`.
- `src/plugins/clip.{js,css}`: optional audio clip plugin.
- `types/postdeck.d.ts`: handwritten types, copied to `dist/` by the build.
- `llms.txt`: the markup spec for AI assistants. Keep it in sync with the code.
- `examples/`: example pages. Tests load them, so changes to them can break tests.
- `test/`: Playwright tests and fixtures.

## Commands

- `npm run build`: write `dist/` with esbuild.
- `npm test`: build, size budget, llms.txt token budget, type check, then Playwright in Chromium, Firefox, WebKit and mobile.
- `npx playwright test --project=chromium`: one browser.
- `node scripts/serve.mjs`: serve the repo on port 4173 to open the examples.

## Rules

- No runtime dependencies. Plugins listen to `postdeck:*` events; the core does not know about them.
- Names the library adds start with `pd-` (classes), `--pd-` (custom properties), `data-pd-` (internal attributes) or `postdeck:` (events).
- The markup contract (`data-postdeck`, `<section>`, `data-step`, `aside.notes`, `data-only`, `data-noadvance`, `data-play`, `data-postdeck-*`) is the public API. Do not rename it; add aliases instead.
- Single-letter keys work only while presenting.
- Validator codes are stable. Every problem has a `fix` that says what to change.
- Size budget is in `scripts/size.mjs`. If a change needs more, say why in the commit.
- User-facing text is plain and literal: no marketing words, no emoji.
- Update `llms.txt`, `README.md` and `CHANGELOG.md` with any behaviour change.
