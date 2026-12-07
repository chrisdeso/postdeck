// Runtime performance of postdeck in Playwright Chromium and Firefox, plus file sizes.
// Usage: npm run perf   (or: npm run build && node bench/perf.mjs [runs, default 7])
// Writes bench/results/<today>/perf.json and prints a Markdown table.
//
// Pages: examples/full.html, a generated post with 60 <section> slides, and a generated h2-split post
// with 60 <h2> slides, 12 images and an iframe. Each run is a fresh page. The page is served with
// COOP/COEP headers so performance.now() has fine resolution in both browsers, and postdeck.min.js is
// inlined at the end of <body> so its time does not include the network.
// Timings are milliseconds of main-thread work: the call plus a forced style and layout
// (offsetHeight). Paint is not included. Each number is the median over the runs.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import os from "node:os";
import { chromium, firefox } from "@playwright/test";

const here = dirname(fileURLToPath(import.meta.url)), repo = join(here, "..");
const RUNS = +(process.argv[2] || 7), PORT = 4179, BASE = `http://localhost:${PORT}`;
const date = new Date().toISOString().slice(0, 10);
const minJs = readFileSync(join(repo, "dist/postdeck.min.js"), "utf8");

/* ---------- pages ---------- */
const head = (title) => `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="../dist/postdeck.min.css"><style>body{max-width:42rem;margin:auto;font:18px/1.5 system-ui}img{max-width:100%}</style>`;
const para = (i) => `<p>Paragraph ${i}. ${"The quick brown fox jumps over the lazy dog. ".repeat(3)}</p>`;
const list = (i) => `<ul>${[1, 2, 3].map((k) => `<li data-step>Point ${i}.${k}</li>`).join("")}</ul>`;
const sections = head("60 sections") + `<article data-postdeck><h1>Sixty sections</h1>${para(0)}` +
  Array.from({ length: 60 }, (_, i) => `<section><h2>Slide ${i + 1}</h2>${para(i)}${list(i)}<aside class="notes">Notes ${i}.</aside></section>`).join("") + "</article>";
const h2split = head("60 h2") + `<article data-postdeck><h1>Sixty headings</h1>${para(0)}` +
  Array.from({ length: 60 }, (_, i) => `<h2>Slide ${i + 1}</h2>${para(i)}${list(i)}` +
    (i % 5 == 0 ? `<img src="../examples/assets/primer_wave.png" alt="Waveform" width="1200" height="320">` : "") +
    (i == 30 ? `<iframe srcdoc="<p>Embedded</p>" title="Embed" width="400" height="200"></iframe>` : "")).join("") + "</article>";
const PAGES = [
  { name: "examples/full.html", path: "/examples/full.html", html: readFileSync(join(repo, "examples/full.html"), "utf8") },
  { name: "60 sections", path: "/bench/perf-sections.html", html: sections },
  { name: "60 h2 + 12 images + iframe", path: "/bench/perf-h2.html", html: h2split },
];
// Drop the page's postdeck script; inline the minified build at the end, with marks around it.
const instrument = (html) => html.replace(/<script[^>]*postdeck(\.min)?\.js[^>]*><\/script>/g, "") +
  `<script>window.__t0 = performance.now()</script><script>${minJs}</script>` +
  `<script>window.__tEval = performance.now(); addEventListener("DOMContentLoaded", () => { window.__tReady = document.querySelector(".pd-present") && performance.now() })</script>`;

