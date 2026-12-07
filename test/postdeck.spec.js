import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const mode = (page) => page.evaluate(() => document.documentElement.getAttribute("data-pd-mode"));
const state = (page) => page.evaluate(() => ({ index: postdeck.index, step: postdeck.step, presenting: postdeck.presenting }));
const visibleSlides = (page) =>
  page.evaluate(() => postdeck.slides.filter((s) => getComputedStyle(s).display != "none").length);
const ready = (page) => page.waitForFunction(() => window.postdeck && document.querySelector(".pd-present"));

// Shift+F asks for full screen. Browsers use the first Esc to leave full screen
// (postdeck keeps presenting), so tests leave full screen before pressing Esc.
async function shiftF(page) {
  await page.keyboard.press("Shift+F");
  await leaveFs(page);
}
const leaveFs = (page) => page.evaluate(() => document.fullscreenElement && document.exitFullscreen());

async function open(page, url) {
  await page.goto(url);
  await ready(page);
}

test.describe("reading view", () => {
  test("adds a Present button and hides notes and slide-only content", async ({ page }) => {
    await open(page, "/examples/full.html");
    const btn = page.getByRole("button", { name: "Present" });
    await expect(btn).toBeVisible();
    // the button sits right after the h1
    expect(await page.evaluate(() => document.querySelector("h1").nextElementSibling.className)).toBe("pd-present");
    await expect(page.locator("aside.notes").first()).toBeHidden();
    await expect(page.locator('[data-only="slides"]')).toBeHidden();
    await expect(page.locator('[data-only="post"]').first()).toBeVisible();
    expect(await page.locator(".pd-ui").count()).toBe(0);
  });

  test("single-letter keys do nothing outside present mode", async ({ page }) => {
    await open(page, "/examples/full.html");
    for (const k of ["n", "s", "f", "p", "g", "ArrowRight"]) await page.keyboard.press(k);
    expect(await mode(page)).toBeNull();
  });

  test("data-postdeck-keys=off disables Shift+F", async ({ page }) => {
    await page.goto("/examples/minimal.html");
    await page.evaluate(() => document.querySelector("[data-postdeck]").setAttribute("data-postdeck-keys", "off"));
    await ready(page);
    await shiftF(page);
    expect(await mode(page)).toBeNull();
  });

  test("falls back to the only <article> and says so", async ({ page }) => {
    const logs = [];
    page.on("console", (m) => logs.push(m.text()));
    await open(page, "/test/fixtures/fallback.html");
    expect(logs.join("\n")).toContain("using <article>");
    await shiftF(page);
    expect(await page.evaluate(() => postdeck.slides.length)).toBe(3);
  });
});

test.describe("present mode", () => {
  test("enter and exit with the button and Esc", async ({ page }) => {
    await open(page, "/examples/full.html");
    const events = await page.evaluateHandle(() => {
      const log = [];
      for (const n of ["enter", "exit", "change"]) document.addEventListener("postdeck:" + n, (e) => log.push([n, e.detail.index]));
      return log;
    });
    await page.getByRole("button", { name: "Present" }).click();
    expect(await mode(page)).toBe("present");
    if (await page.evaluate(() => !!document.fullscreenElement))
      await expect(page.getByRole("button", { name: "Full screen" })).toHaveAttribute("aria-pressed", "true");
    await leaveFs(page);
    expect(await visibleSlides(page)).toBe(1);
    await expect(page.locator("nav")).toBeHidden();
    await expect(page.locator("footer")).toBeHidden();
    expect(await page.evaluate(() => document.querySelector("nav").inert)).toBe(true);
    expect(await page.evaluate(() => document.activeElement.matches("[data-postdeck]"))).toBe(true);
    await expect(page.locator(".pd-live")).toHaveText("Slide 1 of 7: Every postdeck feature");
    // the slide fills the viewport along one axis
    const box = await page.locator(".pd-cur").boundingBox();
    const vp = page.viewportSize();
    expect(Math.max(box.width / vp.width, box.height / vp.height)).toBeGreaterThan(0.98);
    // and nothing clips it: points near the corners of the slide hit the slide
    const hits = await page.evaluate(({ x, y, width, height }) =>
      [[x + 4, y + 4], [x + width - 4, y + height - 4], [x + width / 2, y + height / 2]].map(([px, py]) =>
        !!document.elementFromPoint(Math.min(px, innerWidth - 1), Math.min(py, innerHeight - 1))?.closest(".pd-cur, .pd-ui")), box);
    expect(hits).toEqual([true, true, true]);

    await page.keyboard.press("Escape");
    expect(await mode(page)).toBeNull();
    await expect(page.locator("nav")).toBeVisible();
    expect(await page.evaluate(() => document.activeElement.textContent)).toContain("Present");
    expect(await page.evaluate(() => location.hash)).toBe("");
    expect(await events.jsonValue()).toEqual([["enter", 0], ["change", 0], ["exit", 0]]);
  });

  test("restores the article markup on exit", async ({ page }) => {
    await open(page, "/examples/markdown-style.html");
    const before = await page.evaluate(() => document.body.innerHTML);
    await shiftF(page);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");
    // started with Shift+F, so focus goes to the current slide's heading, which loses its tabindex on blur
    expect(await page.evaluate(() => document.activeElement.outerHTML)).toBe('<h2 tabindex="-1">The cost of a round trip</h2>');
    await page.evaluate(() => document.activeElement.blur());
    expect(await page.evaluate(() => document.body.innerHTML.replace(/ class=""/g, ""))).toBe(before);
  });

  test("starts at the slide nearest the top and returns there", async ({ page }) => {
    await open(page, "/examples/full.html");
    await page.evaluate(() => document.querySelectorAll("section")[3].scrollIntoView());
    await shiftF(page);
    expect((await state(page)).index).toBe(4);
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    const top = await page.evaluate(() => document.querySelectorAll("article > section")[0].getBoundingClientRect().top);
    expect(Math.abs(top)).toBeLessThan(5);
  });

  test("site chrome is hidden in the h2-split example", async ({ page }) => {
    await open(page, "/examples/markdown-style.html");
    await shiftF(page);
    expect(await page.evaluate(() => postdeck.slides.length)).toBe(4);
    await expect(page.locator(".site-header")).toBeHidden();
    await expect(page.locator(".site-footer")).toBeHidden();
    await page.keyboard.press("End");
    await expect(page.locator(".pd-cur h2")).toHaveText("Measuring the hit rate");
    await expect(page.locator(".pd-cur pre")).toBeVisible();
  });

  test("data-only picks content per view", async ({ page }) => {
    await open(page, "/examples/full.html");
    await page.goto("/examples/full.html#slide-4");
    await page.waitForFunction(() => postdeck.presenting);
    await expect(page.locator('.pd-cur [data-only="slides"]')).toBeVisible();
    await expect(page.locator('.pd-cur [data-only="post"]')).toBeHidden();
    // the data-only=post section is not a slide
    expect(await page.evaluate(() => postdeck.slides.length)).toBe(7);
  });

  test("long slides are shrunk to fit", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/examples/full.html#slide-6");
    await page.waitForFunction(() => postdeck.presenting);
    const r = await page.evaluate(() => {
      const s = document.querySelector(".pd-cur");
      return { fit: +s.style.getPropertyValue("--pd-fit"), over: s.scrollHeight > s.clientHeight + 1 };
    });
    expect(r.fit).toBeGreaterThan(0.5);
    expect(r.fit).toBeLessThan(1);
    expect(r.over).toBe(false);
  });
});

