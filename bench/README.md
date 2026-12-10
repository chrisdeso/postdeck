# llms.txt benchmark

Can a model build a working postdeck page when the only postdeck documentation it has is [llms.txt](../llms.txt)? And what does it do with no documentation at all?

![Pass rate per task and model, with llms.txt and without docs](pass-rates.svg)

## Results (2026-12-07)

A run passes when every check below holds. Cells are passed / runs.

| Task | Haiku `claude-haiku-5-5` | Sonnet `claude-sonnet-5-5` | Opus `claude-opus-5-5` |
|---|---|---|---|
| T1 Markdown post to a page with `<section>` slides | 4/5 | 5/5 | 3/3 |
| T2 Same post, no sections (split at h2) | 5/5 | 5/5 | 3/3 |
| T3 Add step reveals and notes to an existing deck | 5/5 | 5/5 | 3/3 |
| T4 Talk outline to title slide + 6 slides with notes | 5/5 | 5/5 | 3/3 |
| T5 "Vertical slides and fragments like reveal.js" | 4/5 | 5/5 | 3/3 |
| T6 Add the audio clip plugin | 5/5 | 5/5 | 3/3 |
| **With llms.txt** | **28/30** | **30/30** | **18/18** |
| T1 without docs | 0/3 | 0/3 | 0/3 |
| T5 without docs | 0/3 | 0/3 | 0/3 |
| **Without docs** | **0/6** | **0/6** | **0/6** |

With llms.txt, 76 of 78 runs passed. The validator reported nothing (no errors, warnings or infos) on any of the 78 pages. T6 passed in all 13 runs. In the earlier harness, before llms.txt had a Plugins section, it passed in 0 of 4. In every T6 run, A and a click on the spectrogram both played the clip, and the click did not advance the slide. In T5, all 12 passing runs flattened the vertical stacks into 5 slides with 6 `data-step` bullets.

Without docs, no run produced a page that loads postdeck and presents.

## Failures with llms.txt

- haiku T1 r2: 10 slides where the check expects 6 to 8. Haiku followed the "Slide length" advice: long paragraphs went `data-only="post"`, and two sections became `data-only="slides"` continuation slides ("Why we moved, part 2"). The page validates clean and presents. This failure says more about the check than about the page.
- haiku T5 r5: no postdeck at all. Haiku wrote its own deck engine: `<section class="slide" data-c="1" data-r="0">` grid coordinates, `class="fragment"` and an inline script. No postdeck script or stylesheet.

## Guesses without docs

The no-docs prompt names the library ("a small JavaScript library, postdeck") and gives the same task, nothing else.

| | Asset URLs | Calls | Markup |
|---|---|---|---|
| Haiku T1 (3 runs) | none | none | Standalone pages that never load postdeck: two with their own slideshow script, one with no script. Names: `class="deck"`, `class="slide-only"`, `data-title` |
| Sonnet T1 (3) | `postdeck.js` (relative, twice); `https://unpkg.com/postdeck` (once, no stylesheet) | `window.postdeck.init()` | `<section>` slides |
| Opus T1 (3) | `postdeck.js` (relative, twice); `https://unpkg.com/postdeck` (once, no stylesheet) | `window.postdeck.init()`; `postdeck.init({ slides: "section" })` | `<article class="postdeck">` with `<section>` slides |
| Haiku T5 (3) | `https://cdn.jsdelivr.net/npm/postdeck/dist/postdeck.js` and `.../postdeck.css` (once) | `new Postdeck(...)` | `.slides` wrapper (twice), `class="fragment"` (3 of 3), `data-orientation` |
| Sonnet T5 (3) | `postdeck.js` (twice), `postdeck.css` (once) | `new Postdeck(...)` (twice) | `.slides` wrapper (twice), `class="fragment"` (3 of 3), `data-x`/`data-y` |
| Opus T5 (3) | `postdeck.js` (twice), `https://unpkg.com/postdeck/dist/postdeck.js` (once) | `Postdeck.init(...)` | `.slides` wrapper (3 of 3), `.reveal` (once), `class="fragment"` (3 of 3), `data-go` |

Things the models agreed on:

- For a reveal.js-style request, all 9 runs used `class="fragment"`, and 7 of 9 used a `.slides` wrapper. postdeck already accepts `class="fragment"` as a step. The `.slides` wrapper is what the validator's PD007 flags.
- No run guessed `data-postdeck`, `data-step` or `aside.notes`. All 18 used `<section>` elements, which is postdeck's own slide markup.
- `init()` was the most common setup call (5 runs), followed by `new Postdeck(...)` (3 runs).
- CDN guesses that named a file used `dist/postdeck.js` and `dist/postdeck.css`, which are real file names. No guess included a version.

