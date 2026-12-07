// Runs the benchmark prompts against an OpenAI-compatible chat server (Ollama, llama.cpp's llama-server,
// LM Studio, vLLM) and saves each reply's HTML where score.mjs looks for it:
//   <run dir>/outputs/<model slug>/<docs|nodocs>/T<n>-r<k>.html
// It also keeps each raw reply in <run dir>/raw/... and adds timing and token counts to <run dir>/runs.json.
// Existing outputs are skipped, so an interrupted run can be resumed with the same command.
//
// Usage: node bench/run-local.mjs --model <name> [options]
//   --base-url <url>      default http://localhost:11434/v1 (Ollama)
//   --model <name>        model name the server knows, e.g. "bonsai:27b" (required)
//   --slug <dir>          output directory name, default: the model name with other characters as "-"
//   --runs <n>            runs per task, default 3
//   --tasks T1,T3         default: every task with a prompt file
//   --docs / --nodocs     which prompts to run; give both for both; default --docs
//   --run-dir <dir>       default bench/results/<today>; prompts are written there if missing
//   --temperature <t>     default 0.2
//   --max-tokens <n>      default 16384
//   --timeout <s>         per request, default 1800
//   --api-key-env <NAME>  environment variable with a bearer token, default OPENAI_API_KEY (sent only if set)
//   --force               overwrite existing outputs
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import http from "node:http";
import https from "node:https";

const here = dirname(fileURLToPath(import.meta.url));

function args(argv) {
  const o = { docs: false, nodocs: false, force: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) throw new Error(`unexpected argument ${a}`);
    const k = a.slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase());
    if (["docs", "nodocs", "force", "help"].includes(k)) o[k] = true;
    else if (i + 1 < argv.length) o[k] = argv[++i];
    else throw new Error(`${a} needs a value`);
  }
  return o;
}

// The HTML in a reply: a reasoning block is dropped, then the largest fenced block that holds markup,
// else the text from <!doctype or <html to the last </html>, else the whole reply.
export function extractHtml(reply) {
  const text = reply.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fences = [...text.matchAll(/```[\w-]*[^\S\n]*\n([\s\S]*?)\n?```/g)].map((m) => m[1]).filter((b) => /<[a-z!]/i.test(b));
  if (fences.length) return fences.sort((a, b) => b.length - a.length)[0].trim() + "\n";
  const start = text.search(/<!doctype html|<html[\s>]/i), end = text.toLowerCase().lastIndexOf("</html>");
  if (start >= 0) return text.slice(start, end > start ? end + 7 : undefined).trim() + "\n";
  return text + "\n";
}

// POST JSON with node:http(s). fetch() is not used because its default 300 s headers timeout cuts off
// a slow local model before a non-streaming reply arrives.
function post(url, body, headers, timeoutS) {
  return new Promise((ok, fail) => {
    const u = new URL(url), lib = u.protocol == "https:" ? https : http, data = JSON.stringify(body);
    const req = lib.request(u, { method: "POST", headers: { "content-type": "application/json", "content-length": Buffer.byteLength(data), ...headers } }, (res) => {
      let s = "";
      res.setEncoding("utf8");
      res.on("data", (c) => (s += c));
      res.on("end", () => {
        clearTimeout(timer);
        if (res.statusCode >= 400) return fail(new Error(`HTTP ${res.statusCode}: ${s.slice(0, 300)}`));
        try { ok(JSON.parse(s)); } catch (e) { fail(new Error(`not JSON: ${s.slice(0, 300)}`)); }
      });
    });
    const timer = setTimeout(() => req.destroy(new Error(`no reply after ${timeoutS} s`)), timeoutS * 1000);
    req.on("error", (e) => (clearTimeout(timer), fail(e)));
    req.end(data);
  });
}