test.describe("layout", () => {
  // Rendered size of an element's text in CSS px, after the stage scale.
  const textPx = (page, sel) =>
    page.locator(sel).first().evaluate((e) => {
      const s = e.closest(".pd-slide");
      return (parseFloat(getComputedStyle(e).fontSize) * s.getBoundingClientRect().width) / s.offsetWidth;
    });

  test("a phone held upright reflows the slide with readable text", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/examples/minimal.html#slide-2");
    await page.waitForFunction(() => postdeck.presenting);
    const box = await page.locator(".pd-cur").boundingBox();
    expect(box.width).toBeCloseTo(390, 0);
    expect(box.height).toBeCloseTo(844, 0);
    expect(await textPx(page, ".pd-cur p")).toBeGreaterThanOrEqual(14);
    // turning sideways goes back to 16:9
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForFunction(() => document.querySelector(".pd-cur").offsetWidth == 1280);
    expect(await page.locator(".pd-cur").evaluate((s) => s.offsetHeight)).toBe(720);
  });

  test("a long slide still shrinks to fit when upright", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/examples/full.html#slide-1");
    await page.waitForFunction(() => postdeck.presenting);
    await page.evaluate(() => {
      const s = postdeck.slides[5];
      for (let i = 0; i < 20; i++) s.querySelector("ol").append(Object.assign(document.createElement("li"), { textContent: "More" }));
      postdeck.go(5);
    });
    const r = await page.locator(".pd-cur").evaluate((s) => ({ fit: +s.style.getPropertyValue("--pd-fit"), over: s.scrollHeight > s.clientHeight + 1 }));
    expect(r.fit).toBeLessThan(1);
    expect(r.over).toBe(false);
  });

  test("the grid fits every slide in its tile", async ({ page }) => {
    for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(vp);
      await page.goto("/examples/full.html#slide-1");
      await page.waitForFunction(() => postdeck.presenting);
      await page.keyboard.press("g");
      const clipped = await page.evaluate(() =>
        postdeck.slides.filter((s) => s.scrollHeight > s.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1).map((s) => s.querySelector("h1,h2")?.textContent));
      expect(clipped).toEqual([]);
    }
  });

  test("the toolbar stays out of the slide content", async ({ page }) => {
    for (const vp of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 1280, height: 720 }, { width: 320, height: 568 }]) {
      await page.setViewportSize(vp);
      await page.goto("/examples/full.html#slide-6");
      await page.waitForFunction(() => postdeck.presenting);
      await page.mouse.move(vp.width / 2, vp.height / 2);
      await expect(page.locator(".pd-bar")).toBeVisible();
      // the slide box minus its padding, in screen pixels
      const [bar, content] = await page.evaluate(() => {
        const s = document.querySelector(".pd-cur"), r = s.getBoundingClientRect(), c = getComputedStyle(s), k = r.width / s.offsetWidth;
        return [document.querySelector(".pd-bar").getBoundingClientRect().toJSON(), {
          left: r.left + parseFloat(c.paddingLeft) * k, right: r.right - parseFloat(c.paddingRight) * k,
          top: r.top + parseFloat(c.paddingTop) * k, bottom: r.bottom - parseFloat(c.paddingBottom) * k,
        }];
      });
      const overlap = bar.left < content.right && bar.right > content.left && bar.top < content.bottom && bar.bottom > content.top;
      expect(overlap, `${vp.width}x${vp.height}`).toBe(false);
    }
  });
});