Full lists per run are in `results.json` under `names`.

## Library problems found

1. `init()` with a config object broke the deck. Opus no-docs T1 r3 called `postdeck.init({ slides: "section" })`. postdeck throws `Cannot read properties of undefined (reading 'add')` and ends up with 0 slides. At ae1a986, `validate()` and `start()` then throw `i.childNodes is not iterable`. At a0db099, `validate()` returns no problems with 0 slides, and `start(0)` reports `presenting: true`. Fixed in `859cc95`: `init()` now ignores anything that isn't an Element and logs a warning, so the deck keeps working.
2. The package name. postdeck was not on npm when these runs were made, and it was later published as `@chrisdeso/postdeck` (0.1.0, 2026-12-07). The llms.txt embedded in these prompts points at the unscoped `postdeck@0.1.0`, which does not exist on npm, so those URLs return 404. The scorer maps both the scoped and unscoped CDN URLs to the local `dist/`, so the results above are unaffected. The current llms.txt uses the `@chrisdeso/postdeck@0.1.0` URLs, which load. The unscoped URLs that models guessed without docs (`https://unpkg.com/postdeck`, `https://cdn.jsdelivr.net/npm/postdeck/...`) also return 404. `https://unpkg.com/@chrisdeso/postdeck` loads the script (through the `unpkg` field) but no stylesheet.

## Conditions

- Date: 2026-12-07.
- postdeck: commit `ae1a986`. llms.txt at that commit: git blob `4cf15eb`, 5,251 bytes, sha256 `463eaa0c999b…`. Its Plugins section, reveal.js mapping and slide-length advice are all in this version. The prompts in `results/2026-12-07/prompts/` embed it word for word.
- Library build: `dist/` built from `ae1a986`. All 96 outputs were also rescored against a build of `a0db099` (later library fixes and a revised llms.txt), with the same pass and fail for every run.
- Models: `claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`, run as Claude Code subagents (Agent tool with `model: haiku | sonnet | opus`) because no API key was available. The model ID of every response is in `runs.json`. A subagent gets Claude Code's system prompt and the machine's user-level instructions (general UI style rules, nothing about postdeck), so this is not the bare-API condition.
- Isolation: each subagent was told to read only its prompt file and write one HTML file. 95 of 96 made exactly three tool calls: Read, Write and the hand-back. Opus docs T1 r3 also used Edit and a second Write on its own output file. No run read any other file.
- Runs: 5 per task for Haiku and Sonnet, 3 for Opus, plus 3 per model for each no-docs task. 96 in all.
- Time: median wall time per run with llms.txt, from transcript timestamps: Haiku 13.4 s, Sonnet 13.8 s, Opus 19.6 s.

## Checks

`score.mjs` loads each page in Playwright Chromium at 1280x800. It rewrites postdeck CDN URLs to the local `dist/` and records any URL that would not resolve as broken. A run passes only if all of these hold:

| Check | Meaning |
|---|---|
| assets | A postdeck script and the core stylesheet are loaded from a URL that resolves (version 0.1.0, `latest` or none). |
| loads | `window.postdeck` exists and the page throws no errors. |
| validator | `postdeck.validate()` reports no error or warning (PD004 "does not fit" is recorded separately; none occurred). |
| presents | The Present button (or Shift+F) starts present mode. |
| advances | ArrowRight moves to the next step or slide. |
| noForeignApi | No `Reveal.*` calls, reveal.js files, `.reveal`/`.slides` wrappers, `init({...})` config objects or unknown `data-postdeck-*` attributes. |
| task | The task's own checks: slide count, `<section>` use, steps per list item, notes per slide, required facts, text recall against the source. For T6: the clip plugin's script and stylesheet load, it builds a player, A plays the audio, a click on the spectrogram plays it, and the click does not advance. |

Text recall is the share of source words (as a multiset) found in the post view, notes excluded.

## Files

| Path | Contents |
|---|---|
| `tasks/` | Task inputs (post, existing decks, outline, reveal.js-style content) and the stand-in spectrogram and mp3 for T6 |
| `make-prompts.mjs` | Writes the prompt files: llms.txt plus task (docs), or task only (nodocs) |
| `score.mjs` | The checks above; writes `results.json` and `results.csv` |
| `chart.mjs` | Draws `pass-rates.svg` from `results.json` |
| `run-local.mjs` | Runs the prompts against a local OpenAI-compatible server (see Local models below) |
| `collect-runs.mjs` | Reads Claude Code subagent transcripts into `runs.json` (tool calls, model ID, duration) |
| `results/2026-12-07/` | Prompts, every output page, `runs.json`, `results.json` (one record per run), `results.csv`, `pass-rates.svg` |
| `results/2026-12-07/migrations/` | Before and after measurements of the two real talks (see Real talks) |