async function main() {
  const o = args(process.argv.slice(2));
  if (o.help || !o.model) {
    console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\nimport")[0].replace(/^\/\/ ?/gm, ""));
    process.exit(o.help ? 0 : 1);
  }
  const base = (o.baseUrl || "http://localhost:11434/v1").replace(/\/+$/, "");
  const slug = o.slug || o.model.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-|-$/g, "");
  const runDir = resolve(o.runDir || join(here, "results", new Date().toISOString().slice(0, 10)));
  const runs = +(o.runs || 3), temperature = +(o.temperature ?? 0.2), maxTokens = +(o.maxTokens || 16384), timeoutS = +(o.timeout || 1800);
  const conds = [o.docs && "docs", o.nodocs && "nodocs"].filter(Boolean);
  if (!conds.length) conds.push("docs");
  const key = process.env[o.apiKeyEnv || "OPENAI_API_KEY"];
  const headers = key ? { authorization: `Bearer ${key}` } : {};

  if (!existsSync(join(runDir, "prompts", "docs"))) {
    const r = spawnSync(process.execPath, [join(here, "make-prompts.mjs"), runDir], { stdio: "inherit" });
    if (r.status) process.exit(r.status);
  }
  const metaFile = join(runDir, "runs.json");
  const meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, "utf8")) : {};
  const wanted = o.tasks ? o.tasks.split(",").map((t) => t.trim().toUpperCase()) : null;
  let done = 0, failed = 0;

  for (const docs of conds) {
    const pdir = join(runDir, "prompts", docs);
    const tasks = readdirSync(pdir).filter((n) => /^T\d\.txt$/.test(n)).map((n) => n.slice(0, 2)).filter((t) => !wanted || wanted.includes(t)).sort();
    const outDir = join(runDir, "outputs", slug, docs), rawDir = join(runDir, "raw", slug, docs);
    mkdirSync(outDir, { recursive: true });
    mkdirSync(rawDir, { recursive: true });
    for (const task of tasks) {
      const prompt = readFileSync(join(pdir, `${task}.txt`), "utf8");
      for (let k = 1; k <= runs; k++) {
        const name = `${task}-r${k}`, file = join(outDir, `${name}.html`), id = `${slug}/${docs}/${name}`;
        if (existsSync(file) && !o.force) { console.log(`skip ${id} (exists)`); continue; }
        const t0 = Date.now();
        process.stdout.write(`${id} ... `);
        try {
          const res = await post(`${base}/chat/completions`, {
            model: o.model, messages: [{ role: "user", content: prompt }], temperature, max_tokens: maxTokens, stream: false,
          }, headers, timeoutS);
          const durationS = +((Date.now() - t0) / 1000).toFixed(1);
          const choice = res.choices?.[0] || {}, msg = choice.message || {};
          const reply = msg.content || "";
          writeFileSync(join(rawDir, `${name}.json`), JSON.stringify(res, null, 1) + "\n");
          writeFileSync(file, extractHtml(reply));
          const u = res.usage || {};
          meta[id] = {
            modelId: res.model || o.model, baseUrl: base, temperature, maxTokens, durationS,
            promptTokens: u.prompt_tokens ?? null, completionTokens: u.completion_tokens ?? null,
            finishReason: choice.finish_reason ?? null, toolCalls: null, toolNames: null,
          };
          writeFileSync(metaFile, JSON.stringify(Object.fromEntries(Object.entries(meta).sort()), null, 1) + "\n");
          const warn = choice.finish_reason == "length" ? "  (cut off at max_tokens or the context length)" : reply ? "" : "  (empty reply)";
          console.log(`${durationS} s, ${u.completion_tokens ?? "?"} tokens out${warn}`);
          done++;
        } catch (e) {
          console.log(`failed: ${e.message || e.code || e}`);
          failed++;
        }
      }
    }
  }
  console.log(`\n${done} written, ${failed} failed. Next:\n  node bench/score.mjs ${runDir}\n  node bench/chart.mjs ${runDir}`);
  if (failed) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => (console.error(e.message), process.exit(1)));