test.describe("steps", () => {
  test("reveal in order, hide again going back", async ({ page }) => {
    await page.goto("/examples/full.html#slide-2");
    await page.waitForFunction(() => postdeck.presenting);
    const hidden = () => page.evaluate(() => [...document.querySelectorAll(".pd-cur [data-step]")].map((e) => getComputedStyle(e).visibility == "hidden"));
    expect(await hidden()).toEqual([true, true, true]);
    await page.keyboard.press("ArrowRight");
    expect(await hidden()).toEqual([false, true, true]);
    await page.keyboard.press("Space");
    expect(await hidden()).toEqual([false, false, false]);
    await page.keyboard.press("ArrowRight");
    expect(await state(page)).toMatchObject({ index: 2, step: 0 });
    // explicit numbers beat document order
    await page.keyboard.press("ArrowRight");
    expect(await page.locator('.pd-cur [data-step="1"]').evaluate((e) => getComputedStyle(e).visibility)).toBe("visible");
    expect(await page.locator('.pd-cur [data-step="2"]').evaluate((e) => getComputedStyle(e).visibility)).toBe("hidden");
    // back from step 0 lands on the previous slide's last step
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    expect(await state(page)).toMatchObject({ index: 1, step: 2 });
    expect(await hidden()).toEqual([false, false, false]);
  });

  test("hidden steps are hidden from assistive tech", async ({ page }) => {
    await page.goto("/examples/full.html#slide-2");
    await page.waitForFunction(() => postdeck.presenting);
    const snap = await page.locator(".pd-cur").ariaSnapshot();
    expect(snap).not.toContain("next click");
  });
});

test.describe("navigation", () => {
  test("deep link opens windowed at slide N and keeps the hash in sync", async ({ page }) => {
    await page.goto("/examples/full.html#slide-4");
    await page.waitForFunction(() => postdeck.presenting);
    expect((await state(page)).index).toBe(3);
    expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(false);
    await page.keyboard.press("PageDown");
    expect(await page.evaluate(() => location.hash)).toBe("#slide-5");
    await page.evaluate(() => (location.hash = "#slide-7"));
    await page.waitForFunction(() => postdeck.index == 6);
  });

  test("keyboard: arrows, Home, End, notes, grid, Esc order", async ({ page }) => {
    await open(page, "/examples/full.html");
    await shiftF(page);
    await page.keyboard.press("End");
    expect((await state(page)).index).toBe(6);
    await page.keyboard.press("Home");
    expect((await state(page)).index).toBe(0);
    await page.keyboard.press("n");
    await expect(page.locator(".pd-notes")).toContainText("Notes on the title slide");
    await expect(page.getByRole("button", { name: "Speaker notes" })).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("ArrowDown");
    await expect(page.locator(".pd-notes")).toContainText("Each click shows the next step");
    await page.keyboard.press("Escape");
    await expect(page.locator(".pd-notes")).toBeHidden();
    expect(await mode(page)).toBe("present");
    await page.keyboard.press("g");
    expect(await visibleSlides(page)).toBe(7);
    await page.keyboard.press("Escape");
    expect(await visibleSlides(page)).toBe(1);
    await page.keyboard.press("Escape");
    expect(await mode(page)).toBeNull();
  });

  test("Esc in a form field blurs the field and keeps presenting", async ({ page }) => {
    await page.goto("/examples/full.html#slide-5");
    await page.waitForFunction(() => postdeck.presenting);
    await page.locator('input[type="range"]').focus();
    await page.keyboard.press("ArrowRight");
    expect((await state(page)).index).toBe(4);
    await page.keyboard.press("Escape");
    expect(await mode(page)).toBe("present");
    await page.keyboard.press("ArrowRight");
    expect((await state(page)).index).toBe(5);
  });

  test("click advances, except on interactive content", async ({ page }) => {
    await page.goto("/examples/full.html#slide-5");
    await page.waitForFunction(() => postdeck.presenting);
    await page.locator(".pd-cur figure").click();
    expect((await state(page)).index).toBe(4);
    await page.locator(".pd-cur h2").click();
    expect((await state(page)).index).toBe(5);
  });

  test("toolbar buttons", async ({ page }) => {
    await page.goto("/examples/full.html#slide-4");
    await page.waitForFunction(() => postdeck.presenting);
    await page.getByRole("button", { name: "Next slide" }).click();
    expect((await state(page)).index).toBe(4);
    await page.getByRole("button", { name: "Previous slide" }).click();
    expect((await state(page)).index).toBe(3);
    await expect(page.locator(".pd-count")).toHaveText("4 / 7");
    await page.getByRole("button", { name: "Exit presentation" }).click();
    expect(await mode(page)).toBeNull();
  });

  test("swipe and tap zones", async ({ page }) => {
    await page.goto("/examples/full.html#slide-4");
    await page.waitForFunction(() => postdeck.presenting);
    const swipe = (dx) =>
      page.evaluate((dx) => {
        const o = { pointerType: "touch", isPrimary: true, bubbles: true, clientY: 300 };
        const t = document.querySelector(".pd-cur h2");
        t.dispatchEvent(new PointerEvent("pointerdown", { ...o, clientX: 400 }));
        t.dispatchEvent(new PointerEvent("pointerup", { ...o, clientX: 400 + dx }));
      }, dx);
    await swipe(-120);
    expect((await state(page)).index).toBe(4);
    await swipe(120);
    expect((await state(page)).index).toBe(3);
    await page.evaluate(() => {
      const t = document.querySelector(".pd-cur h2");
      t.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", isPrimary: true, bubbles: true, clientX: 5, clientY: 300 }));
      t.dispatchEvent(new PointerEvent("pointerup", { pointerType: "touch", isPrimary: true, bubbles: true, clientX: 5, clientY: 300 }));
      t.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 5, clientY: 300 }));
    });
    expect((await state(page)).index).toBe(2);
  });
});

