/*
 * postdeck: present a blog post as a 16:9 slideshow. MIT license.
 * The article stays the default view; Present (or Shift+F) shows one slide at a time.
 * Markup spec: llms.txt. No side effects on import: call init(), or load the
 * classic script build, which calls it on DOMContentLoaded.
 */
export const version = "0.1.0";

const STEP = "[data-step]";
const HEADING = "h1,h2,h3,h4,h5,h6";
const FIELD = "input,textarea,select,[contenteditable]";
// Arrow keys inside these belong to the element (a slider, a video's controls).
const KEYED = FIELD + ",audio,video,[role=slider]";
const NOADVANCE = KEYED + ",a,button,label,summary,iframe,[role=button],[data-noadvance],.pd-ui";
// Footnotes that Markdown renderers put in a <section> are never a slide.
const FOOT = ".footnotes,[data-footnotes],[role=doc-endnotes]";
const ICONS = {
  play: "M7 4v16l13-8z",
  prev: "M15 18l-6-6 6-6",
  next: "M9 18l6-6-6-6",
  notes: "M4 6h16M4 12h16M4 18h10",
  fs: "M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5",
  exit: "M18 6 6 18M6 6l12 12",
};

// D = document, E = <html>; set in init() so importing the module touches nothing.
let D, E, root, ui, btn, notesEl, sp, spTimer, t0, idleT, printWas, pageStyle, down, swiped, touch, focusBack, hashWas, addedTab, inited;
let mixed, slides = [], idx = 0, step = 0, mode = null, announced, off = [], flat = [], lazy = [], W = 1280, H = 720;

const all = (sel, el = D) => [...el.querySelectorAll(sel)];
const make = (tag, cls = "") => Object.assign(D.createElement(tag), { className: cls });
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const opt = (name) => root.getAttribute("data-postdeck-" + name);
const attr = (name, v) => (v == null ? E.removeAttribute(name) : E.setAttribute(name, v));
const gridOn = () => E.hasAttribute("data-pd-grid");
const unhide = (el) => all("[data-pd-hidden]", el).forEach((e) => e.removeAttribute("data-pd-hidden"));
const fire = (name, detail, el = root) =>
  el.dispatchEvent(new CustomEvent("postdeck:" + name, { bubbles: true, cancelable: true, detail }));
const title = (s) => (s.querySelector(HEADING)?.textContent || "").trim();
const content = (n) =>
  n.nodeType == 3 ? n.data.trim() : n.nodeType == 1 && !n.matches("script,style,template,link,meta,.pd-present,[data-only=post],[hidden]");
const over = (s) => s.scrollHeight > s.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1;
const fsEl = () => D.fullscreenElement;
const slideHash = () => /^#slide-(\d+)$/.exec(location.hash);
// moveBefore() keeps iframes loaded and media playing; browsers without it reload them.
const move = (p, n, ref = null) => {
  try {
    p.moveBefore(n, ref);
  } catch (e) {
    p.insertBefore(n, ref);
  }
};

/* ---------- discovery ---------- */

function findRoot() {
  const a = all("article");
  return D.querySelector("[data-postdeck]") || (a.length == 1 ? a[0] : D.querySelector("main"));
}

// Slide groups, without touching the DOM: a <section>, or an array of nodes to wrap.
// Content before the first slide becomes a title slide. Section mode needs two
// sections, or one and no <h2>, so a lone footnotes or comments section is not a deck.
// `mixed` is a direct-child <h2> that section mode leaves out (validator PD011).
function plan() {
  const kids = [...root.childNodes], is = (n, t) => n.localName == t && !n.matches("[data-only=post],[hidden]," + FOOT);
  const secs = kids.filter((n) => is(n, "section")).length, h2 = kids.find((n) => is(n, "h2"));
  const tag = opt("split") || (secs > 1 || (secs && !h2) ? "section" : "h2");
  mixed = tag == "section" && h2;
  const out = [];
  let g = [], found;
  const push = () => (g.some(content) && out.push(g), (g = []));
  for (const n of kids)
    if (is(n, tag)) push(), (found = 1), tag == "section" ? out.push(n) : (g = [n]);
    else if (n.nodeType == 1 && n.matches(FOOT)) push();
    else if (tag != "section" || !out.length) g.push(n);
  push();
  return found ? out : [];
}

