// Fail if the built files exceed the size budget (minified bytes and gzip bytes).
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

// Strings are about a third of the minified JS. The JS budget went from 16384 / 7168 to
// 16700 / 7318 for the plain rgb() colour path, the PD011 warning and the speaker preview size,
// then to 16800 / 7340 so the toolbar takes --pd-accent from the deck root.
// Gzip output differs between Node releases (zlib builds): the same 16737 B file is 7326 B on
// one and 7355 B on another, so the gzip limits leave about 1% for that. Minified bytes are exact.
// The CSS budget went up after 0.1.0: the stage and toolbar resets that keep page CSS
// from moving, clipping or restyling them are !important declarations.
const budget = [
  ["dist/postdeck.min.js", 16800, 7420],
  ["dist/postdeck.min.css", 5900, 1900],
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
// The @chrisdeso/ scope in the URLs added about 90 B, hence 6200 rather than 6000.
// llms.txt should fit a small context window: about 1,500 tokens at 4 bytes per token.
const llms = readFileSync("llms.txt").length;
const llmsOk = llms <= 6200;
failed ||= !llmsOk;
console.log(`${llmsOk ? "ok  " : "FAIL"} llms.txt: ${llms} B (max 6200)`);
process.exit(failed ? 1 : 0);