test.describe("speaker window", () => {
  test("shows notes, timer and next slide, and drives the deck", async ({ page }) => {
    await page.goto("/examples/full.html#slide-2");
    await page.waitForFunction(() => postdeck.presenting);
    const [pop] = await Promise.all([page.waitForEvent("popup"), page.keyboard.press("s")]);
    await expect(pop.locator("#pd-sn")).toContainText("Each click shows the next step");
    await expect(pop.locator("#pd-nt")).toHaveText("Next: Explicit order");
    await expect(pop.locator("#pd-nx h2")).toHaveText("Explicit order");
    await expect(pop.locator("#pd-t")).toHaveText(/^\d+:\d\d$/);
    await pop.locator("#pd-n").click();
    await pop.locator("#pd-n").click();
    await pop.locator("#pd-n").click();
    expect((await state(page)).index).toBe(2);
    await expect(pop.locator("#pd-pos")).toContainText("Slide 3 of 7");
    await pop.keyboard.press("ArrowLeft");
    expect((await state(page)).index).toBe(1);
  });
});

test.describe("speaker preview", () => {
  test("the next-slide preview uses the deck's stage size and fits its box", async ({ page }) => {
    await page.goto("/test/fixtures/options.html#slide-1");
    await page.waitForFunction(() => postdeck.presenting);
    const [pop] = await Promise.all([page.waitForEvent("popup"), page.keyboard.press("s")]);
    await expect(pop.locator("#pd-nx h3")).toHaveText("Two");
    const r = await pop.locator("#pd-nx > .pd-slide").evaluate((s) => {
      const b = s.getBoundingClientRect(), box = s.parentNode.getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height), inside: b.right <= box.right + 1 && b.bottom <= box.bottom + 1, css: getComputedStyle(s).width };
    });
    expect(r).toEqual({ w: 384, h: 216, inside: true, css: "1600px" });
  });
});

test.describe("notes in the post", () => {
  test('data-postdeck-notes="post" shows notes in the post and hides them on the slide', async ({ page }) => {
    await open(page, "/test/fixtures/notes-post.html");
    await expect(page.locator("aside.notes").first()).toBeVisible();
    await page.evaluate(() => postdeck.start(1));
    await expect(page.locator(".pd-cur aside.notes")).toBeHidden();
    await page.evaluate(() => postdeck.stop());
    await expect(page.locator("aside.notes").first()).toBeVisible();
  });
});

test.describe("print", () => {
  test("one slide per page, steps shown, notes hidden, then restored", async ({ page, browserName }) => {
    await page.addInitScript(() => (window.print = () => (window.printed = (window.printed || 0) + 1)));
    await open(page, "/examples/full.html");
    await shiftF(page);
    await page.keyboard.press("p");
    await page.waitForFunction(() => window.printed == 1);
    expect(await mode(page)).toBe("print");
    await page.emulateMedia({ media: "print" });
    const boxes = await page.evaluate(() => postdeck.slides.map((s) => [s.offsetWidth, s.offsetHeight]));
    expect(boxes).toHaveLength(7);
    for (const b of boxes) expect(b).toEqual([1280, 720]);
    expect(await page.locator("[data-step]").evaluateAll((els) => els.every((e) => getComputedStyle(e).visibility == "visible"))).toBe(true);
    await expect(page.locator("aside.notes").first()).toBeHidden();
    await expect(page.locator(".pd-bar")).toBeHidden();
    if (browserName == "chromium") {
      const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
      expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(7);
    }
    await page.emulateMedia({ media: "screen" });
    await page.evaluate(() => dispatchEvent(new Event("afterprint")));
    expect(await mode(page)).toBe("present");
  });

  test("?print opens the print dialog after load", async ({ page }) => {
    await page.addInitScript(() => (window.print = () => (window.printed = 1)));
    await page.goto("/examples/markdown-style.html?print");
    await page.waitForFunction(() => window.printed == 1);
    expect(await page.evaluate(() => postdeck.slides.length)).toBe(4);
    await page.evaluate(() => dispatchEvent(new Event("afterprint")));
    expect(await mode(page)).toBeNull();
    expect(await page.locator("section").count()).toBe(0);
  });
});

