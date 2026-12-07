/*
 * postdeck: present a blog post as a 16:9 slideshow.
 * The article stays the default view; Present (or Shift+F) shows one slide at a time.
 * Spec for people and AI assistants: llms.txt. MIT license.
 *
 * This module has no side effects on import. Call init() (the classic
 * script build does that for you on DOMContentLoaded).
 */
export const version = "0.1.0";

const STEP = "[data-step],.fragment,[data-fragment-index]";
const NOADVANCE = "a,button,input,select,textarea,label,summary,audio,video,iframe,[contenteditable],[role=button],[role=slider],[data-noadvance],.pd-ui";
const HEADING = "h1,h2,h3,h4,h5,h6";
const ICONS = {
  play: "M7 4v16l13-8z",
  prev: "M15 18l-6-6 6-6",
  next: "M9 18l6-6-6-6",
  notes: "M4 6h16M4 12h16M4 18h10",
  fs: "M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5",
  exit: "M18 6 6 18M6 6l12 12",
};

let root, ui, btn, notesEl, sp, spTimer, t0, idleT, printWas, pageStyle, down, swiped, pointerType, focusBack, addedTab;
let slides = [], idx = 0, step = 0, mode = null, announced = -1, off = [], flat = [], W = 1280, H = 720;

const html = () => document.documentElement;
const all = (sel, el = document) => [...el.querySelectorAll(sel)];
const make = (tag, cls) => Object.assign(document.createElement(tag), { className: cls || "" });
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const opt = (name) => root.getAttribute("data-postdeck-" + name);
const attr = (name, v) => (v == null ? html().removeAttribute(name) : html().setAttribute(name, v));
const fire = (name, detail, el = root) =>
  el.dispatchEvent(new CustomEvent("postdeck:" + name, { bubbles: true, cancelable: true, detail }));
const title = (s) => ((s && s.querySelector(HEADING)) || { textContent: "" }).textContent.trim();
const isPost = (n) => n.nodeType == 1 && n.matches("[data-only=post]");
const content = (n) =>
  n.nodeType == 3 ? n.data.trim() : n.nodeType == 1 && !n.matches("script,style,template,link,meta,.pd-present,[data-only=post],[hidden]");
const over = (s) => s.scrollHeight > s.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1;
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const fsOk = () => !!(html().requestFullscreen || html().webkitRequestFullscreen);

/* ---------- discovery ---------- */

function findRoot() {
  let r = document.querySelector("[data-postdeck]") || document.querySelector(".reveal>.slides");
  if (r) return r;
  const a = all("article");
  return a.length == 1 ? a[0] : document.querySelector("main");
}

// Slide groups without touching the DOM: a <section> element, or an array of nodes to wrap.
function plan() {
  const kids = [...root.childNodes];
  const tag = opt("split") || (kids.some((n) => n.localName == "section" && !isPost(n)) ? "section" : "h2");
  const out = [];
  let g = [], found;
  const push = () => (g.some(content) && out.push(g), (g = []));
  for (const n of kids) {
    if (n.localName == tag && !isPost(n)) {
      push();
      found = 1;
      tag == "section" ? out.push(n) : (g = [n]);
    } else if (tag != "section" || !out.length) g.push(n);
  }
  push();
  return found ? out : [];
}

function build() {
  slides = plan().map((g) => {
    if (g.nodeType) return g;
    const s = make("section", "pd-wrap");
    g[0].before(s);
    s.append(...g);
    return s;
  });
  slides.forEach((s, i) => {
    s.classList.add("pd-slide");
    if (!s.hasAttribute("role")) {
      s.setAttribute("role", "group");
      s.setAttribute("aria-roledescription", "slide");
      s.setAttribute("aria-label", `${i + 1} of ${slides.length}`);
      s.setAttribute("data-pd-aria", "");
    }
  });
}

function unbuild() {
  for (const s of slides) {
    s.classList.remove("pd-slide", "pd-cur");
    s.style.removeProperty("--pd-fit");
    if (s.hasAttribute("data-pd-aria"))
      ["role", "aria-roledescription", "aria-label", "data-pd-aria"].forEach((a) => s.removeAttribute(a));
    if (!s.className) s.removeAttribute("class");
    if (!s.getAttribute("style")) s.removeAttribute("style");
    if (s.classList.contains("pd-wrap")) s.replaceWith(...s.childNodes);
  }
  all("[data-pd-hidden]", root).forEach((e) => e.removeAttribute("data-pd-hidden"));
}

