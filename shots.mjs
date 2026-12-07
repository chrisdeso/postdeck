import { chromium, devices } from "@playwright/test";
const base = "http://localhost:4173/examples/";
const out = "notes/screens/";
const b = await chromium.launch();
async function shot(name, url, opts, fn) {
  const ctx = await b.newContext(opts);
  const p = await ctx.newPage();
  await p.goto(base + url);
  await p.waitForFunction(() => window.postdeck);
  await p.waitForTimeout(300);
  if (fn) await fn(p, ctx);
  await p.waitForTimeout(300);
  await p.screenshot({ path: out + name + ".png" });
  await ctx.close();
}
const desk = { viewport: { width: 1366, height: 800 } };
await shot("full-reading", "full.html", desk);
await shot("full-present", "full.html#slide-2", desk, (p) => p.keyboard.press("ArrowRight"));
await shot("full-present-long", "full.html#slide-6", desk);
await shot("full-present-notes", "full.html#slide-2", desk, (p) => p.keyboard.press("n"));
await shot("full-grid", "full.html#slide-3", desk, (p) => p.keyboard.press("g"));
await shot("full-present-dark", "full.html#slide-1", { ...desk, colorScheme: "dark" });
await shot("markdown-reading", "markdown-style.html", desk);
await shot("markdown-present", "markdown-style.html#slide-2", desk);
await shot("markdown-present-dark", "markdown-style.html#slide-4", { ...desk, colorScheme: "dark" });
await shot("birdclef-present", "birdclef.html#slide-1", desk);
await shot("birdclef-present-3", "birdclef.html#slide-3", desk, (p) => p.keyboard.press("ArrowRight"));
await shot("minimal-present", "minimal.html#slide-1", desk);
await shot("mobile-reading", "full.html", { ...devices["Pixel 7"] });
await shot("mobile-portrait-present", "full.html#slide-2", { ...devices["Pixel 7"] });
await shot("mobile-landscape-present", "birdclef.html#slide-1", { ...devices["Pixel 7 landscape"] });
// speaker window
{
  const ctx = await b.newContext(desk);
  const p = await ctx.newPage();
  await p.goto(base + "full.html#slide-2");
  await p.waitForFunction(() => window.postdeck);
  const [pop] = await Promise.all([p.waitForEvent("popup"), p.keyboard.press("s")]);
  await pop.setViewportSize({ width: 980, height: 620 });
  await pop.waitForTimeout(500);
  await pop.screenshot({ path: out + "speaker.png" });
  await ctx.close();
}
await b.close();