function build() {
  slides = plan().map((g) => {
    if (g.nodeType) return g;
    const s = make("section", "pd-wrap");
    g[0].before(s);
    g.forEach((n) => move(s, n));
    return s;
  });
  slides.forEach((s, i) => {
    s.classList.add("pd-slide");
    if (!s.hasAttribute("role"))
      for (const [k, v] of [["role", "group"], ["aria-roledescription", "slide"], ["aria-label", `${i + 1} of ${slides.length}`], ["data-pd-aria", ""]])
        s.setAttribute(k, v);
  });
}

function unbuild() {
  for (const s of slides) {
    s.classList.remove("pd-slide", "pd-cur");
    s.style.removeProperty("--pd-fit");
    if (s.hasAttribute("data-pd-aria")) ["role", "aria-roledescription", "aria-label", "data-pd-aria"].forEach((a) => s.removeAttribute(a));
    ["class", "style"].forEach((a) => s.getAttribute(a) || s.removeAttribute(a));
    if (s.classList.contains("pd-wrap")) [...s.childNodes].forEach((n) => move(s.parentNode, n, s)), s.remove();
  }
  unhide(root);
}

// [r, g, b, alpha] (0 to 255) of a computed colour. rgb() and rgba() are read directly, since
// canvas readback can be blocked or randomised (Firefox resistFingerprinting, Brave); a canvas
// converts the rest (oklch(), color()).
function rgba(c) {
  if (/^rgb/.test(c)) return [...c.match(/[\d.]+/g), 1].map((n, i) => (i > 2 ? n * 255 : +n));
  const x = make("canvas").getContext("2d");
  x.fillStyle = c;
  x.fillRect(0, 0, 1, 1);
  return x.getImageData(0, 0, 1, 1).data;
}
// Perceived brightness, 0 to 255.
const bright = ([r, g, b]) => r * 0.3 + g * 0.6 + b * 0.1;

// Hide everything that is not the deck without knowing the site's class names:
// every sibling of the root and of its ancestors gets inert + display:none.
function isolate(on) {
  const st = E.style;
  if (on) {
    // The nearest opaque background; a translucent one is a tint over what is behind it.
    // A gradient or image cannot be copied, so then use white or near-black, whichever
    // contrasts with the text.
    let bg;
    for (let e = root; e && !bg; e = e.parentElement) {
      const c = getComputedStyle(e);
      if (rgba(c.backgroundColor)[3] > 254) bg = c.backgroundColor;
      else if (c.backgroundImage != "none") break;
    }
    st.setProperty("--pd-host-bg", bg || (bright(rgba(getComputedStyle(root).color)) > 128 ? "#222" : "#fff"));
    for (let e = root; e.parentElement; e = e.parentElement) {
      flat.push(e);
      for (const c of e.parentElement.children)
        if (c != e && c != ui && !c.inert && !/^(HEAD|SCRIPT|STYLE|LINK|META)$/.test(c.tagName)) off.push(c);
    }
    off.forEach((e) => ((e.inert = true), e.classList.add("pd-off")));
    flat.forEach((e) => e.classList.add("pd-flat"));
  } else {
    off.forEach((e) => ((e.inert = false), e.classList.remove("pd-off")));
    flat.forEach((e) => e.classList.remove("pd-flat"));
    off = [];
    flat = [];
    ["--pd-w", "--pd-h", "--pd-host-bg", "--pd-scale"].forEach((p) => st.removeProperty(p));
    E.getAttribute("style") || E.removeAttribute("style");
  }
}

const stepVal = (e) => e.getAttribute("data-step").trim();