// Hide everything that is not the deck, without knowing the site's class names.
function isolate(on) {
  if (on) {
    let bg = "";
    for (let e = root; e && !bg; e = e.parentElement) {
      const c = getComputedStyle(e).backgroundColor;
      if (c && c != "transparent" && !/,\s*0\)$/.test(c)) bg = c;
    }
    const st = html().style;
    st.setProperty("--pd-w", W + "px");
    st.setProperty("--pd-h", H + "px");
    if (bg) st.setProperty("--pd-host-bg", bg);
    for (let e = root; e.parentElement; e = e.parentElement) {
      flat.push(e);
      for (const c of e.parentElement.children)
        if (c != e && c != ui && !c.inert && !/^(HEAD|SCRIPT|STYLE|LINK|META)$/.test(c.tagName)) {
          c.inert = true;
          off.push(c);
        }
    }
    flat.forEach((e) => e.classList.add("pd-flat"));
    off.forEach((e) => e.classList.add("pd-off"));
  } else {
    off.forEach((e) => ((e.inert = false), e.classList.remove("pd-off")));
    flat.forEach((e) => e.classList.remove("pd-flat"));
    off = [];
    flat = [];
    ["--pd-w", "--pd-h", "--pd-host-bg", "--pd-scale"].forEach((p) => html().style.removeProperty(p));
    if (!html().getAttribute("style")) html().removeAttribute("style");
  }
}

/* ---------- steps ---------- */

// [[element, order]], plus the sorted distinct orders. Bare data-step = next in document order.
function stepsOf(s) {
  let c = 0;
  const list = all(STEP, s).map((e) => {
    const v = (e.getAttribute("data-step") || e.getAttribute("data-fragment-index") || "").trim();
    const n = /^\d+$/.test(v) ? +v : c + 1;
    c = Math.max(c, n);
    return [e, n];
  });
  return [list, [...new Set(list.map((x) => x[1]))].sort((a, b) => a - b)];
}

/* ---------- present mode ---------- */

function fit(s) {
  let f = 1;
  s.style.removeProperty("--pd-fit");
  if (opt("fit") != "off")
    for (let k = 0; k < 4 && f > 0.5 && over(s); k++)
      s.style.setProperty("--pd-fit", (f = Math.max(0.5, f * 0.98 * Math.min(s.clientHeight / s.scrollHeight, s.clientWidth / s.scrollWidth))));
  if (over(s) && !s.pdWarned) {
    s.pdWarned = 1;
    console.warn(`postdeck PD004: slide ${slides.indexOf(s) + 1} does not fit the stage.\nFix: move text into <aside class="notes">, mark it data-only="post", or split the slide.`, s);
  }
}

function scale() {
  html().style.setProperty("--pd-scale", Math.min(innerWidth / W, innerHeight / H));
}

function firstVisible() {
  const i = slides.findIndex((s) => s.getBoundingClientRect().bottom > 80);
  return i < 0 ? 0 : i;
}

export function start(i, fullscreen) {
  if (!ready()) return;
  if (mode == "present") return go(i == null ? idx : i);
  if (mode) return;
  focusBack = document.activeElement;
  build();
  if (i == null) i = firstVisible();
  makeUi();
  isolate(true);
  attr("data-pd-mode", (mode = "present"));
  document.body.append(ui);
  scale();
  t0 = t0 || Date.now();
  if (fullscreen) toggleFs(true);
  if (!root.hasAttribute("tabindex")) (root.tabIndex = -1), (addedTab = 1);
  root.focus({ preventScroll: true });
  announced = -1;
  idx = -1;
  go(i);
  fire("enter", { index: idx });
  idle();
}

export function stop() {
  if (mode != "present") return;
  const s = slides[idx];
  const target = s.classList.contains("pd-wrap") ? s.firstElementChild : s;
  pause(s);
  mode = null;
  ["data-pd-mode", "data-pd-idle", "data-pd-grid"].forEach((a) => attr(a));
  clearTimeout(idleT);
  ui.remove();
  isolate(false);
  unbuild();
  if (fsEl()) toggleFs(false);
  if (addedTab) root.removeAttribute("tabindex"), (addedTab = 0);
  history.replaceState(history.state, "", location.pathname + location.search);
  target && target.scrollIntoView();
  const f = btn || focusBack;
  f && f.isConnected && f.focus({ preventScroll: true });
  fire("exit", { index: idx });
}

