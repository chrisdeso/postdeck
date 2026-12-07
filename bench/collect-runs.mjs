// Builds <run dir>/runs.json from Claude Code subagent transcripts: for each output file, the tools the
// subagent called, the model that answered, and the wall time from its first to its last transcript entry.
// Usage: node bench/collect-runs.mjs bench/results/<date> ~/.claude/projects/<project>/<session>/subagents
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const runDir = resolve(process.argv[2]);
const dir = process.argv[3];
const runs = {};
for (const f of readdirSync(dir).filter((n) => n.endsWith(".jsonl"))) {
  const lines = readFileSync(join(dir, f), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const first = lines.find((l) => l.type == "user");
  const prompt = JSON.stringify(first?.message?.content ?? "");
  const m = prompt.match(/outputs\/(\w+)\/(docs|nodocs)\/(T\d-r\d+)\.html/);
  if (!m || !prompt.includes(runDir)) continue;
  const key = `${m[1]}/${m[2]}/${m[3]}`;
  const tools = lines.filter((l) => l.type == "assistant").flatMap((l) => (Array.isArray(l.message?.content) ? l.message.content : []))
    .filter((c) => c.type == "tool_use").map((c) => c.name);
  const models = [...new Set(lines.filter((l) => l.type == "assistant" && l.message?.model).map((l) => l.message.model))];
  const ts = lines.map((l) => Date.parse(l.timestamp)).filter(Boolean);
  // A relaunched run leaves the failed attempt's transcript behind; keep the newest one.
  if (runs[key] && runs[key].end > Math.max(...ts)) continue;
  runs[key] = { end: Math.max(...ts), toolCalls: tools.length, toolNames: tools, models, durationS: +((Math.max(...ts) - Math.min(...ts)) / 1000).toFixed(1) };
}
const sorted = Object.fromEntries(Object.entries(runs).sort().map(([k, { end, ...r }]) => [k, r]));
writeFileSync(join(runDir, "runs.json"), JSON.stringify(sorted, null, 1) + "\n");
const odd = Object.entries(sorted).filter(([, r]) => r.toolNames.filter((n) => n != "SubagentHandback").join() != "Read,Write");
console.log(Object.keys(sorted).length, "runs;", odd.length ? "not exactly Read+Write: " + odd.map(([k, r]) => `${k} (${r.toolNames})`).join("; ") : "all made exactly one Read and one Write");