/* ---------- one run ---------- */
async function measure(browser, pg) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.route(BASE + pg.path, (r) => r.fulfill({
    body: instrument(pg.html), contentType: "text/html",
    headers: { "cross-origin-opener-policy": "same-origin", "cross-origin-embedder-policy": "require-corp" },
  }));
  await page.addInitScript(() => {
    window.__long = [];
    try { new PerformanceObserver((l) => window.__long.push(...l.getEntries().map((e) => e.duration))).observe({ type: "longtask", buffered: true }); }
    catch (e) { window.__long = null; }
    console.groupCollapsed = console.log = console.warn = console.info = console.debug = console.groupEnd = () => {};
  });
  await page.goto(BASE + pg.path, { waitUntil: "load" });
  await page.waitForFunction(() => window.__tReady);
  const r = await page.evaluate(async () => {
    const t = (f) => { const a = performance.now(); f(); document.body.offsetHeight; return performance.now() - a; };
    const key = (k) => document.dispatchEvent(new KeyboardEvent("keydown", { key: k, code: "Key" + k.toUpperCase(), bubbles: true, cancelable: true }));
    const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
    const out = { init: __tReady - __t0, eval: __tEval - __t0 };
    await frame();
    const longBefore = window.__long ? window.__long.length : null;
    out.validate = t(() => postdeck.validate());
    await frame();
    out.start = t(() => postdeck.start(0));
    await frame();
    out.slideCount = postdeck.slides.length;
    let n = 0, total = 0, pos = () => postdeck.index + "/" + postdeck.step;
    for (let was = ""; was != pos() && n < 2000; n++) (was = pos()), (total += t(() => postdeck.next()));
    n--; // the last call did nothing
    out.nextCalls = n;
    out.next = total / n;
    await frame();
    postdeck.go(0);
    await frame();
    out.grid = t(() => key("g"));
    await frame();
    key("Escape");
    await frame();
    out.print = t(() => dispatchEvent(new Event("beforeprint")));
    dispatchEvent(new Event("afterprint"));
    postdeck.stop();
    await frame();
    out.longTasks = window.__long ? window.__long.length - longBefore : null;
    out.longTasksLoad = longBefore;
    return out;
  });
  await ctx.close();
  return r;
}

const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const round = (x) => (x == null ? null : +x.toFixed(2));

/* ---------- main ---------- */
const server = spawn(process.execPath, [join(repo, "scripts/serve.mjs"), String(PORT)], { cwd: repo, stdio: "ignore" });
await new Promise((r) => setTimeout(r, 500));
const results = { date, runs: RUNS, method: "Median of fresh-page runs. Milliseconds of main-thread work: the call plus forced style and layout, no paint. init = start of evaluating the inlined postdeck.min.js to the Present button existing at DOMContentLoaded. next = mean per next() call while stepping through every step and slide. grid = G key. print = the beforeprint handler (builds the print layout and fits every slide). longTasks = PerformanceObserver longtask entries (over 50 ms) during validate, start, next, grid and print (null where the browser has no longtask entries).", machine: {
  cpu: os.cpus()[0].model, cores: os.cpus().length, memoryGB: Math.round(os.totalmem() / 2 ** 30), os: `${os.type()} ${os.release()}`, node: process.version,
}, browsers: {}, pages: {}, sizes: {} };
try {
  for (const [name, type] of [["chromium", chromium], ["firefox", firefox]]) {
    const browser = await type.launch();
    results.browsers[name] = browser.version();
    for (const pg of PAGES) {
      const runs = [];
      for (let i = 0; i < RUNS; i++) runs.push(await measure(browser, pg));
      const keys = ["init", "eval", "validate", "start", "next", "grid", "print", "longTasks"];
      (results.pages[pg.name] ||= {})[name] = Object.fromEntries([
        ...keys.map((k) => [k, round(runs[0][k] == null ? null : median(runs.map((r) => r[k])))]),
        ["nextCalls", runs[0].nextCalls], ["slides", runs[0].slideCount],
      ]);
      process.stderr.write(`${name} ${pg.name}: ${JSON.stringify(results.pages[pg.name][name])}\n`);
    }
    await browser.close();
  }
} finally {
  server.kill();
}
for (const f of readdirSync(join(repo, "dist")).sort()) {
  const b = readFileSync(join(repo, "dist", f));
  results.sizes[f] = { min: b.length, gzip: gzipSync(b, { level: 9 }).length, brotli: brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length };
}
const dir = join(here, "results", date);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "perf.json"), JSON.stringify(results, null, 2) + "\n");

const ms = (x) => (x == null ? "n/a" : x < 1 ? x.toFixed(2) : x.toFixed(1));
console.log(`| Page | Browser | init | validate() | start | next() | grid | print prep | long tasks |\n|---|---|---|---|---|---|---|---|---|`);
for (const [p, byB] of Object.entries(results.pages))
  for (const [b, r] of Object.entries(byB))
    console.log(`| ${p} | ${b} ${results.browsers[b]} | ${ms(r.init)} | ${ms(r.validate)} | ${ms(r.start)} | ${ms(r.next)} | ${ms(r.grid)} | ${ms(r.print)} | ${r.longTasks ?? "n/a"} |`);
console.log(`\n| File | Minified | gzip | brotli |\n|---|---|---|---|`);
for (const [f, s] of Object.entries(results.sizes)) console.log(`| ${f} | ${s.min} | ${s.gzip} | ${s.brotli} |`);
console.log(`\nwrote ${join(dir, "perf.json")}`);
