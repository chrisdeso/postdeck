// Fail if the built files exceed the size budget (minified bytes and gzip bytes).
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

// Budget for 0.1.0, about 5% above the measured sizes. The first target (8 KB min,
// 3.5 KB gzip) came from the reference engine, which had no validator, speaker
// controls, ARIA handling, h2 splitting, fit-to-stage or overview grid. Strings
// (UI markup, labels, validator fixes) are about a third of the minified file.
const budget = [
  ["dist/postdeck.min.js", 16 * 1024, 7 * 1024],
  ["dist/postdeck.min.css", 5 * 1024, 1800],
  ["dist/postdeck-clip.min.js", 2 * 1024, 1024],
];
let failed = false;
for (const [file, maxMin, maxGz] of budget) {
  // strip the sourcemap comment so it does not count
  const buf = Buffer.from(readFileSync(file, "utf8").replace(/\n\/[*/]# sourceMappingURL=.*$/s, ""));
  const gz = gzipSync(buf, { level: 9 }).length;
  const ok = buf.length <= maxMin && gz <= maxGz;
  failed ||= !ok;
  console.log(`${ok ? "ok  " : "FAIL"} ${file}: ${buf.length} B min (max ${maxMin}), ${gz} B gzip (max ${maxGz})`);
}
process.exit(failed ? 1 : 0);
