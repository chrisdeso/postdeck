# AGENTS.md

postdeck is a small browser library that presents a blog post as slides. Plain JavaScript and CSS, no runtime dependencies.

## Layout

- `src/postdeck.js`: the library as an ES module. Importing it does nothing until `init()`.
- `src/auto.js`: entry for the script build. Sets `window.postdeck` and calls `init()`.
- `src/postdeck.css`: all styles, inside `@layer postdeck`.
- `src/plugins/clip.{js,css}`: optional audio clip plugin.
- `types/postdeck.d.ts`: handwritten types, published as is.
- `llms.txt`: the markup spec for AI assistants.
- `skills/postdeck/SKILL.md`: a skill for agents adding postdeck to a blog.
- `examples/`: example pages. Tests load them.
- `test/`: Playwright tests and fixtures.
- `dist/`: build output, not committed.

## Commands

- `npm ci`: install dev dependencies.
- `npm run build`: write `dist/` with esbuild.
- `npm test`: build, size budget (including llms.txt), type check, then Playwright in Chromium, Firefox, WebKit and mobile.
- `npx playwright test --project=chromium`: one browser.
- `node scripts/serve.mjs`: serve the repo on port 4173 to open the examples.

## Rules

- No runtime dependencies. Plugins listen to `postdeck:*` events; the core does not know about them.
- Names the library adds start with `pd-` (classes), `--pd-` (custom properties), `data-pd-` (internal attributes) or `postdeck:` (events).
- The markup (`data-postdeck`, `<section>`, `data-step`, `aside.notes`, `data-only`, `data-noadvance`, `data-play`, `data-postdeck-*`) is the public API. Do not rename it; add aliases.
- Single-letter keys work only while presenting.
- Validator codes are stable. Every problem has a `fix` that says what to change.
- The size budget is in `scripts/size.mjs`: the minified files, and `llms.txt` at 6,000 bytes (about 1,500 tokens). If a change needs more, say why in the commit.
- User-facing text is plain and literal. No marketing words, no emoji.
- A behaviour change updates `llms.txt`, `README.md` or `docs/reference.md`, `skills/postdeck/SKILL.md` and `CHANGELOG.md`.
