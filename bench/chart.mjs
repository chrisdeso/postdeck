// Draws <run dir>/pass-rates.svg from <run dir>/results.json: one bar per model for each task,
// with llms.txt and without docs. Static SVG on a solid light background so it reads in light and dark themes.
// Usage: node bench/chart.mjs bench/results/<date>
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const RUN = resolve(process.argv[2] || "");
const results = JSON.parse(readFileSync(join(RUN, "results.json"), "utf8"));
const date = RUN.split("/").pop();

// Categorical slots of the dataviz reference palette (validated all-pairs, light surface), in order.
// Claude models keep their slot; any other model directory (a local model, say) takes the next free one.
const PALETTE = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"];
const KNOWN = { haiku: ["Haiku", "claude-haiku-5-5"], sonnet: ["Sonnet", "claude-sonnet-5-5"], opus: ["Opus", "claude-opus-5-5"] };
const all = [...new Set(results.map((r) => r.model))];
const keys = [...Object.keys(KNOWN).filter((k) => all.includes(k)), ...all.filter((k) => !(k in KNOWN)).sort()];
const MODELS = keys.slice(0, PALETTE.length).map((key, i) => {
  const id = KNOWN[key]?.[1] || results.find((r) => r.model == key).modelId || key;
  return { key, name: KNOWN[key]?.[0] || id, id, color: PALETTE[i] };
});
const claudeOnly = MODELS.every((m) => m.key in KNOWN);
const TASK_NAMES = {
  T1: "T1 Post to <section> slides", T2: "T2 Post split at h2", T3: "T3 Add steps and notes",
  T4: "T4 Outline to talk", T5: "T5 reveal.js-style request", T6: "T6 Add the audio plugin",
};
const GROUPS = [
  { docs: "docs", title: "With llms.txt in the prompt" },
  { docs: "nodocs", title: "Without docs" },
].map((g) => ({ ...g, tasks: [...new Set(results.filter((r) => r.docs == g.docs).map((r) => r.task))].sort() }))
  .filter((g) => g.tasks.length);

const C = { surface: "#fcfcfb", text: "#0b0b0b", text2: "#52514e", grid: "#e4e3df", axis: "#b9b8b3" };
const W = 760, LEFT = 220, RIGHT = 70, PLOT = W - LEFT - RIGHT, BAR = 9, GAP = 2, ROWPAD = 12;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const x = (p) => LEFT + p * PLOT;
const out = [];
let y = 28;
out.push(`<text x="20" y="${y}" font-size="17" font-weight="600" fill="${C.text}">Share of runs that passed every check</text>`);
y += 20;
out.push(`<text x="20" y="${y}" font-size="12.5" fill="${C.text2}">postdeck llms.txt benchmark, ${date}. ${claudeOnly ? "Claude models as Claude Code subagents. " : ""}Label: passed / runs.</text>`);
y += 26;
let lx = 20;
for (const m of MODELS) {
  const label = m.name == m.id ? m.id : `${m.name} (${m.id})`;
  if (lx > 20 && lx + 15 + label.length * 6.6 > W - 20) (lx = 20), (y += 18);
  out.push(`<rect x="${lx}" y="${y - 9}" width="10" height="10" rx="2" fill="${m.color}"/>`);
  out.push(`<text x="${lx + 15}" y="${y}" font-size="12.5" fill="${C.text}">${esc(label)}</text>`);
  lx += 15 + label.length * 6.6 + 22;
}
y += 18;
const plotTop = y;
const bars = [];
for (const g of GROUPS) {
  y += 22;
  bars.push(`<text x="20" y="${y}" font-size="13" font-weight="600" fill="${C.text}">${esc(g.title)}</text>`);
  y += 8;
  for (const t of g.tasks) {
    const rows = MODELS.map((m) => results.filter((r) => r.docs == g.docs && r.task == t && r.model == m.key));
    const h = MODELS.length * BAR + (MODELS.length - 1) * GAP;
    y += ROWPAD;
    bars.push(`<text x="${LEFT - 12}" y="${y + h / 2 + 4}" font-size="12.5" text-anchor="end" fill="${C.text}">${esc(TASK_NAMES[t] || t)}</text>`);
    MODELS.forEach((m, i) => {
      const rs = rows[i], n = rs.length, k = rs.filter((r) => r.pass).length;
      const by = y + i * (BAR + GAP), w = n ? (k / n) * PLOT : 0;
      // Bar anchored at 0 with a 4px rounded data end on the right.
      if (w > 0) {
        const r = Math.min(4, w);
        bars.push(`<path d="M${LEFT},${by} h${w - r} a${r},${r} 0 0 1 ${r},${r} v${BAR - 2 * r} a${r},${r} 0 0 1 -${r},${r} h-${w - r} z" fill="${m.color}"><title>${esc(`${m.name}, ${t}, ${g.docs}: ${k}/${n}`)}</title></path>`);
      }
      bars.push(`<text x="${LEFT + w + 6}" y="${by + BAR - 1}" font-size="10.5" fill="${C.text2}">${n ? `${k}/${n}` : "not run"}</text>`);
    });
    y += h;
  }
  y += 6;
}
const plotBottom = y + 6;
const grid = [0, 0.25, 0.5, 0.75, 1].map((p) =>
  `<line x1="${x(p)}" y1="${plotTop}" x2="${x(p)}" y2="${plotBottom}" stroke="${p ? C.grid : C.axis}" stroke-width="1"/>` +
  `<text x="${x(p)}" y="${plotBottom + 16}" font-size="11.5" text-anchor="middle" fill="${C.text2}">${p * 100}%</text>`);
y = plotBottom + 36;
const axisTitle = `<text x="${x(0.5)}" y="${y}" font-size="12" text-anchor="middle" fill="${C.text2}">Runs that passed (% of runs for that model and task)</text>`;
const H = y + 16;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" role="img" aria-labelledby="t">
<title id="t">postdeck llms.txt benchmark: pass rate per task and model, with and without docs</title>
<rect width="${W}" height="${H}" rx="6" fill="${C.surface}"/>
${grid.join("\n")}
${out.join("\n")}
${bars.join("\n")}
${axisTitle}
</svg>
`;
writeFileSync(join(RUN, "pass-rates.svg"), svg);
console.log(`wrote ${join(RUN, "pass-rates.svg")} (${W}x${H})`);
