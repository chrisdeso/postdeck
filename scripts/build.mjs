// Build dist/ with esbuild: classic script, ESM, CSS and the clip plugin. Plain files for reading, .min for the CDN.
import { build } from "esbuild";
import { readFileSync, rmSync } from "node:fs";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const src = readFileSync("src/postdeck.js", "utf8");
if (!src.includes(`version = "${pkg.version}"`)) throw new Error("src/postdeck.js version does not match package.json");

const banner = `/*! postdeck ${pkg.version} | MIT | spec: llms.txt */`;
const common = { bundle: true, target: "es2020", banner: { js: banner, css: banner }, legalComments: "none", logLevel: "warning" };

rmSync("dist", { recursive: true, force: true });
await Promise.all([
  build({ ...common, entryPoints: ["src/auto.js"], format: "iife", outfile: "dist/postdeck.js" }),
  build({ ...common, entryPoints: ["src/auto.js"], format: "iife", minify: true, outfile: "dist/postdeck.min.js" }),
  build({ ...common, entryPoints: ["src/postdeck.js"], format: "esm", outfile: "dist/postdeck.esm.js" }),
  build({ ...common, entryPoints: ["src/postdeck.css"], outfile: "dist/postdeck.css" }),
  build({ ...common, entryPoints: ["src/postdeck.css"], minify: true, outfile: "dist/postdeck.min.css" }),
  build({ ...common, entryPoints: ["src/plugins/clip.js"], format: "iife", outfile: "dist/postdeck-clip.js" }),
  build({ ...common, entryPoints: ["src/plugins/clip.js"], format: "iife", minify: true, outfile: "dist/postdeck-clip.min.js" }),
  build({ ...common, entryPoints: ["src/plugins/clip.css"], outfile: "dist/postdeck-clip.css" }),
  build({ ...common, entryPoints: ["src/plugins/clip.css"], minify: true, outfile: "dist/postdeck-clip.min.css" }),
]);
console.log("built dist/");