export function go(i, st = 0) {
  if (mode != "present") return start(i);
  i = Math.max(0, Math.min(slides.length - 1, i | 0));
  const old = slides[idx];
  if (old && old != slides[i]) {
    pause(old);
    old.classList.remove("pd-cur");
    all("[data-pd-hidden]", old).forEach((e) => e.removeAttribute("data-pd-hidden"));
  }
  idx = i;
  step = st < 0 ? stepsOf(slides[i])[1].length : st;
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
  const s = slides[idx];
  const [list, orders] = stepsOf(s);
  const limit = step ? orders[step - 1] : -1;
  s.classList.add("pd-cur");
  list.forEach(([e, n]) => e.toggleAttribute("data-pd-hidden", n > limit));
  fit(s);
  ui.firstChild.style.width = ((idx + 1) / slides.length) * 100 + "%";
  ui.querySelector(".pd-count").textContent = `${idx + 1} / ${slides.length}`;
  if (announced != idx) {
    announced = idx;
    ui.lastChild.textContent = `Slide ${idx + 1} of ${slides.length}` + (title(s) ? ": " + title(s) : "");
  }
  if (!notesEl.hidden) notesEl.replaceChildren(...notesOf(s));
  if (html().hasAttribute("data-pd-grid")) s.scrollIntoView({ block: "nearest" });
  history.replaceState(history.state, "", "#slide-" + (idx + 1));
  updateSpeaker();
  fire("change", { index: idx, step, slide: s });
}

function pause(s) {
  all("audio,video", s).forEach((m) => m.pause());
}

function notesOf(s) {
  const n = all("aside.notes", s).flatMap((a) => [...a.cloneNode(true).childNodes]);
  return n.length ? n : ["No notes for this slide."];
}

function play() {
  const s = slides[idx];
  const t = all("[data-play],audio,video", s).filter((e) => !e.closest("[data-pd-hidden]")).pop() || s;
  if (fire("play", { index: idx }, t) && t.play) t.paused ? t.play().catch(() => {}) : t.pause();
}

/* ---------- on-screen controls ---------- */

function makeUi() {
  if (ui) return;
  const b = (a, label, extra = "") =>
    `<button type="button" data-a="${a}" aria-label="${label}" title="${label}"${extra}>${svg(ICONS[a])}</button>`;
  ui = make("div", "pd-ui");
  ui.innerHTML =
    '<div class="pd-progress"></div><div class="pd-bar" role="toolbar" aria-label="Presentation controls">' +
    b("prev", "Previous slide") +
    '<span class="pd-count"></span>' +
    b("next", "Next slide") +
    b("notes", "Speaker notes", ' aria-pressed="false" aria-controls="pd-notes"') +
    b("fs", "Full screen", ' aria-pressed="false"') +
    b("exit", "Exit presentation") +
    '</div><div class="pd-notes" id="pd-notes" hidden></div><div class="pd-live" aria-live="polite"></div>';
  notesEl = ui.querySelector(".pd-notes");
  ui.querySelector('[data-a="fs"]').hidden = !fsOk();
  ui.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]");
    if (!b) return;
    ({ prev, next, notes, fs: () => toggleFs(), exit: stop })[b.dataset.a]();
    if (e.detail && ui.isConnected) b.blur();
  });
}

function notes(show = notesEl.hidden) {
  notesEl.hidden = !show;
  ui.querySelector('[data-a="notes"]').setAttribute("aria-pressed", show);
  if (show) notesEl.replaceChildren(...notesOf(slides[idx]));
}

function grid(on = !html().hasAttribute("data-pd-grid")) {
  attr("data-pd-grid", on ? "" : null);
  slides[idx].scrollIntoView({ block: "nearest" });
}