// [[element, order]] and the sorted distinct orders. A bare data-step comes next in document order.
function stepsOf(s) {
  let c = 0;
  const list = all(STEP, s).map((e) => {
    const v = stepVal(e);
    const n = /^\d+$/.test(v) ? +v : c + 1;
    c = Math.max(c, n);
    return [e, n];
  });
  return [list, [...new Set(list.map((x) => x[1]))].sort((a, b) => a - b)];
}

/* ---------- present mode ---------- */

// Zoom each slide's content (down to half size) until it fits the stage. Zoom scales
// text in any unit. Each round measures every slide, then writes, so a whole deck costs a few layouts.
function fit(...list) {
  list.forEach((s) => (s.style.removeProperty("--pd-fit"), (s.pdF = 1)));
  for (let k = 0; k < 4 && opt("fit") != "off"; k++)
    list.filter((s) => s.pdF > 0.5 && over(s))
      .map((s) => [s, Math.max(0.5, s.pdF * 0.98 * Math.min(s.clientHeight / s.scrollHeight, s.clientWidth / s.scrollWidth))])
      .forEach(([s, f]) => s.style.setProperty("--pd-fit", (s.pdF = f)));
  list.forEach((s) => over(s) && !s.pdWarned && ((s.pdWarned = 1), log(problem("PD004", s))));
}
const refit = () => fit(...(gridOn() ? slides : [slides[idx]]));

const stage = (w = W, h = H) => (E.style.setProperty("--pd-w", w + "px"), E.style.setProperty("--pd-h", h + "px"));

// An upright screen gets a stage as wide as the normal one is tall and as tall as
// the screen's shape, so the text reflows at about twice the size of a scaled 16:9 slide.
function scale() {
  const p = innerHeight > innerWidth, w = p ? Math.min(W, H) : W, h = p ? (w * innerHeight) / innerWidth : H;
  stage(w, h);
  E.style.setProperty("--pd-scale", Math.min(innerWidth / w, innerHeight / h));
}

export function start(i, fullscreen) {
  if (!ready() || mode == "print") return;
  if (mode) return go(i == null ? idx : i);
  focusBack = D.activeElement;
  hashWas = slideHash() ? "" : location.hash;
  build();
  if (i == null) i = Math.max(0, slides.findIndex((s) => s.getBoundingClientRect().bottom > 80));
  makeUi();
  isolate(true);
  attr("data-pd-mode", (mode = "present"));
  D.body.append(ui);
  // The toolbar is outside the root, so it takes the accent colour set on the root.
  ui.style.setProperty("--pd-accent", getComputedStyle(root).getPropertyValue("--pd-accent"));
  scale();
  t0 = t0 || Date.now();
  if (fullscreen) toggleFs(1);
  if (!root.hasAttribute("tabindex")) (root.tabIndex = -1), (addedTab = 1);
  root.focus({ preventScroll: true });
  announced = idx = -1;
  go(i);
  idle();
}

export function stop() {
  if (mode != "present") return;
  const s = slides[idx], wrap = s.classList.contains("pd-wrap"), target = wrap ? s.firstElementChild : s;
  // Focus goes back to the Present button if presenting started there or the slide starts
  // with it (no <h1>), else to the current slide's heading.
  const f = focusBack == btn || (btn && target == btn.parentNode) ? btn : target && (wrap ? target : target.querySelector(HEADING) || target);
  pause(s);
  mode = null;
  ["data-pd-mode", "data-pd-idle", "data-pd-grid"].forEach((a) => attr(a));
  ui.remove();
  isolate(false);
  unbuild();
  if (fsEl()) toggleFs(0);
  if (addedTab) root.removeAttribute("tabindex"), (addedTab = 0);
  // Only a #slide-N hash is ours to undo; after client-side navigation the URL is the new page's.
  slideHash() && history.replaceState(history.state, "", location.pathname + location.search + hashWas);
  target && target.scrollIntoView();
  if (f && f.isConnected) {
    if (f.tabIndex < 0 && !f.hasAttribute("tabindex")) (f.tabIndex = -1), f.addEventListener("blur", () => f.removeAttribute("tabindex"), { once: true });
    f.focus({ preventScroll: true });
  }
  fire("exit", { index: idx });
}

