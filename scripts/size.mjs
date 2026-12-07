// Fail if the built files exceed the size budget (minified bytes and gzip bytes).
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const budget = [
  ["dist/postdeck.min.js", 8192, 3584],
  ["dist/postdeck.min.css", Infinity, 1536],
  ["dist/postdeck-clip.min.js", Infinity, 1024],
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