function toggleFs(on = !fsEl()) {
  try {
    const d = document, e = html();
    const r = on ? (e.requestFullscreen || e.webkitRequestFullscreen).call(e) : (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    r && r.catch && r.catch(() => {});
  } catch (err) {}
}

function onFs() {
  if (!ui) return;
  const on = !!fsEl(), b = ui.querySelector('[data-a="fs"]');
  b.setAttribute("aria-pressed", on);
  b.setAttribute("aria-label", (b.title = on ? "Exit full screen" : "Full screen"));
  if (mode == "present") scale();
}

function idle() {
  attr("data-pd-idle");
  clearTimeout(idleT);
  if (mode == "present") idleT = setTimeout(() => mode == "present" && attr("data-pd-idle", ""), 2500);
}

/* ---------- speaker window ---------- */

function speaker() {
  const w = open("", "postdeck-speaker", "width=980,height=620");
  if (!w) return;
  sp = w;
  const d = w.document, $ = (id) => d.getElementById(id);
  if (!$("pd-sp")) {
    d.title = "Speaker view";
    d.documentElement.setAttribute("data-pd-mode", "speaker");
    for (const n of all('link[rel~="stylesheet"],style')) {
      const c = d.importNode(n, true);
      if (n.href) c.href = n.href;
      d.head.append(c);
    }
    d.body.innerHTML =
      '<div id="pd-sp"><p class="pd-sp-bar"><span id="pd-pos"></span><button id="pd-p">Previous</button><button id="pd-n">Next</button>' +
      '<b id="pd-t">0:00</b><button id="pd-r">Reset timer</button></p><div id="pd-sn"></div><div><p id="pd-nt"></p><div id="pd-nx" class="pd-root"></div></div></div>';
    $("pd-p").onclick = prev;
    $("pd-n").onclick = next;
    $("pd-r").onclick = () => ((t0 = Date.now()), tick());
    d.addEventListener("keydown", (e) => onKey(e, 1));
  }
  clearInterval(spTimer);
  spTimer = setInterval(tick, 1000);
  updateSpeaker();
  tick();
}

function tick() {
  if (!sp || sp.closed) return clearInterval(spTimer);
  const t = ((Date.now() - t0) / 1000) | 0;
  sp.document.getElementById("pd-t").textContent = ((t / 60) | 0) + ":" + String(t % 60).padStart(2, "0");
}

function updateSpeaker() {
  if (!sp || sp.closed || !sp.document.getElementById("pd-sp")) return;
  const $ = (id) => sp.document.getElementById(id), s = slides[idx], nx = slides[idx + 1], n = stepsOf(s)[1].length;
  $("pd-pos").textContent = `Slide ${idx + 1} of ${slides.length}` + (n ? `, step ${step} of ${n}` : "") + ". " + title(s);
  $("pd-sn").replaceChildren(...notesOf(s));
  $("pd-nt").textContent = nx ? "Next: " + title(nx) : "Last slide";
  const c = nx && nx.cloneNode(true);
  if (c) {
    c.classList.remove("pd-cur");
    c.removeAttribute("id");
    all("[data-pd-hidden]", c).forEach((e) => e.removeAttribute("data-pd-hidden"));
    all("iframe,video,audio,script", c).forEach((e) => e.remove());
    all("[id]", c).forEach((e) => e.removeAttribute("id"));
  }
  $("pd-nx").replaceChildren(...(c ? [c] : []));
}

/* ---------- print ---------- */

function preparePrint() {
  if (!ready() || mode == "print") return;
  printWas = mode;
  if (!mode) build(), isolate(true);
  attr("data-pd-mode", (mode = "print"));
  all("[data-pd-hidden]", root).forEach((e) => e.removeAttribute("data-pd-hidden"));
  pageStyle = make("style");
  pageStyle.textContent = `@page{size:${W}px ${H}px;margin:0}`;
  document.head.append(pageStyle);
  slides.forEach(fit);
  return 1;
}

function endPrint() {
  if (mode != "print") return;
  pageStyle.remove();
  if (printWas) attr("data-pd-mode", (mode = printWas)), render();
  else (mode = null), attr("data-pd-mode"), isolate(false), unbuild();
}

export async function print() {
  if (!preparePrint()) return;
  const imgs = all("img", root).map((i) => ((i.loading = "eager"), i.decode().catch(() => {})));
  await Promise.race([Promise.all([document.fonts && document.fonts.ready, ...imgs]), new Promise((r) => setTimeout(r, 5000))]);
  slides.forEach(fit);
  window.print();
}

/* ---------- input ---------- */

function onKey(e, fromSpeaker) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  const k = e.key, t = e.target, field = t.closest && t.closest("input,textarea,select,[contenteditable]");
  if (mode == "print" && k == "Escape") return endPrint();
  if (mode != "present") {
    if (k == "F" && e.shiftKey && !field && !fromSpeaker && root && opt("keys") != "off") e.preventDefault(), start(null, 1);
    return;
  }
  if (k == "Escape") {
    e.preventDefault();
    return field ? t.blur() : html().hasAttribute("data-pd-grid") ? grid(0) : !notesEl.hidden ? notes(0) : fromSpeaker || stop();
  }
  if (field && !/^Page/.test(k)) return;
  if ((k == " " || k == "Enter") && t.closest("button,a,summary")) return;
  let a = {
    ArrowRight: next, ArrowDown: next, PageDown: next, " ": next,
    ArrowLeft: prev, ArrowUp: prev, PageUp: prev,
    Home: () => go(0), End: () => go(slides.length - 1),
    Enter: () => html().hasAttribute("data-pd-grid") && grid(0),
  }[k];
  if (!a && !fromSpeaker) a = k == "F" ? stop : { f: toggleFs, n: notes, s: speaker, p: print, g: grid, o: grid, a: play }[k.toLowerCase()];
  if (a) e.preventDefault(), a();
}