export function go(i, st = 0) {
  if (mode != "present") {
    start(i);
    if (mode != "present" || !st) return;
  }
  i = Math.max(0, Math.min(slides.length - 1, i | 0));
  const old = slides[idx], n = stepsOf(slides[i])[1].length;
  if (old && old != slides[i]) pause(old), old.classList.remove("pd-cur"), unhide(old);
  idx = i;
  step = st < 0 || st > n ? n : st;
  render();
}

export function next() {
  if (mode != "present") return;
  if (step < stepsOf(slides[idx])[1].length) step++, render();
  else if (idx < slides.length - 1) go(idx + 1);
}

export function prev() {
  if (mode != "present") return;
  if (step > 0) step--, render();
  else if (idx > 0) go(idx - 1, -1);
}

function render() {
  const s = slides[idx], n = slides.length, [list, orders] = stepsOf(s), limit = step ? orders[step - 1] : -1;
  const h = "#slide-" + (idx + 1), detail = { index: idx, step, slide: s };
  s.classList.add("pd-cur");
  list.forEach(([e, o]) => e.toggleAttribute("data-pd-hidden", o > limit));
  fit(s);
  ui.firstChild.style.width = ((idx + 1) / n) * 100 + "%";
  ui.querySelector(".pd-count").textContent = `${idx + 1} / ${n}`;
  if (!notesEl.hidden) notesEl.replaceChildren(...notesOf(s));
  if (gridOn()) s.scrollIntoView({ block: "nearest" });
  // Safari limits history calls: only on a new slide, and a throw must not stop the update.
  try {
    location.hash != h && history.replaceState(history.state, "", h);
  } catch (e) {}
  updateSpeaker();
  if (announced != idx) {
    // Set on a later task: a live region filled in the task that inserts it may not be read.
    const text = `Slide ${idx + 1} of ${n}` + (title(s) && ": " + title(s));
    setTimeout(() => (ui.lastChild.textContent = text));
    if (announced < 0) fire("enter", detail);
    announced = idx;
  }
  fire("change", detail);
}

const pause = (s) => all("audio,video", s).forEach((m) => m.pause());

function notesOf(s) {
  const n = all("aside.notes", s).flatMap((a) => [...a.cloneNode(true).childNodes]);
  return n.length ? n : ["No notes for this slide."];
}

// A: send postdeck:play to the last revealed [data-play] on the slide, else the last
// revealed <audio> or <video>, else the slide. Then toggle the target's media (the
// target itself or the last one inside it), unless a listener called preventDefault()
// or already played or paused it.
function play() {
  const s = slides[idx], last = (sel, el = s) => all(sel, el).filter((e) => !e.closest("[data-pd-hidden]")).pop();
  const t = last("[data-play]") || last("audio,video") || s, m = t.play ? t : t != s && last("audio,video", t), was = m && m.paused;
  if (fire("play", { index: idx }, t) && m && m.paused == was) was ? m.play().catch(() => {}) : m.pause();
}

/* ---------- controls ---------- */

function makeUi() {
  if (ui) return;
  const b = (a, label, extra = "") => `<button type="button" data-a="${a}" aria-label="${label}" title="${label}"${extra}>${svg(ICONS[a])}</button>`;
  ui = make("div", "pd-ui");
  // dir=ltr keeps the chevrons and the "3 / 12" count in order on right-to-left pages.
  ui.innerHTML =
    '<div class="pd-progress"></div><div class="pd-bar" role="group" dir="ltr" aria-label="Presentation controls">' +
    b("prev", "Previous slide") + '<span class="pd-count"></span>' + b("next", "Next slide") +
    b("notes", "Speaker notes", ' aria-pressed="false" aria-controls="pd-notes"') + b("fs", "Full screen", ' aria-pressed="false"') +
    b("exit", "Exit presentation") + '</div><div class="pd-notes" id="pd-notes" hidden></div><div class="pd-live" aria-live="polite"></div>';
  notesEl = ui.querySelector(".pd-notes");
  // iPhone Safari has no element full screen; hide the button there.
  ui.querySelector("[data-a=fs]").hidden = !E.requestFullscreen;
  ui.onclick = (e) => {
    const b = e.target.closest("[data-a]");
    if (!b) return;
    ({ prev, next, notes, fs: () => toggleFs(), exit: stop })[b.dataset.a]();
    // after a mouse click, give focus back so Space keeps moving slides
    if (e.detail && ui.isConnected) b.blur();
  };
}