test.describe("validator", () => {
  test("reports each problem with a code and a fix", async ({ page }) => {
    const logs = [];
    page.on("console", (m) => logs.push(m.text()));
    await page.goto("/test/fixtures/problems.html?postdeck=validate");
    await page.waitForFunction(() => window.postdeck);
    const list = await page.evaluate(() => postdeck.validate().map((p) => ({ code: p.code, level: p.level, fix: p.fix, el: !!p.element })));
    const codes = [...new Set(list.map((p) => p.code))].sort();
    expect(codes).toEqual(["PD003", "PD004", "PD005", "PD006", "PD007", "PD010"]);
    for (const p of list) expect(p.fix.length).toBeGreaterThan(10);
    expect(logs.some((l) => /postdeck PD003: .*\nFix: /s.test(l))).toBe(true);
    // validating did not change the page
    expect(await mode(page)).toBeNull();
    expect(await page.locator(".pd-slide").count()).toBe(0);
  });

  test("root without slides", async ({ page }) => {
    await page.goto("/test/fixtures/no-slides.html");
    await page.waitForFunction(() => window.postdeck);
    expect(await page.evaluate(() => postdeck.validate().map((p) => p.code))).toEqual(["PD002"]);
    expect(await page.locator(".pd-present").count()).toBe(0);
  });

  test("clean example has no problems", async ({ page }) => {
    await open(page, "/examples/minimal.html");
    expect(await page.evaluate(() => postdeck.validate())).toEqual([]);
  });

  test("a normal page load logs no warnings, only one debug line", async ({ page }) => {
    const logs = [];
    page.on("console", (m) => logs.push([m.type(), m.text()]));
    await page.goto("/test/fixtures/problems.html");
    await page.waitForFunction(() => window.postdeck);
    expect(logs.filter(([t]) => t == "warning" || t == "error")).toEqual([]);
    expect(logs.filter(([t, x]) => t == "debug" && /\?postdeck=validate/.test(x)).length).toBe(1);
  });

  test("a scroll-reveal theme's .reveal class is not reveal.js markup", async ({ page }) => {
    await open(page, "/examples/minimal.html");
    const codes = await page.evaluate(() => {
      document.querySelector("section").classList.add("reveal");
      document.body.classList.add("reveal");
      return postdeck.validate().map((p) => p.code);
    });
    expect(codes).toEqual([]);
  });
});

test.describe("clip plugin", () => {
  test("A sends postdeck:play to the last revealed clip", async ({ page }) => {
    await page.goto("/examples/birdclef.html#slide-3");
    await page.waitForFunction(() => postdeck.presenting);
    const target = () =>
      page.evaluate(
        () =>
          new Promise((r) => {
            document.addEventListener("postdeck:play", (e) => r([e.target.className, e.defaultPrevented]), { once: true });
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
          })
      );
    // before the step, no clip is revealed, so the slide gets the event
    expect((await target())[0]).toContain("pd-slide");
    await page.keyboard.press("ArrowRight");
    const [cls] = await target();
    expect(cls).toContain("pd-clip");
  });

  test("A targets [data-play] before media and does not undo a listener", async ({ page }) => {
    await page.goto("/test/fixtures/play.html#slide-2");
    await page.waitForFunction(() => postdeck.presenting);
    // go to slide i, step st, press A; return the event target's tag and whether the slide's audio plays
    const pressA = (i, st = 0) =>
      page.evaluate(([i, st]) => {
        postdeck.go(i, st);
        let tag;
        document.addEventListener("postdeck:play", (e) => (tag = e.target.localName), { once: true });
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
        return [tag, !postdeck.slides[i].querySelector("audio").paused];
      }, [i, st]);
    // the listener plays the audio without preventDefault(); postdeck leaves it playing
    expect(await pressA(1)).toEqual(["div", true]);
    expect(await pressA(1)).toEqual(["div", false]);
    // preventDefault() stops the built-in toggle
    expect(await pressA(2)).toEqual(["div", false]);
    // no listener: postdeck toggles the audio inside the [data-play] element
    expect(await pressA(3)).toEqual(["div", true]);
    // the [data-play] step is hidden, so the audio gets the event and is toggled
    expect(await pressA(4)).toEqual(["audio", true]);
    // once the step is revealed, it is the target
    expect((await pressA(4, 1))[0]).toBe("p");
  });

  test("missing audio keeps the image and adds the note", async ({ page }) => {
    await open(page, "/examples/birdclef.html");
    await expect(page.locator("figure.pd-clip-missing figcaption")).toContainText("Audio plays in the live talk only.");
    await expect(page.locator("figure.pd-clip").first().getByRole("button", { name: "Play clip" })).toBeVisible();
  });
});

test.describe("accessibility", () => {
  const scan = (page) =>
    new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();

  for (const ex of ["minimal", "markdown-style", "full", "birdclef"]) {
    test(`${ex}: no axe violations in reading and present mode`, async ({ page }) => {
      await open(page, `/examples/${ex}.html`);
      expect((await scan(page)).violations.map((v) => v.id)).toEqual([]);
      await shiftF(page);
      await page.keyboard.press("ArrowRight");
      expect((await scan(page)).violations.map((v) => v.id)).toEqual([]);
    });
  }

  test("slides are labelled groups and the toolbar is reachable", async ({ page }) => {
    await open(page, "/examples/minimal.html");
    await shiftF(page);
    await expect(page.locator(".pd-cur")).toHaveAttribute("aria-roledescription", "slide");
    await expect(page.locator(".pd-cur")).toHaveAttribute("aria-label", "1 of 3");
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement.getAttribute("aria-label"))).toBe("Previous slide");
  });
});