function onClick(e) {
  if (mode != "present" || e.button || e.defaultPrevented) return;
  if (swiped) return (swiped = 0);
  const t = e.target;
  if (html().hasAttribute("data-pd-grid")) {
    const s = t.closest(".pd-slide");
    return s && (go(slides.indexOf(s)), grid(0));
  }
  if (t.closest(NOADVANCE) || String(getSelection())) return;
  pointerType == "touch" && e.clientX < innerWidth / 3 ? prev() : next();
}

/* ---------- validator ---------- */

const MESSAGES = {
  PD001: ["error", "No deck root found.", "Add data-postdeck to the element that contains the post (usually <article>)."],
  PD002: ["error", "The deck root has no slides.", "Make each slide a direct-child <section> of the root, or use <h2> headings as direct children of the root."],
  PD003: ["warn", "A <section> is nested inside another <section>. postdeck has no vertical slides; it is shown as part of the outer slide.", "Move it out to be a direct child of the root, or change it to a <div>."],
  PD004: ["warn", "Slide content is taller or wider than the stage.", 'Move text into <aside class="notes">, mark it data-only="post", or split the slide.'],
  PD005: ["warn", "Step numbers skip a value or are not whole numbers; steps are shown in sorted order.", 'Number steps 1, 2, 3 without gaps, or use bare data-step for document order.'],
  PD006: ["warn", '<aside class="notes"> is outside every slide, so it is never shown.', "Move it inside the <section> it belongs to."],
  PD007: ["warn", "reveal.js wrapper (.reveal or .slides) found. postdeck does not need it and has no Reveal.initialize().", "Remove the wrappers and put data-postdeck on the element that directly contains the <section>s."],
  PD008: ["info", 'class="fragment" / data-fragment-index work as aliases.', "Use data-step (bare, or data-step=\"2\" for an explicit order)."],
  PD009: ["info", "An ancestor of the deck root has transform, filter or contain. postdeck turns these off while presenting.", "None needed. To avoid the override, move the deck root out of the transformed element."],
  PD010: ["warn", "Slide has no heading. The speaker view and screen reader announcement use the first heading.", "Start the slide with an <h2>."],
};

function check(deep) {
  const out = [];
  const add = (code, element) => {
    const [level, message, fix] = MESSAGES[code];
    out.push({ code, level, message, fix, element: element || null });
  };
  if (!root) return add("PD001"), out;
  const groups = plan();
  const nodes = (g) => (g.nodeType ? [g] : g.filter((n) => n.nodeType == 1));
  const find = (g, sel) => nodes(g).flatMap((n) => [...(n.matches(sel) ? [n] : []), ...n.querySelectorAll(sel)]);
  const top = (e) => { while (e && e.parentNode != root) e = e.parentNode; return e; };
  if (!groups.length) add("PD002", root);
  all("section section", root).forEach((s) => add("PD003", s));
  groups.forEach((g) => {
    const vals = find(g, STEP).map((e) => (e.getAttribute("data-step") || e.getAttribute("data-fragment-index") || "").trim()).filter(Boolean);
    const nums = [...new Set(vals.map(Number))].sort((a, b) => a - b);
    if (vals.some((v) => !/^\d+$/.test(v)) || nums.some((n, i) => i && n != nums[i - 1] + 1)) add("PD005", nodes(g)[0]);
    if (!find(g, HEADING).length) add("PD010", nodes(g)[0]);
  });
  all("aside.notes").forEach((n) => {
    const t = top(n);
    if (!groups.some((g) => (g.nodeType ? g == t : g.includes(t)))) add("PD006", n);
  });
  if (document.querySelector(".reveal,.reveal>.slides")) add("PD007", document.querySelector(".reveal") || root);
  const alias = root.querySelector(".fragment,[data-fragment-index]");
  if (alias) add("PD008", alias);
  for (let e = root.parentElement; e; e = e.parentElement) {
    const c = getComputedStyle(e);
    if (c.transform != "none" || c.filter != "none" || c.perspective != "none" || /paint|layout|strict|content/.test(c.contain)) {
      add("PD009", e);
      break;
    }
  }
  if (deep && groups.length && mode != "print") {
    const was = mode;
    if (!was) build(), isolate(true);
    attr("data-pd-mode", "print");
    slides.forEach((s) => {
      s.style.removeProperty("--pd-fit");
      if (over(s)) add("PD004", s.classList.contains("pd-wrap") ? s.firstElementChild : s);
    });
    if (was) attr("data-pd-mode", was), render();
    else attr("data-pd-mode"), isolate(false), unbuild();
  }
  return out;
}