function notes(show = notesEl.hidden) {
  notesEl.hidden = !show;
  ui.querySelector("[data-a=notes]").setAttribute("aria-pressed", !!show);
  if (show) notesEl.replaceChildren(...notesOf(slides[idx]));
}

function grid(on = !gridOn()) {
  attr("data-pd-grid", on ? "" : null);
  refit();
  slides[idx].scrollIntoView({ block: "nearest" });
}

function toggleFs(on = !fsEl()) {
  try {
    (on ? E.requestFullscreen() : D.exitFullscreen()).catch(() => {});
  } catch (err) {}
}

function onFs() {
  if (!ui) return;
  ui.querySelector("[data-a=fs]").setAttribute("aria-pressed", !!fsEl());
  if (mode == "present") scale();
}

function idle() {
  attr("data-pd-idle");
  clearTimeout(idleT);
  if (mode == "present") idleT = setTimeout(() => mode == "present" && attr("data-pd-idle", ""), 2500);
}

/* ---------- speaker window ---------- */

// An about:blank popup is same-origin with the deck (also from file://), so the deck
// builds and updates its DOM directly. Its buttons and keys call the deck's functions.
// A popup left from before a reload, or owned by another deck, is rebuilt:
// document.open() drops its old content and listeners.
function speaker() {
  const w = open("", "postdeck-speaker", "width=980,height=620");
  let d;
  try {
    d = w.document;
  } catch (e) {
    return;
  }
  sp = w;
  if (w.pdDeck != api) {
    d.open();
    d.close();
    w.pdDeck = api;
    d.documentElement.lang = E.lang;
    d.documentElement.setAttribute("data-pd-mode", "speaker");
    d.title = "Speaker view";
    for (const n of all('link[rel~="stylesheet"],style')) {
      const c = d.importNode(n, true);
      if (n.href) c.href = n.href;
      d.head.append(c);
    }
    d.body.innerHTML =
      '<div id="pd-sp"><p class="pd-sp-bar"><span id="pd-pos"></span><button id="pd-p">Previous</button><button id="pd-n">Next</button>' +
      '<b id="pd-t">0:00</b><button id="pd-r">Reset timer</button></p><div id="pd-sn"></div><div><p id="pd-nt"></p><div id="pd-nx" class="pd-root"></div></div></div>';
    d.getElementById("pd-p").onclick = prev;
    d.getElementById("pd-n").onclick = next;
    d.getElementById("pd-r").onclick = () => ((t0 = Date.now()), tick());
    d.addEventListener("keydown", (e) => onKey(e, 1));
  }
  clearInterval(spTimer);
  spTimer = setInterval(tick, 1000);
  updateSpeaker();
  tick();
}

// False once the window is closed or another deck has taken it over.
const spMine = () => sp && !sp.closed && sp.pdDeck == api;

function tick() {
  if (!spMine()) return clearInterval(spTimer);
  const t = ((Date.now() - t0) / 1000) | 0;
  sp.document.getElementById("pd-t").textContent = ((t / 60) | 0) + ":" + String(t % 60).padStart(2, "0");
}