test.describe("options and builds", () => {
  test("size, split, button placeholder", async ({ page }) => {
    await page.goto("/test/fixtures/options.html");
    await page.waitForFunction(() => document.querySelector(".pd-present"));
    expect(await page.evaluate(() => document.querySelector(".pd-present").parentElement.hasAttribute("data-postdeck-button"))).toBe(true);
    await page.getByRole("button", { name: "Present" }).click();
    await leaveFs(page);
    expect(await page.evaluate(() => postdeck.slides.map((s) => s.querySelector("h3").textContent))).toEqual(["One", "Two"]);
    const [w, h, vw, vh] = await page.locator(".pd-cur").evaluate((s) => [s.offsetWidth, s.offsetHeight, innerWidth, innerHeight]);
    // upright screens get a stage as wide as the set height, in the screen's shape
    const [ew, eh] = vh > vw ? [900, (900 * vh) / vw] : [1600, 900];
    expect(w).toBe(ew);
    expect(Math.abs(h / eh - 1)).toBeLessThan(0.01);
  });

  test("ESM build has no side effects until init()", async ({ page }) => {
    await page.goto("/test/fixtures/esm.html");
    await page.waitForFunction(() => window.esmLoaded);
    expect(await page.locator(".pd-present").count()).toBe(0);
    await page.evaluate(() => postdeck.start(1));
    expect(await page.evaluate(() => [postdeck.presenting, postdeck.index])).toEqual([true, 1]);
  });
});