function report(list, always) {
  if (!list.length && !always) return;
  const n = root ? plan().length : 0;
  console.groupCollapsed(`postdeck: ${list.length || "no"} problem${list.length == 1 ? "" : "s"}, ${n} slide${n == 1 ? "" : "s"}`);
  list.forEach((p) => console[p.level == "info" ? "info" : p.level](`postdeck ${p.code}: ${p.message}\nFix: ${p.fix}`, p.element || ""));
  console.groupEnd();
}

export function validate() {
  if (!root) init();
  const found = root;
  root = root || findRoot();
  const list = check(1);
  report(list, 1);
  root = found;
  return list;
}

/* ---------- setup ---------- */

function ready() {
  if (!root) init();
  return root && (mode || plan().length);
}

let inited;
export function init(el) {
  if (inited) return api;
  const q = location.search, debug = /[?&]postdeck=validate\b/.test(q);
  root = el || findRoot();
  const explicit = root && (el || root.hasAttribute("data-postdeck"));
  if (!explicit && !(root && plan().length)) return debug && report(check(), 1), (root = null), api;
  if (!explicit) console.info(`postdeck: no [data-postdeck] element, using <${root.localName}>. Add data-postdeck to the post's root element to choose it.`);
  inited = 1;
  root.classList.add("pd-root");
  const size = /^(\d+)x(\d+)$/.exec(opt("size") || "");
  if (size) (W = +size[1]), (H = +size[2]);
  const d = document;
  if (plan().length && opt("button") != "none") {
    const wrap = make("p", "pd-present");
    wrap.innerHTML = `<button type="button" aria-keyshortcuts="Shift+F" title="Present (Shift+F)">${svg(ICONS.play)}Present</button>`;
    btn = wrap.firstChild;
    btn.onclick = () => start(null, 1);
    const ph = d.querySelector("[data-postdeck-button]:not([data-postdeck])");
    const h1 = root.querySelector("h1");
    ph ? ph.append(wrap) : h1 ? h1.after(wrap) : root.prepend(wrap);
  }
  d.addEventListener("keydown", onKey);
  d.addEventListener("click", onClick);
  d.addEventListener("pointerdown", (e) => {
    pointerType = e.pointerType;
    down = e.isPrimary && !e.target.closest("[data-noadvance]") ? [e.clientX, e.clientY] : 0;
    swiped = 0;
    idle();
  });
  d.addEventListener("pointerup", (e) => {
    if (mode != "present" || !down || e.pointerType == "mouse") return;
    const dx = e.clientX - down[0], dy = e.clientY - down[1];
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) (swiped = 1), dx < 0 ? next() : prev();
  });
  d.addEventListener("mousemove", () => mode == "present" && idle(), { passive: true });
  d.addEventListener("fullscreenchange", onFs);
  d.addEventListener("webkitfullscreenchange", onFs);
  root.addEventListener("load", () => mode == "present" && fit(slides[idx]), true);
  addEventListener("resize", () => mode == "present" && scale());
  addEventListener("beforeprint", () => mode == "present" && preparePrint());
  addEventListener("afterprint", endPrint);
  addEventListener("hashchange", () => {
    const m = /^#slide-(\d+)$/.exec(location.hash);
    if (m) go(m[1] - 1);
  });
  if (debug || root.hasAttribute("data-postdeck-debug")) validate();
  else report(check());
  const m = /^#slide-(\d+)$/.exec(location.hash);
  if (m) start(m[1] - 1);
  if (/[?&]print\b/.test(q)) print();
  return api;
}

export const api = {
  version, init, start: (i) => start(i), stop, next, prev, go: (i, s) => go(i, s), print, validate,
  get index() { return idx; },
  get step() { return step; },
  get presenting() { return mode == "present"; },
  get slides() { return mode ? slides.slice() : []; },
};

export default api;