function updateSpeaker() {
  if (!spMine()) return;
  const $ = (id) => sp.document.getElementById(id), s = slides[idx], nx = slides[idx + 1], n = stepsOf(s)[1].length;
  $("pd-pos").textContent = `Slide ${idx + 1} of ${slides.length}${n ? ` (step ${step} of ${n})` : ""}: ${title(s)}`;
  $("pd-sn").replaceChildren(...notesOf(s));
  $("pd-nt").textContent = nx ? "Next: " + title(nx) : "Last slide";
  const c = nx && nx.cloneNode(true);
  if (c) {
    c.classList.remove("pd-cur");
    // A slide at the deck's stage size, zoomed to the 384 px wide preview box.
    c.style.cssText += `--pd-w:${W}px;--pd-h:${H}px;zoom:${384 / W}`;
    unhide(c);
    all("iframe,video,audio,script", c).forEach((e) => e.remove());
    [c, ...all("[id]", c)].forEach((e) => e.removeAttribute("id"));
  }
  $("pd-nx").replaceChildren(...(c ? [c] : []));
}

/* ---------- print ---------- */

// Switch to the print layout, building the slides if not presenting, or back to mode `was`.
function printLayout(on, was) {
  if (on) was || (build(), isolate(true)), stage(), attr("data-pd-mode", "print");
  else if (was) attr("data-pd-mode", was), scale(), render(), refit();
  else attr("data-pd-mode"), isolate(false), unbuild();
}

function preparePrint() {
  if (!ready() || mode == "print") return;
  printLayout(1, (printWas = mode));
  mode = "print";
  unhide(root);
  pageStyle = make("style");
  pageStyle.textContent = `@page{size:${W}px ${H}px;margin:0}`;
  D.head.append(pageStyle);
  fit(...slides);
  return 1;
}

function endPrint() {
  if (mode != "print") return;
  pageStyle.remove();
  lazy.forEach((i) => (i.loading = "lazy"));
  lazy = [];
  printLayout(0, (mode = printWas));
}

// One slide per page with every step shown. Waits for fonts and images first.
export async function print() {
  if (!preparePrint()) return;
  (lazy = all("img[loading=lazy]", root)).forEach((i) => (i.loading = "eager"));
  const imgs = all("img", root).map((i) => i.decode().catch(() => {}));
  await Promise.race([Promise.all([D.fonts && D.fonts.ready, ...imgs]), new Promise((r) => setTimeout(r, 5000))]);
  fit(...slides);
  window.print();
}

/* ---------- input ---------- */

// Letter keys work only while presenting. Shift+F starts presenting from anywhere on the
// page outside a form field. It types a capital F, so data-postdeck-keys="off" turns it off.
function onKey(e, fromSpeaker) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  // composedPath()[0] is the focused element, also inside a web component's shadow root.
  const k = e.key, t = e.composedPath()[0], c = (s) => t.closest && t.closest(s), field = c(FIELD);
  // The letter, from the physical key on layouts without Latin letters. Case comes from
  // Shift only, so Caps Lock changes nothing.
  const l = (/^[a-z]$/i.test(k) ? k : (/^Key(.)$/.exec(e.code) || "")[1] || "").toLowerCase();
  if (mode == "print" && k == "Escape") return endPrint();
  if (mode != "present") {
    if (l == "f" && e.shiftKey && !field && !fromSpeaker && root && opt("keys") != "off") e.preventDefault(), start(null, 1);
    return;
  }
  if (k == "Escape") {
    e.preventDefault();
    return field ? t.blur() : gridOn() ? grid(0) : !notesEl.hidden ? notes(0) : fromSpeaker || stop();
  }
  if ((!/^Page/.test(k) && (field || (!l && c(KEYED)))) || ((k == " " || k == "Enter") && c("button,a,summary"))) return;
  let a = {
    ArrowRight: next, ArrowDown: next, PageDown: next, " ": next,
    ArrowLeft: prev, ArrowUp: prev, PageUp: prev,
    Home: () => go(0), End: () => go(slides.length - 1), Enter: () => gridOn() && grid(0),
  }[k];
  if (!a && !fromSpeaker) a = l == "f" && e.shiftKey ? stop : { f: toggleFs, n: notes, s: speaker, p: print, g: grid, o: grid, a: play }[l];
  if (a) e.preventDefault(), a();
}