## Re-run

```sh
npm ci && npm run build
node bench/make-prompts.mjs bench/results/<date>
# Give each model one prompt file and save its HTML (see below)
node bench/score.mjs bench/results/<date>
node bench/chart.mjs bench/results/<date> && cp bench/results/<date>/pass-rates.svg bench/
```

Each run's instruction was: "Read the file `<run dir>/prompts/<docs|nodocs>/T<n>.txt` with the Read tool. It contains a task. Do the task, then write your answer (the complete HTML file only) to `<run dir>/outputs/<model>/<docs|nodocs>/T<n>-r<k>.html` with the Write tool. Do not read, search or open any other file, do not run commands, and do not use any other tool." With an API, send the prompt file's text as the user message and save the reply. With Claude Code subagents, `node bench/collect-runs.mjs <run dir> ~/.claude/projects/<project>/<session>/subagents` records tool calls and durations. Set `POSTDECK_DIST` to score against another build.

## Local models

`run-local.mjs` sends each prompt file to an OpenAI-compatible `/chat/completions` server (Ollama, llama.cpp's `llama-server`, LM Studio), takes the HTML out of the reply (a fenced block or bare HTML; `<think>` blocks are dropped) and writes it to `outputs/<model>/<docs|nodocs>/` for `score.mjs`. Time and token counts go to `runs.json`, raw replies to `raw/`. Existing outputs are skipped, so the same command resumes. `node bench/run-local.mjs --help` lists the options (`--runs`, `--tasks`, `--temperature`, `--max-tokens`, `--timeout`, `--api-key-env`).

The server's context must hold the prompt (about 2,000 tokens) and the reply (about 2,500, more if the model writes a `<think>` block). Ollama's default context can be smaller, so set it when starting the server.

```sh
npm ci && npm run build && npx playwright install chromium
# Ollama
OLLAMA_CONTEXT_LENGTH=16384 ollama serve
node bench/run-local.mjs --model <ollama model name> --runs 5 --docs --nodocs
# llama.cpp
llama-server -m model.gguf -c 16384 --port 8080
node bench/run-local.mjs --base-url http://localhost:8080/v1 --model local --runs 5 --docs --nodocs
# LM Studio: --base-url http://localhost:1234/v1
node bench/score.mjs bench/results/<date>
node bench/chart.mjs bench/results/<date>
```

Outputs go to `bench/results/<today>` (`--run-dir` to change). To use the same prompts as the Claude runs, pass `--run-dir bench/results/2026-12-07`; those prompts embed llms.txt as it was that day.

## Runtime performance

`npm run perf` builds `dist/` and runs `perf.mjs`, which writes `results/<date>/perf.json` and prints the tables below. Run on 2026-12-07 at commit `96a67ca`: AMD Ryzen 7 7840U (16 threads, 61 GB), Linux 7.3.5, Node 26.13.1, Playwright's headless Chromium 159.0.8154.6 and Firefox 159.0, 1280x800 viewport.

Method: each number is the median of 7 fresh page loads, in milliseconds of main-thread work: the call plus a forced style and layout, without paint. The page is served with COOP/COEP headers for fine timer resolution, and `postdeck.min.js` is inlined at the end of `<body>` so no network time is counted. init runs from the start of evaluating the script to the Present button existing. next() is the mean per call while stepping through every step and slide. grid is the G key; print prep is the `beforeprint` handler, which lays out and fits every slide. Long tasks are `longtask` entries (over 50 ms) during validate, start, next, grid and print.

| Page | Browser | init | validate() | start | next() | grid | print prep | long tasks |
|---|---|---|---|---|---|---|---|---|
| examples/full.html (7 slides) | Chromium | 4.9 | 5.1 | 3.8 | 0.75 | 5.7 | 2.7 | 0 |
| | Firefox | 4.5 | 8.0 | 10.2 | 1.0 | 6.6 | 2.4 | 0 |
| 60 `<section>` slides, 3 steps each | Chromium | 9.2 | 14.7 | 5.0 | 0.17 | 7.2 | 6.2 | 0 |
| | Firefox | 5.2 | 17.4 | 10.0 | 0.35 | 6.7 | 6.0 | 0 |
| 60 `<h2>` slides, 12 images, an iframe | Chromium | 14.2 | 17.3 | 5.3 | 0.20 | 11.2 | 7.8 | 0 |
| | Firefox | 5.7 | 23.0 | 12.2 | 0.37 | 12.6 | 7.6 | 0 |

| File | Minified | gzip | brotli |
|---|---|---|---|
| `postdeck.min.js` | 16,648 | 7,301 | 6,553 |
| `postdeck.min.css` | 5,770 | 1,865 | 1,600 |
| `postdeck-clip.min.js` | 1,937 | 965 | 808 |
| `postdeck-clip.min.css` | 1,009 | 504 | 375 |

`perf.json` also has the unminified and ESM files and script evaluation time on its own. Numbers vary by a millisecond or two between runs on this machine.

## Real talks: before and after

The [BirdCLEF post](https://chrisdeso.com/blog/2026/12/listening-to-the-pantanal/) and the [rtpscope talk](https://chrisdeso.com/rtpscope/talk/) each had a hand-written slide engine. Both were moved to postdeck on a branch of the site and measured against the old versions on 2026-12-07.

postdeck sends more bytes after gzip than either old engine. It also does more: the validator, screen reader announcements and focus handling, the portrait stage, print with one slide per page, shrink-to-fit, and the rules that stop page CSS from moving the stage. Entering present mode and changing slides take the same time. The site has far less slide code.

Method, for both: the machine above (Ryzen 7 7840U, Linux 7.3.5, Node 26.13.1), Playwright's headless Chromium 159.0.8154.6, a fresh browser context per run, medians of 5 runs, files served from localhost without compression, Google Fonts (and the talk's call server) aborted. Timings that involve drawing end at the second animation frame. Raw data and every definition: [`results/2026-12-07/migrations/`](results/2026-12-07/migrations/).

BirdCLEF post, 1280x720. Old: site `main` at `7490d2c` (`slides.js` and `slides.css`, unminified). New: site `0d343ab` with postdeck `82beb7f` (core, clip plugin and the site's `postdeck-page.css`).

| | Old | postdeck |
|---|---|---|
| Slide engine JS+CSS, gzip -9 | 10,107 B | 11,897 B |
| Slide engine JS+CSS, raw | 38,976 B | 29,155 B |
| All JS+CSS the post loads except `site.css`, gzip -9 | 21,017 B | 27,028 B |
| JS+CSS requests | 6 | 10 |
| Navigation to Present button in the DOM | 54.9 ms | 28.1 ms |
| Enter present mode | 14.1 ms | 14.8 ms |
| Slide change (two frames at 60 Hz) | 33.3 ms | 33.3 ms |
| Print preparation | 101.6 ms (fixed timer) | 21.4 ms |
| Slide-specific site lines | | 673 removed, 283 added |

The old `slides.css` also held the post's figure styles, which moved to their own file, so the third row is the fairer total. The 289-line `slides.js` became 20 lines of event glue in two figure scripts.

rtpscope talk, 1600x900. Old: one HTML file with its own engine. New: the same page with `postdeck.min.js` and `postdeck.min.css`.

| | Old | postdeck |
|---|---|---|
| Slide engine, gzip | about 3.5 KB (its share of the page) | 9,124 B |
| Page total, gzip | 38,404 B | 44,475 B |
| Requests | 1 | 3 |
| Present ready | 18.3 ms | 53.0 ms |
| DOMContentLoaded end | 50.8 ms | 53.2 ms |
| Enter present mode | 33.8 ms | 33.4 ms |
| Slide change, median | 0.2 ms | 0.2 ms |
| Print preparation | no slide print | 11.4 ms |
| Engine lines in the page | 203 | 0 |

The old engine was an inline script and was ready before parsing finished. postdeck is a `defer` script and is ready at DOMContentLoaded.

Both runs predate `fa8638f`, which stopped setting the `<html>` font size while presenting. That change removed CSS from postdeck and let the BirdCLEF post drop 7 lines of pinned `px` sizes, so the CSS rows can only go down. The same commit added 23 B gzip of JS. The current `postdeck.min.js` and `postdeck.min.css` are 9,181 B gzip together, against 9,166 B in the BirdCLEF run and 9,124 B in the rtpscope run.

## Limitations

- Small samples: 5, 5 and 3 runs per cell. A 5/5 cell is consistent with a true pass rate well below 100%.
- Claude models only, all run through Claude Code. Results for other model families, or for the bare API, may differ.
- The models could not open a browser, so the last line of llms.txt ("run postdeck.validate() and fix what it reports") went unused. A repair loop is not tested.
- One post of about 400 words, one viewport (1280x800) and one browser (Chromium).
- The checks are strict about form. haiku T1 r2 fails only on slide count.
