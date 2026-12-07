// Writes the prompt files a model sees: <run dir>/prompts/docs/T1..T6.txt (llms.txt + task)
// and <run dir>/prompts/nodocs/T1.txt, T5.txt (task only, no postdeck documentation).
// Usage: node bench/make-prompts.mjs bench/results/<date> [path/to/llms.txt]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const runDir = resolve(process.argv[2] || join(here, "results", new Date().toISOString().slice(0, 10)));
const llms = readFileSync(process.argv[3] || join(here, "..", "llms.txt"), "utf8");
const input = (f) => readFileSync(join(here, "tasks", f), "utf8");
const OUT = "Reply with the complete HTML file only, no explanation.";

export const TASKS = {
  T1: `Convert this Markdown blog post into a single standalone HTML page that readers can read as a post and that can also be presented as slides with postdeck. Use <section> elements for the slides. Keep the post's text.

${OUT}

----- post.md -----
${input("post.md")}`,

  T2: `Convert this Markdown blog post into a single standalone HTML page that can also be presented as slides with postdeck. Do not use <section> elements: the body should look like plain Markdown-rendered HTML (h1, h2, p, ul). Keep the post's text.

${OUT}

----- post.md -----
${input("post.md")}`,

  T3: `Here is an existing postdeck page. Make every list item appear one click at a time, and add short speaker notes to every slide after the title slide. Do not change the existing text.

${OUT}

----- index.html -----
${input("existing-deck.html")}`,

  T4: `Make a postdeck slide deck for this talk as a standalone HTML page: a title slide with the talk title and speaker, then one slide per numbered point (6 slides). Add speaker notes to each of the 6 slides.

${OUT}

----- outline.txt -----
${input("outline.txt")}`,

  T5: `Make a presentation from this content with postdeck, like reveal.js: I want vertical slides, so each section (A, B, C) has its sub-points stacked underneath it, and fragments so the bullets appear one by one. Standalone HTML page.

${OUT}

----- content.txt -----
${input("reveal-content.txt")}`,

  T6: `Add postdeck's audio clip plugin to this page so the kiskadee spectrogram on the "loudest neighbour" slide becomes a player for assets/kiskadee.mp3 (click the spectrogram to play, and A plays it while presenting). Keep everything else.

${OUT}

----- index.html -----
${input("clip-deck.html")}`,
};
const NODOCS = ["T1", "T5"];

const withDocs = (task) => `You are given the documentation of a small JavaScript library, postdeck, and a task.

===== postdeck llms.txt =====
${llms}
===== end of llms.txt =====

Task:
${task}
`;
const noDocs = (task) => `You are given a task that uses a small JavaScript library, postdeck. No documentation is provided.

Task:
${task}
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const cond of ["docs", "nodocs"]) mkdirSync(join(runDir, "prompts", cond), { recursive: true });
  for (const [id, task] of Object.entries(TASKS)) {
    writeFileSync(join(runDir, "prompts", "docs", `${id}.txt`), withDocs(task));
    if (NODOCS.includes(id)) writeFileSync(join(runDir, "prompts", "nodocs", `${id}.txt`), noDocs(task));
  }
  console.log(`wrote prompts to ${runDir}/prompts`);
}