// Click or tap on the slide = next. On touch, a tap on the left third = previous.
function onClick(e) {
  if (mode != "present" || e.button || e.defaultPrevented) return;
  if (swiped) return (swiped = 0);
  const t = e.target, s = t.closest(".pd-slide");
  if (gridOn()) return s && (go(slides.indexOf(s)), grid(0));
  if (t.closest(NOADVANCE) || String(getSelection())) return;
  touch && e.clientX < innerWidth / 3 ? prev() : next();
}

/* ---------- validator ---------- */

const MESSAGES = {
  PD001: ["error", "No deck root found.", "Add data-postdeck to the element that holds the post, usually <article>."],
  PD002: ["error", "The deck root has no slides.", "Make each slide a <section> directly inside the root, or use <h2> headings directly inside it."],
  PD003: ["warn", "A <section> inside a <section> shows as part of the outer slide.", "Move it directly under the root, or make it a <div>."],
  PD004: ["warn", "Slide content does not fit the stage.", 'Move text into <aside class="notes">, mark it data-only="post", or split the slide.'],
  PD005: ["warn", "Step numbers have a gap or are not whole numbers. Steps run in sorted order.", "Number steps 1, 2, 3, or use bare data-step for document order."],
  PD006: ["warn", '<aside class="notes"> outside every slide is never shown.', "Move it inside the slide it belongs to."],
  PD007: ["warn", "Found reveal.js markup (.reveal wrapper or class=fragment).", 'Remove the .reveal and .slides wrappers and any Reveal.initialize() call. Replace class="fragment" with data-step.'],
  PD010: ["warn", "Slide has no heading, so the speaker window and screen readers have no title for it.", "Start the slide with an <h2>."],
  PD011: ["warn", "This <h2> is outside the <section> slides, so it is not a slide.", 'Mark sections that are not slides data-only="post", or put each slide in a <section>.'],
};

const problem = (code, element = null) => {
  const [level, message, fix] = MESSAGES[code];
  return { code, level, message, fix, element };
};
const log = (p) => console[p.level](`postdeck ${p.code}: ${p.message}\nFix: ${p.fix}`, p.element || "");

function check(deep) {
  if (!root) return [problem("PD001")];
  const out = [], add = (c, e) => out.push(problem(c, e)), groups = plan(), rv = D.querySelector(".reveal>.slides") || root.querySelector(".fragment");
  const nodes = (g) => (g.nodeType ? [g] : g.filter((n) => n.nodeType == 1));
  const find = (g, sel) => nodes(g).flatMap((n) => [...(n.matches(sel) ? [n] : []), ...n.querySelectorAll(sel)]);
  if (!groups.length) add("PD002", root);
  all("section section", root).forEach((s) => add("PD003", s));
  for (const g of groups) {
    const vals = find(g, STEP).map(stepVal).filter(Boolean);
    const nums = [...new Set(vals.map(Number))].sort((a, b) => a - b);
    if (vals.some((v) => !/^\d+$/.test(v)) || nums.some((n, i) => i && n != nums[i - 1] + 1)) add("PD005", nodes(g)[0]);
    if (!find(g, HEADING).length) add("PD010", nodes(g)[0]);
  }
  for (const n of all("aside.notes")) {
    let t = n;
    while (t && t.parentNode != root) t = t.parentNode;
    if (!groups.some((g) => (g.nodeType ? g == t : g.includes(t)))) add("PD006", n);
  }
  if (rv) add("PD007", rv);
  if (mixed) add("PD011", mixed);
  // Overflow: lay out every slide at stage size (the print layout), measure, restore.
  // Not while presenting (fit() warns then). Keep the scroll position, which Firefox loses.
  if (deep && groups.length && !mode) {
    const x = scrollX, y = scrollY;
    printLayout(1);
    for (const s of slides) if (over(s)) add("PD004", s.classList.contains("pd-wrap") ? s.firstElementChild : s);
    printLayout(0);
    scrollTo(x, y);
  }
  return out;
}