// Regression tests for real-world markup and themes (review of 0.1.0).
test.describe("real-world pages", () => {
  test("a Markdown footnotes section does not switch to section mode", async ({ page }) => {
    await open(page, "/test/fixtures/footnotes.html");
    await page.evaluate(() => postdeck.start(0));
    expect(await page.evaluate(() => postdeck.slides.map((s) => s.querySelector("h1,h2").textContent))).toEqual(["Post from Markdown", "One", "Two", "Three"]);
    await page.keyboard.press("End");
    await expect(page.locator("#fn1")).toBeHidden();
  });

  test("comment sections in an h2 post get a PD011 warning, and data-only=post fixes it", async ({ page }) => {
    await open(page, "/test/fixtures/comments.html");
    const r = await page.evaluate(() => postdeck.validate().map((p) => [p.code, p.element && p.element.textContent]));
    expect(r).toEqual([["PD011", "One"]]);
    await page.evaluate(() => document.querySelectorAll("section").forEach((s) => s.setAttribute("data-only", "post")));
    expect(await page.evaluate(() => postdeck.validate().length)).toBe(0);
    await page.evaluate(() => postdeck.start(0));
    expect(await page.evaluate(() => postdeck.slides.map((s) => s.querySelector("h1,h2").textContent))).toEqual(["Post with comments", "One", "Two"]);
  });

  test("the h2 split keeps iframes loaded on start and stop", async ({ page }) => {
    await open(page, "/test/fixtures/footnotes.html");
    // Without Element.moveBefore() (WebKit today) iframes reload; a documented limitation.
    test.skip(!(await page.evaluate(() => "moveBefore" in Element.prototype)), "no Element.moveBefore()");
    await page.waitForFunction(() => window.loads == 1);
    await page.evaluate(() => postdeck.start(2));
    await expect(page.locator(".pd-cur iframe")).toBeVisible();
    await page.evaluate(() => postdeck.stop());
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.loads)).toBe(1);
  });

  test("notes and slide-only content stay hidden without the script", async ({ page }) => {
    await page.goto("/test/fixtures/nojs.html");
    await expect(page.locator("aside.notes")).toBeHidden();
    await expect(page.locator('[data-only="slides"]')).toBeHidden();
  });

  test("ancestors that transform, clip, fade or stack do not hide the stage", async ({ page }) => {
    await page.goto("/test/fixtures/hostile.html#slide-2");
    await page.waitForFunction(() => window.postdeck?.presenting);
    const r = await page.evaluate(() => {
      const s = document.querySelector(".pd-cur"), b = s.getBoundingClientRect();
      const hit = (x, y) => !!document.elementFromPoint(x, y)?.closest(".pd-cur");
      return {
        fill: Math.max(b.width / innerWidth, b.height / innerHeight),
        inside: b.left > -1 && b.top > -1 && b.right < innerWidth + 1 && b.bottom < innerHeight + 1,
        hits: [hit(b.left + 4, b.top + 4), hit(b.left + b.width / 2, b.top + b.height / 2), hit(b.right - 4, b.top + 4)],
        opacity: [...document.querySelectorAll(".pd-flat")].every((e) => getComputedStyle(e).opacity == "1"),
      };
    });
    expect(r).toEqual({ fill: expect.any(Number), inside: true, hits: [true, true, true], opacity: true });
    expect(r.fill).toBeGreaterThan(0.98);
  });

  // Contrast ratio of the current slide's text on its background colour.
  const contrast = (page) =>
    page.locator(".pd-cur").evaluate((s) => {
      const lum = (c) => {
        const [r, g, b] = c.match(/[\d.]+/g).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const cs = getComputedStyle(s), [a, b] = [lum(cs.backgroundColor), lum(cs.color)].sort((x, y) => y - x);
      return (a + 0.05) / (b + 0.05);
    });

  test("a gradient page background gives slides a solid colour with readable text", async ({ page }) => {
    await page.goto("/test/fixtures/hostile.html#slide-2");
    await page.waitForFunction(() => window.postdeck?.presenting);
    expect(await contrast(page)).toBeGreaterThan(4.5);
  });

  test("a translucent background on the post does not count as the slide colour", async ({ page }) => {
    await open(page, "/test/fixtures/footnotes.html");
    await page.addStyleTag({ content: "html { background: #fff; color: #222 } article { background: rgba(0, 0, 0, .04) }" });
    await page.evaluate(() => postdeck.start(1));
    expect(await page.locator(".pd-cur").evaluate((s) => getComputedStyle(s).backgroundColor)).toBe("rgb(255, 255, 255)");
    expect(await contrast(page)).toBeGreaterThan(4.5);
  });

  test("plain rgb() backgrounds do not need canvas readback", async ({ page }) => {
    // Firefox resistFingerprinting and Brave can block or randomise getImageData; here it says every colour is opaque white.
    await page.addInitScript(() => (CanvasRenderingContext2D.prototype.getImageData = () => ({ data: [255, 255, 255, 255] })));
    await open(page, "/test/fixtures/footnotes.html");
    await page.addStyleTag({ content: "html { background: #fff; color: #222 } article { background: rgba(0, 0, 0, .04) }" });
    await page.evaluate(() => postdeck.start(1));
    expect(await page.locator(".pd-cur").evaluate((s) => getComputedStyle(s).backgroundColor)).toBe("rgb(255, 255, 255)");
    expect(await contrast(page)).toBeGreaterThan(4.5);
  });

  test("page CSS for button, svg and :focus does not reach the toolbar", async ({ page }) => {
    await page.goto("/test/fixtures/hostile.html#slide-2");
    await page.waitForFunction(() => window.postdeck?.presenting);
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const b = document.activeElement, box = b.getBoundingClientRect(), svg = b.querySelector("svg").getBoundingClientRect(), c = getComputedStyle(b);
      return { label: b.getAttribute("aria-label"), size: [box.width, box.height, svg.width, svg.height], outline: [c.outlineStyle, c.outlineWidth], bg: c.backgroundColor };
    });
    expect(r).toEqual({ label: "Previous slide", size: [44, 44, 20, 20], outline: ["solid", "2px"], bg: "rgba(0, 0, 0, 0)" });
  });

  test("a slide with text sized in rem shrinks to fit", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/test/fixtures/hostile.html#slide-3");
    await page.waitForFunction(() => window.postdeck?.presenting);
    const r = await page.locator(".pd-cur").evaluate((s) => ({ fit: +s.style.getPropertyValue("--pd-fit"), over: s.scrollHeight > s.clientHeight + 1 }));
    expect(r.fit).toBeLessThan(1);
    expect(r.over).toBe(false);
  });

  test("rem keeps its reading-view size while presenting", async ({ page }) => {
    await open(page, "/examples/full.html");
    await page.addStyleTag({ content: "article p { margin: 1.5rem 0; font-size: 1rem }" });
    const rem = () => page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
    const before = await rem();
    await page.evaluate(() => postdeck.start(1));
    expect(await rem()).toBe(before);
    const p = await page.locator(".pd-cur p").first().evaluate((e) => [getComputedStyle(e).fontSize, getComputedStyle(e).marginBottom]);
    expect(p).toEqual([before, parseFloat(before) * 1.5 + "px"]);
    // headings still scale with the stage type
    expect(await page.locator(".pd-cur h2").evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeCloseTo(26 * 1.7, 1);
  });

  test("no example slide overflows", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    for (const ex of ["minimal", "full", "markdown-style", "birdclef"]) {
      await open(page, `/examples/${ex}.html`);
      const over = await page.evaluate(() => {
        postdeck.start(0);
        return postdeck.slides.map((s, i) => (postdeck.go(i), s.scrollHeight > s.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1) && i).filter((i) => i !== false);
      });
      expect(over, ex).toEqual([]);
    }
  });

  test("--pd-accent set on the post reaches the progress bar", async ({ page }) => {
    await open(page, "/examples/full.html");
    await page.addStyleTag({ content: "article { --pd-accent: rgb(200, 0, 0) }" });
    await page.evaluate(() => postdeck.start(1));
    expect(await page.locator(".pd-progress").evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(200, 0, 0)");
  });

  test("Caps Lock does not change what F does", async ({ page }) => {
    await page.goto("/test/fixtures/keys.html#slide-2");
    await page.waitForFunction(() => window.postdeck?.presenting);
    const key = (key, shiftKey) => page.evaluate(([key, shiftKey]) => document.dispatchEvent(new KeyboardEvent("keydown", { key, code: "KeyF", shiftKey, bubbles: true, cancelable: true })), [key, shiftKey]);
    await key("F", false);
    expect((await state(page)).presenting).toBe(true);
    await key("f", true);
    expect((await state(page)).presenting).toBe(false);
  });

  test("Shift+F in a shadow DOM input types instead of presenting", async ({ page }) => {
    await open(page, "/test/fixtures/keys.html");
    await page.locator("x-search input").click();
    await page.keyboard.press("Shift+F");
    await page.keyboard.type("ox");
    expect((await state(page)).presenting).toBe(false);
    expect(await page.locator("x-search input").inputValue()).toBe("Fox");
  });

  test("arrow keys on a slider do not change slides", async ({ page }) => {
    await page.goto("/test/fixtures/keys.html#slide-2");
    await page.waitForFunction(() => window.postdeck?.presenting);
    await page.locator('[role="slider"]').focus();
    await page.keyboard.press("ArrowRight");
    expect((await state(page)).index).toBe(1);
    await page.keyboard.press("PageDown");
    expect((await state(page)).index).toBe(2);
  });

  test("right-to-left page: the toolbar and count stay in order", async ({ page }) => {
    await page.goto("/test/fixtures/keys.html#slide-3");
    await page.waitForFunction(() => window.postdeck?.presenting);
    await expect(page.locator(".pd-count")).toHaveText("3 / 4");
    const [p, n] = await page.evaluate(() => ["prev", "next"].map((a) => document.querySelector(`[data-a=${a}]`).getBoundingClientRect()));
    if (p.y == n.y) expect(p.x).toBeLessThan(n.x);
    else expect(p.y).toBeLessThan(n.y);
  });

  test("stop returns focus to the current slide when started from the keyboard mid-article", async ({ page }) => {
    await open(page, "/examples/full.html");
    await page.evaluate(() => document.querySelectorAll("section")[3].scrollIntoView());
    await shiftF(page);
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe("Interactive content");
    expect(await page.evaluate(() => document.activeElement.getBoundingClientRect().top)).toBeLessThan(5);
  });

  test("go() clamps the step, and validate() keeps the scroll position", async ({ page }) => {
    await page.goto("/test/fixtures/footnotes.html");
    await page.waitForFunction(() => window.postdeck);
    await page.evaluate(() => (document.body.style.height = "5000px", scrollTo(0, 400)));
    const y = await page.evaluate(() => scrollY);
    await page.evaluate(() => postdeck.validate());
    expect(await page.evaluate(() => scrollY)).toBe(y);
    await page.goto("/examples/full.html");
    await ready(page);
    await page.evaluate(() => postdeck.go(1, 9));
    expect(await state(page)).toMatchObject({ index: 1, step: 2 });
  });

  test("the grid can be scrolled by touch", async ({ page }) => {
    await page.goto("/examples/full.html#slide-1");
    await page.waitForFunction(() => window.postdeck?.presenting);
    await page.keyboard.press("g");
    expect(await page.locator(".pd-root").evaluate((r) => getComputedStyle(r).touchAction)).toContain("pan-y");
  });

  test("init() after client-side navigation moves postdeck to the new post", async ({ page }) => {
    await open(page, "/test/fixtures/footnotes.html");
    await page.evaluate(() => postdeck.start(1));
    await page.evaluate(() => {
      document.querySelector("main").innerHTML = "<article><h1>Next post</h1><h2>A</h2><p>a</p><h2>B</h2><p>b</p></article>";
      postdeck.init();
    });
    expect(await page.evaluate(() => [postdeck.presenting, document.querySelectorAll(".pd-present").length])).toEqual([false, 1]);
    await page.getByRole("button", { name: "Present" }).click();
    await leaveFs(page);
    expect(await page.evaluate(() => postdeck.slides.map((s) => s.querySelector("h1,h2").textContent))).toEqual(["Next post", "A", "B"]);
  });

  test("stop on the title slide of a post without <h1> focuses the Present button", async ({ page }) => {
    await open(page, "/test/fixtures/footnotes.html");
    await page.evaluate(() => {
      document.querySelector("main").innerHTML = "<article><p>Intro.</p><h2>A</h2><p>a</p><h2>B</h2><p>b</p></article>";
      postdeck.init();
    });
    await shiftF(page);
    expect(await page.evaluate(() => postdeck.index)).toBe(0);
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => [postdeck.presenting, document.activeElement == document.querySelector(".pd-present button")])).toEqual([false, true]);
  });

  test("init() after client-side navigation keeps the new page's URL", async ({ page }) => {
    await open(page, "/test/fixtures/footnotes.html#intro");
    await page.evaluate(() => postdeck.start(1));
    const url = await page.evaluate(() => {
      history.pushState(null, "", "/virt/next.html#comments");
      document.querySelector("main").innerHTML = "<article><h1>Next post</h1><h2>A</h2><p>a</p><h2>B</h2><p>b</p></article>";
      postdeck.init();
      return location.pathname + location.hash;
    });
    expect(url).toBe("/virt/next.html#comments");
  });

  test("init() with an options object warns and keeps the deck working", async ({ page }) => {
    await open(page, "/examples/minimal.html");
    const warned = page.waitForEvent("console", (m) => m.type() == "warning" && /init\(\) takes an element/.test(m.text()));
    const n = await page.evaluate(() => (postdeck.init({ slides: "section" }), postdeck.validate().filter((p) => p.level == "error").length));
    await warned;
    expect(n).toBe(0);
    await page.evaluate(() => postdeck.start(0));
    expect(await page.evaluate(() => [postdeck.presenting, postdeck.slides.length > 1])).toEqual([true, true]);
  });

  test("the speaker window works again after the deck reloads", async ({ page }) => {
    await page.goto("/examples/full.html#slide-2");
    await page.waitForFunction(() => window.postdeck?.presenting);
    const [pop] = await Promise.all([page.waitForEvent("popup"), page.keyboard.press("s")]);
    await page.reload();
    await page.waitForFunction(() => window.postdeck?.presenting);
    await page.keyboard.press("s");
    await expect(pop.locator("#pd-pos")).toContainText("Slide 2 of 7");
    await pop.locator("#pd-n").click();
    expect(await state(page)).toMatchObject({ index: 1, step: 1 });
    expect(await pop.evaluate(() => [document.documentElement.lang, document.querySelectorAll("#pd-sp").length])).toEqual(["en", 1]);
  });
});
