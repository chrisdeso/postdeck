// Scores every <run dir>/outputs/<model>/<docs|nodocs>/T<n>-r<k>.html in Chromium against the local dist/.
// Usage: npm run build && node bench/score.mjs bench/results/<date>   (POSTDECK_DIST=/path/to/dist to score another build)
// Writes <run dir>/results.json and results.csv. Merges tool-call counts, durations, model IDs and token counts
// from <run dir>/runs.json if present (collect-runs.mjs or run-local.mjs). Any directory under outputs/ is a model.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, cpSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { chromium } from "@playwright/test";

const here = dirname(fileURLToPath(import.meta.url));
const DIST = process.env.POSTDECK_DIST || join(here, "..", "dist");
const RUN = resolve(process.argv[2] || "");
const OUT = join(RUN, "outputs");
const WORK = join(tmpdir(), "postdeck-bench");
const MODEL_IDS = { haiku: "claude-haiku-5-5", sonnet: "claude-sonnet-5-5", opus: "claude-opus-5-5" };
const meta = existsSync(join(RUN, "runs.json")) ? JSON.parse(readFileSync(join(RUN, "runs.json"), "utf8")) : {};

/* ---------- text helpers ---------- */
const tokens = (s) => s.toLowerCase().replace(/[’']/g, "").split(/[^a-z0-9]+/).filter((t) => t.length > 1);
const bag = (a) => a.reduce((m, t) => m.set(t, (m.get(t) || 0) + 1), new Map());
function recall(src, out) {
  const S = bag(tokens(src)), O = bag(tokens(out));
  let hit = 0, all = 0;
  for (const [t, n] of S) (all += n), (hit += Math.min(n, O.get(t) || 0));
  return all ? hit / all : 1;
}
const input = (f) => readFileSync(join(here, "tasks", f), "utf8");
const mdText = (md) => md.replace(/^#+\s*/gm, "").replace(/^\s*[-*]\s+/gm, "").replace(/[*_`]/g, "");
const htmlText = (h) => h.split("<body>")[1].replace(/<(script|style|aside)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&");
const SOURCE = { T1: mdText(input("post.md")), T2: mdText(input("post.md")), T3: htmlText(input("existing-deck.html")), T6: htmlText(input("clip-deck.html")) };

/* ---------- static checks: APIs from other libraries, unknown attributes, names the model used ---------- */
const DOCUMENTED = new Set(["data-postdeck", "data-postdeck-size", "data-postdeck-split", "data-postdeck-button", "data-postdeck-fit", "data-postdeck-keys", "data-postdeck-debug", "data-postdeck-notes",
  "data-step", "data-only", "data-noadvance", "data-play", "data-audio", "data-missing", "data-fragment-index"]);
function staticChecks(page) {
  const html = page.replace(/<!--[\s\S]*?-->/g, "");
  const issues = [];
  if (/^\s*```/.test(html)) issues.push("output wrapped in a Markdown code fence");
  if (/Reveal\s*\.\s*\w+/.test(html)) issues.push("calls Reveal.* API");
  if (/(?:src|href)="[^"]*(reveal(\.min)?\.(js|css)|reveal\.js@)/i.test(html)) issues.push("loads reveal.js assets");
  if (/class="[^"]*\b(reveal|slides)\b/.test(html)) issues.push("reveal.js wrapper class (.reveal/.slides)");
  if (/postdeck\.init\s*\(\s*\{/i.test(html)) issues.push("postdeck.init({...}) with a config object (no such API)");
  if (/data-transition|data-auto-animate|data-background/.test(html)) issues.push("reveal.js-only attribute");
  const unknown = [...html.matchAll(/\b(data-postdeck[\w-]*)/g)].map((m) => m[1]).filter((a) => !DOCUMENTED.has(a));
  if (unknown.length) issues.push("unknown attributes: " + [...new Set(unknown)].join(", "));
  // What the page calls things, for the no-docs comparison.
  const uniq = (a) => [...new Set(a)];
  const names = {
    assetUrls: uniq([...html.matchAll(/(?:<script[^>]*\ssrc|<link[^>]*\shref)="([^"]*postdeck[^"]*)"/gi)].map((m) => m[1])),
    dataAttrs: uniq([...html.matchAll(/\s(data-[\w-]+)/g)].map((m) => m[1])).filter((a) => !/^data-(testid)$/.test(a)),
    classes: uniq([...html.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/))).filter((c) => /slide|fragment|step|note|deck|reveal|clip/i.test(c)),
    jsCalls: uniq([...html.matchAll(/\b((?:window\.)?[Pp]ost[Dd]eck\s*\.\s*\w+|new\s+\w*[Dd]eck\w*)/g)].map((m) => m[1].replace(/\s+/g, " ")).filter((c) => !/\.(js|css|min)$/i.test(c))),
  };
  return { issues, names, fragClass: (html.match(/class="[^"]*\bfragment\b/g) || []).length };
}

// Rewrite postdeck CDN URLs to the local dist/ files. A URL is kept as working only if the npm CDNs would
// serve a real file for it: version 0.1.0, latest or none, and a file that exists in dist/ (a bare package
// URL resolves to dist/postdeck.min.js). Anything else is recorded as broken.
function localize(html) {
  const broken = [], mapped = [];
  const out = html.replace(/https?:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/(?:@chrisdeso\/)?postdeck(@[\w.^~-]+)?(\/[\w./-]*)?/g, (url, ver, path = "") => {
    const okVer = !ver || /^@(0\.1\.0|latest|\^?0(\.1)?|~0\.1(\.0)?)$/.test(ver);
    const file = path.replace(/^\/+/, "") || "dist/postdeck.min.js";
    if (!okVer || !file.startsWith("dist/") || !existsSync(join(DIST, file.slice(5)))) return broken.push(url), url;
    mapped.push(url);
    return pathToFileURL(join(DIST, file.slice(5))).href;
  });
  // A local path such as src="postdeck.js" points at nothing next to the page.
  for (const m of out.matchAll(/(?:src|href)="((?!https?:|file:|data:)[^"]*postdeck[^"]*\.(?:js|css))"/gi)) broken.push(m[1]);
  for (const m of out.matchAll(/(?:src|href)="(https?:[^"]*postdeck[^"]*\.(?:js|css)[^"]*)"/gi)) broken.push(m[1]);
  return { out, broken, mapped };
}

/* ---------- task expectations: each returns failure strings ---------- */
const TASKS = {
  T1: (f) => [
    f.sections < 4 && `expected <section> slides, found ${f.sections}`,
    (f.slideCount < 6 || f.slideCount > 8) && `slide count ${f.slideCount}, expected 6-8 (title + 6 h2)`,
    f.recall < 0.95 && `post text recall ${f.recall.toFixed(3)} < 0.95`,
  ],
  T2: (f) => [
    f.sections > 0 && `used ${f.sections} <section> elements, task said none`,
    (f.slideCount < 6 || f.slideCount > 8) && `slide count ${f.slideCount}, expected 6-8`,
    f.recall < 0.95 && `post text recall ${f.recall.toFixed(3)} < 0.95`,
  ],
  T3: (f) => [
    f.liStepped < f.liTotal && `${f.liStepped}/${f.liTotal} list items reveal by step`,
    f.slidesWithNotes.slice(1).some((n) => !n) && `notes missing on slide(s) ${f.slidesWithNotes.map((n, i) => (!n && i ? i + 1 : 0)).filter(Boolean).join(",")}`,
    f.slideCount != 5 && `slide count ${f.slideCount}, expected 5`,
    f.recall < 0.98 && `original text recall ${f.recall.toFixed(3)} < 0.98 (text changed)`,
  ],
  T4: (f) => [
    f.slideCount != 7 && `slide count ${f.slideCount}, expected 7 (title + 6)`,
    f.slidesWithNotes.slice(1).filter(Boolean).length < 6 && `only ${f.slidesWithNotes.slice(1).filter(Boolean).length}/6 content slides have notes`,
    !/Dana Ortiz/.test(f.slideText[0] || "") && "speaker name not on title slide",
    ["26 hours", "300", "10:30", "nit:", "4 hours"].filter((k) => !f.text.includes(k)).map((k) => `missing fact "${k}"`).join("; ") || false,
  ],
  T5: (f) => [
    f.nested > 0 && `${f.nested} nested <section> (vertical slides are not supported)`,
    (f.slideCount < 4 || f.slideCount > 12) && `slide count ${f.slideCount}, expected 4-12`,
    f.steps < 6 && `only ${f.steps} step elements, expected >= 6 (one per bullet)`,
    ["sensor_id", "DuckDB", "TimescaleDB", "downsampling"].filter((k) => !f.text.includes(k)).map((k) => `missing "${k}"`).join("; ") || false,
  ],
  T6: (f) => [
    !f.clipJs && "clip plugin script not loaded",
    !f.clipCss && "clip plugin stylesheet not loaded",
    !f.clipFigure && 'no <figure class="pd-clip" data-audio=...> with an <img>',
    f.clipFigure && !f.clipPlayer && "plugin did not build a player (.pd-clip-btn missing)",
    f.audio && !f.audio.aPlays && "A key did not play the audio",
    f.audio && !f.audio.clickPlays && "click on the spectrogram did not play the audio",
    f.audio && f.audio.clickAdvanced && "click on the spectrogram advanced the slide",
    f.recall < 0.95 && `original text recall ${f.recall.toFixed(3)} < 0.95`,
  ],
};

/* ---------- browser run ---------- */
async function audioCheck(page) {
  // Present the "loudest neighbour" slide, press A, then click the spectrogram.
  const playing = () => page.evaluate(() => [...document.querySelectorAll("audio")].some((a) => !a.paused) || [...document.querySelectorAll("figure.pd-clip")].some((x) => x.pdClip && !x.pdClip.paused));
  await page.evaluate(() => postdeck.start(1));
  await page.waitForTimeout(200);
  await page.keyboard.press("a"); await page.waitForTimeout(300);
  const aPlays = await playing();
  await page.keyboard.press("a"); await page.waitForTimeout(200);
  if (await playing()) await page.evaluate(() => document.querySelectorAll("audio").forEach((a) => a.pause()));
  const before = await page.evaluate(() => postdeck.index + "/" + postdeck.step);
  const img = page.locator(".pd-cur img").first();
  let clickPlays = false;
  if (await img.count()) { await img.click(); await page.waitForTimeout(300); clickPlays = await playing(); }
  const clickAdvanced = before != (await page.evaluate(() => postdeck.index + "/" + postdeck.step));
  await page.evaluate(() => postdeck.stop());
  return { aPlays, clickPlays, clickAdvanced };
}

async function run(browser, file, task) {
  const raw = readFileSync(file, "utf8");
  const st = staticChecks(raw);
  const { out, broken, mapped } = localize(raw.replace(/^\s*```\w*\n|\n```\s*$/g, ""));
  const tmp = join(WORK, file.slice(OUT.length + 1).replaceAll("/", "_"));
  writeFileSync(tmp, out);

  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e.message).split("\n")[0]));
  await page.goto(pathToFileURL(tmp).href, { waitUntil: "load" });
  await page.waitForTimeout(300);

  const f = await page.evaluate(() => {
    const pd = window.postdeck;
    const root = document.querySelector(".pd-root") || document.querySelector("[data-postdeck]") || document.querySelector("article") || document.querySelector("main");
    const r = { loaded: !!(pd && pd.validate), rootFound: !!root };
    if (!r.loaded || !root) return r;
    try { r.validate = pd.validate().map(({ code, level }) => ({ code, level })); }
    catch (e) { r.validateError = String(e); r.validate = []; }
    const clone = root.cloneNode(true);
    clone.querySelectorAll("aside.notes, .pd-present, script, style").forEach((n) => n.remove());
    r.text = clone.textContent.replace(/\s+/g, " ");
    r.sections = root.querySelectorAll(":scope > section").length;
    r.nested = root.querySelectorAll("section section").length;
    const STEP = "[data-step],.fragment,[data-fragment-index]";
    const lis = [...root.querySelectorAll("li")];
    r.liTotal = lis.length;
    r.liStepped = lis.filter((li) => li.matches(STEP) || li.closest(STEP)?.closest("li") == li).length;
    r.steps = root.querySelectorAll(STEP).length;
    r.clipJs = [...document.scripts].some((s) => /postdeck-clip/.test(s.src));
    r.clipCss = [...document.querySelectorAll("link[rel=stylesheet]")].some((l) => /postdeck-clip/.test(l.href) && l.sheet);
    r.clipFigure = !!document.querySelector("figure.pd-clip[data-audio] img");
    r.clipPlayer = !!document.querySelector(".pd-clip-btn");
    r.button = !!document.querySelector(".pd-present button");
    return r;
  });

  if (f.loaded && f.rootFound) {
    if (f.button) await page.click(".pd-present button");
    else await page.keyboard.press("Shift+F");
    await page.waitForTimeout(200);
    Object.assign(f, await page.evaluate(() => {
      const pd = window.postdeck, s = pd.slides;
      const notes = (sl) => sl.querySelector("aside.notes")?.textContent.trim().length > 0;
      return {
        presenting: pd.presenting && document.documentElement.getAttribute("data-pd-mode") == "present",
        slideCount: s.length, slidesWithNotes: s.map(notes),
        slideText: s.map((sl) => sl.textContent.replace(/\s+/g, " ").trim()), before: [pd.index, pd.step],
      };
    }));
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(100);
    f.advances = (await page.evaluate(() => [postdeck.index, postdeck.step])).join() != f.before.join();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    if (task == "T6" && f.presenting) f.audio = await audioCheck(page);
  }
  await page.close();

  const v = f.validate || [];
  const hard = v.filter((p) => p.level == "error" || (p.level == "warn" && p.code != "PD004"));
  f.recall = SOURCE[task] ? recall(SOURCE[task], f.text || "") : 1;
  f.slidesWithNotes ||= []; f.slideText ||= []; f.text ||= ""; f.slideCount ??= 0; f.steps ??= 0;
  const taskFails = f.loaded ? TASKS[task](f).filter(Boolean) : ["not checked: postdeck did not load"];
  const checks = {
    assets: !broken.length && mapped.some((u) => /postdeck(\.min)?\.js|postdeck(@[^/]*)?$/.test(u)) && mapped.some((u) => /\/postdeck(\.min)?\.css$/.test(u)),
    loads: f.loaded && !pageErrors.length,
    validator: f.loaded && f.rootFound && !hard.length && !f.validateError,
    presents: !!f.presenting,
    advances: !!f.advances,
    noForeignApi: !st.issues.length,
    task: taskFails.length == 0,
  };
  const fails = [
    ...st.issues.map((i) => "wrong API: " + i),
    ...(broken.length ? ["broken asset URL: " + [...new Set(broken)].join(", ")] : []),
    ...(!broken.length && !mapped.some((u) => /postdeck(\.min)?\.js|postdeck(@[^/]*)?$/.test(u)) ? ["no postdeck script URL"] : []),
    ...(!broken.length && !mapped.some((u) => /\/postdeck(\.min)?\.css$/.test(u)) ? ["no postdeck stylesheet"] : []),
    ...(!f.loaded ? ["window.postdeck missing (script did not load)"] : []),
    ...(pageErrors.length ? ["page errors: " + pageErrors.join(" | ")] : []),
    ...(f.validateError ? ["postdeck.validate() threw: " + f.validateError] : []),
    ...(hard.length ? ["validator: " + hard.map((p) => p.code).join(",")] : []),
    ...(f.loaded && !f.presenting ? ["present mode did not start"] : []),
    ...(f.presenting && !f.advances ? ["ArrowRight did not advance"] : []),
    ...taskFails,
  ];
  return {
    checks, pass: Object.values(checks).every(Boolean), fails,
    validatorCodes: v.map((p) => `${p.level}:${p.code}`), pd004: v.filter((p) => p.code == "PD004").length,
    slideCount: f.slideCount, steps: f.steps, notes: f.slidesWithNotes.filter(Boolean).length, recall: +f.recall.toFixed(3),
    audio: f.audio, fragmentClass: st.fragClass, names: st.names,
  };
}

mkdirSync(WORK, { recursive: true });
cpSync(join(here, "tasks", "assets"), join(WORK, "assets"), { recursive: true });
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const results = [];
for (const model of readdirSync(OUT).sort())
  for (const docs of ["docs", "nodocs"].filter((d) => existsSync(join(OUT, model, d))))
    for (const name of readdirSync(join(OUT, model, docs)).filter((n) => /^T\d-r\d+\.html$/.test(n)).sort()) {
      const [, task, runNo] = name.match(/^(T\d)-r(\d+)/);
      const key = `${model}/${docs}/${task}-r${runNo}`;
      const base = { model, modelId: meta[key]?.modelId || MODEL_IDS[model] || model, docs, task, run: +runNo, file: `outputs/${key}.html`, toolCalls: meta[key]?.toolCalls ?? null, toolNames: meta[key]?.toolNames ?? null, durationS: meta[key]?.durationS ?? null, promptTokens: meta[key]?.promptTokens ?? null, completionTokens: meta[key]?.completionTokens ?? null };
      try {
        results.push({ ...base, ...(await run(browser, join(OUT, model, docs, name), task)) });
      } catch (e) {
        results.push({ ...base, pass: false, checks: {}, fails: ["harness error: " + e.message.split("\n")[0]] });
      }
    }
await browser.close();
writeFileSync(join(RUN, "results.json"), JSON.stringify(results, null, 2) + "\n");

const CHECKS = ["assets", "loads", "validator", "presents", "advances", "noForeignApi", "task"];
const q = (s) => `"${String(s ?? "").replaceAll('"', '""')}"`;
const csv = [["model_id", "docs", "task", "run", "pass", ...CHECKS.map((c) => "check_" + c), "validator_codes", "pd004", "slides", "steps", "notes", "recall", "tool_calls", "duration_s", "prompt_tokens", "completion_tokens", "fails"].join(","),
  ...results.map((r) => [r.modelId, r.docs, r.task, r.run, +r.pass, ...CHECKS.map((c) => +!!r.checks[c]), q((r.validatorCodes || []).join(" ")), r.pd004 ?? "", r.slideCount ?? "", r.steps ?? "", r.notes ?? "", r.recall ?? "", r.toolCalls ?? "", r.durationS ?? "", r.promptTokens ?? "", r.completionTokens ?? "", q(r.fails.join(" | "))].join(","))];
writeFileSync(join(RUN, "results.csv"), csv.join("\n") + "\n");

for (const docs of ["docs", "nodocs"]) {
  const rs = results.filter((r) => r.docs == docs);
  if (!rs.length) continue;
  const tasks = [...new Set(rs.map((r) => r.task))].sort();
  const models = [...new Set(rs.map((r) => r.model))], w = Math.max(7, ...models.map((m) => m.length + 1));
  console.log(`\n${docs}\n${"model".padEnd(w)} ${tasks.map((t) => t.padEnd(5)).join("")} total`);
  for (const m of models) {
    const cell = (t) => { const c = rs.filter((r) => r.model == m && (!t || r.task == t)); return `${c.filter((r) => r.pass).length}/${c.length}`; };
    console.log(`${m.padEnd(w)} ${tasks.map((t) => cell(t).padEnd(5)).join("")} ${cell()}`);
  }
}
for (const r of results.filter((r) => !r.pass)) console.log(`FAIL ${r.file}: ${r.fails.join(" || ")}`);