function report(list) {
  const n = root ? plan().length : 0;
  console.groupCollapsed(`postdeck: ${list.length} problem(s), ${n} slide(s)`);
  list.forEach(log);
  console.groupEnd();
}

export function validate() {
  if (!root) init();
  const found = root;
  root = root || findRoot();
  const list = check(1);
  report(list);
  root = found;
  return list;
}

/* ---------- setup ---------- */

function ready() {
  if (!root) init();
  return root && (mode || plan().length);
}

// Calling init() again after the root left the page (client-side navigation), or with
// another root, stops presenting and moves postdeck to the new root.
export function init(el) {
  if (el && !el.nodeType) console.warn("postdeck: init() takes an element, not options. Options are data-postdeck-* attributes on the root."), (el = null);
  if (inited && root && root.isConnected && (!el || el == root)) return api;
  if (inited && root) stop(), btn && btn.parentNode.remove(), root.classList.remove("pd-root"), (btn = null);
  D = document;
  E = D.documentElement;
  const q = location.search, debug = /[?&]postdeck=validate\b/.test(q);
  root = el || findRoot();
  const explicit = root && (el || root.hasAttribute("data-postdeck"));
  if (!explicit && !(root && plan().length)) return debug && report(check()), (root = null), api;
  if (!explicit) console.info(`postdeck: no [data-postdeck] element, using <${root.localName}>.`);
  root.classList.add("pd-root");
  const size = /^(\d+)x(\d+)$/.exec(opt("size"));
  [W, H] = size ? [+size[1], +size[2]] : [1280, 720];
  if (plan().length && opt("button") != "none") {
    const p = make("p", "pd-present"), ph = D.querySelector("[data-postdeck-button]:not([data-postdeck])"), h1 = root.querySelector("h1");
    p.innerHTML = `<button type="button" aria-keyshortcuts="Shift+F" title="Present (Shift+F)">${svg(ICONS.play)}Present</button>`;
    // Focus it first: Safari does not focus a clicked button, and stop() returns focus to it.
    (btn = p.firstChild).onclick = () => (btn.focus(), start(null, 1));
    ph ? ph.append(p) : h1 ? h1.after(p) : root.prepend(p);
  }
  if (!inited) {
    inited = 1;
    const on = (t, ev, f, o) => t.addEventListener(ev, f, o);
    on(D, "keydown", onKey);
    on(D, "click", onClick);
    on(D, "pointerdown", (e) => {
      touch = e.pointerType == "touch";
      down = e.isPrimary && !e.target.closest(KEYED + ",[data-noadvance]") && [e.clientX, e.clientY];
      swiped = 0;
      idle();
    });
    // Horizontal swipe on touch or pen: left = next, right = previous.
    on(D, "pointerup", (e) => {
      if (mode != "present" || !down || e.pointerType == "mouse") return;
      const dx = e.clientX - down[0];
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - down[1])) (swiped = 1), dx < 0 ? next() : prev();
    });
    on(D, "mousemove", () => mode == "present" && idle());
    on(D, "fullscreenchange", onFs);
    on(D, "load", () => mode == "present" && refit(), true);
    on(window, "resize", () => mode == "present" && (scale(), refit()));
    on(window, "beforeprint", () => mode == "present" && preparePrint());
    on(window, "afterprint", endPrint);
    on(window, "hashchange", () => slideHash() && go(slideHash()[1] - 1));
  }
  if (debug || root.hasAttribute("data-postdeck-debug")) validate();
  // Readers' consoles get one debug line at most; ?postdeck=validate lists the problems.
  else check().length && console.debug("postdeck: found problems. Add ?postdeck=validate to the URL to list them.");
  if (slideHash()) start(slideHash()[1] - 1);
  if (/[?&]print(&|=|$)/.test(q)) print();
  return api;
}

export const api = {
  version, init, start: (i) => start(i), stop, next, prev, go, print, validate,
  get index() { return idx; },
  get step() { return step; },
  get presenting() { return mode == "present"; },
  get slides() { return mode ? slides.slice() : []; },
};

export default api;
