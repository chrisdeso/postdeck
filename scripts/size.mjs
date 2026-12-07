// Fail if the built files exceed the size budget (minified bytes and gzip bytes).
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

// About 5% above the 0.1.0 sizes. Strings are about a third of the minified JS.
const budget = [
  ["dist/postdeck.min.js", 16 * 1024, 7 * 1024],
  ["dist/postdeck.min.css", 5 * 1024, 1800],
  ["dist/postdeck-clip.min.js", 2 * 1024, 1024],
];
let failed = false;
for (const [file, maxMin, maxGz] of budget) {
  const buf = readFileSync(file);
  const gz = gzipSync(buf, { level: 9 }).length;
  const ok = buf.length <= maxMin && gz <= maxGz;
  failed ||= !ok;
  console.log(`${ok ? "ok  " : "FAIL"} ${file}: ${buf.length} B min (max ${maxMin}), ${gz} B gzip (max ${maxGz})`);
}
// llms.txt should fit a small context window: about 1,500 tokens at 4 bytes per token.
const llms = readFileSync("llms.txt").length;
const llmsOk = llms <= 6000;
failed ||= !llmsOk;
console.log(`${llmsOk ? "ok  " : "FAIL"} llms.txt: ${llms} B (max 6000)`);
process.exit(failed ? 1 : 0);
