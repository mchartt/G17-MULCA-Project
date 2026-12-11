import "./styles.css";
import { PageFlip } from "page-flip/dist/js/page-flip.module.js";
import { allText, draw, openBook, outline, schedule, textLayer, type Book, type TocItem } from "./pdf";
import { playIntro } from "./intro";

type Config = { title: string; downloadName: string; pdf: string };
type Layout = { landscape: boolean; w: number; h: number; pad: number };
interface Viewer {
  go(index: number): void;
  next(): void;
  prev(): void;
  destroy(): void;
}

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const stage = $("#stage");
const desk = $("#desk");
const board = $("#board");
const flipHost = $("#flip-host");
const fadeHost = $("#fade-host");
const loading = $("#loading");
const jumpInput = $<HTMLInputElement>("#jump-input");
const pageOf = $("#page-of");
const prevBtn = $<HTMLButtonElement>("#prev");
const nextBtn = $<HTMLButtonElement>("#next");

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const STORE = "cadence-reader:page";

let book: Book;
let layout: Layout;
let viewer: Viewer | null = null;
let current = 0;
let toc: TocItem[] = [];

// ---------- pages and their canvases (kept across rebuilds) ----------
const canvases = new Map<number, HTMLCanvasElement>();
const drawnWidth = new Map<number, number>();
const pageEls = new Map<number, HTMLElement>();

function canvasFor(i: number) {
  let c = canvases.get(i);
  if (!c) {
    c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    canvases.set(i, c);
  }
  return c;
}

function sideOf(i: number): "left" | "right" | "single" {
  if (!layout.landscape) return "single";
  if (i === 0) return "right";
  return i % 2 === 1 ? "left" : "right";
}

function makePage(i: number): HTMLElement {
  const el = document.createElement("div");
  el.className = `page side-${sideOf(i)}`;
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", `Page ${i + 1} of ${book.count}`);
  if (i === 0 || i === book.count - 1) el.dataset.density = "hard";
  const num = document.createElement("span");
  num.className = "num";
  num.textContent = String(i + 1);
  const shade = document.createElement("span");
  shade.className = "shade";
  el.append(canvasFor(i), shade, num);
  if (drawnWidth.get(i)) el.classList.add("ready");
  pageEls.set(i, el);
  return el;
}

/** Draw the pages around `center`, nearest first; free the far ones. */
function prefetch(center: number) {
  const w = layout.w;
  const span = layout.landscape ? [-2, -1, 0, 1, 2, 3, 4, 5] : [-1, 0, 1, 2, 3];
  for (const d of span) {
    const i = center + d;
    if (i < 0 || i >= book.count) continue;
    if ((drawnWidth.get(i) || 0) >= w) continue;
    const pri = Math.abs(d) + (d < 0 ? 0.5 : 0);
    schedule(`page-${i}-${w}`, pri, async () => {
      if ((drawnWidth.get(i) || 0) >= w) return;
      await draw(book, i, canvasFor(i), w);
      drawnWidth.set(i, w);
      pageEls.get(i)?.classList.add("ready");
    }).catch(() => undefined);
  }
  for (const [i, c] of canvases) {
    if (Math.abs(i - center) > 10 && drawnWidth.has(i)) {
      c.width = c.height = 0;
      drawnWidth.delete(i);
      pageEls.get(i)?.classList.remove("ready");
    }
  }
}

function whenDrawn(i: number, timeout = 4000): Promise<void> {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const tick = () => {
      if (drawnWidth.get(i) || performance.now() - t0 > timeout) resolve();
      else setTimeout(tick, 40);
    };
    tick();
  });
}

// ---------- layout ----------
function computeLayout(r: number): Layout {
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  const narrow = window.innerWidth < 760;
  const padX = narrow ? 14 : 44;
  const padY = narrow ? 10 : 22;
  const pad = narrow ? 7 : Math.max(10, Math.min(16, Math.round(H * 0.018)));
  const aw = W - 2 * padX - 2 * pad - 20;
  const ah = H - 2 * padY - 2 * pad;
  const hl = Math.min(ah, aw / (2 * r));
  const wl = hl * r;
  const landscape = !narrow && wl >= 250 && W > H * 0.95;
  let w: number;
  let h: number;
  if (landscape) {
    w = Math.floor(wl);
    h = Math.floor(w / r);
  } else {
    h = Math.min(ah, aw / r);
    w = Math.floor(h * r);
    h = Math.floor(w / r);
  }
  return { landscape, w, h, pad };
}

function placeBoard() {
  const { w, h, pad, landscape } = layout;
  const bw = landscape ? 2 * w : w;
  desk.style.width = `${bw}px`;
  desk.style.height = `${h}px`;
  board.classList.toggle("portrait", !landscape);
  Object.assign(board.style, {
    left: `${-pad}px`,
    top: `${-pad}px`,
    width: `${bw + 2 * pad}px`,
    height: `${h + 2 * pad}px`,
  });
  board.style.setProperty("--pad", `${pad}px`);
  board.style.setProperty("--pw", `${w}px`);
}

function updateEdges() {
  const p = book.count > 1 ? current / (book.count - 1) : 0;
  const max = layout.landscape ? 8 : 5;
  board.style.setProperty("--el", layout.landscape ? `${Math.round(1 + max * p)}px` : "0px");
  board.style.setProperty("--er", `${Math.round(1 + max * (1 - p))}px`);
}

/** The pages on screen when `i` is the current page. */
function visible(i: number): number[] {
  if (!layout.landscape) return [i];
  if (i <= 0) return [0];
  const s = i % 2 === 1 ? i : i - 1;
  return [s, s + 1].filter((n) => n < book.count);
}

// ---------- the two viewers ----------
class FlipViewer implements Viewer {
  pf: PageFlip;
  constructor(start: number, onChange: (i: number) => void) {
    flipHost.hidden = false;
    fadeHost.hidden = true;
    flipHost.innerHTML = "";
    const { w, h, landscape } = layout;
    flipHost.style.width = `${landscape ? 2 * w : w}px`;
    flipHost.style.height = `${h}px`;
    const root = document.createElement("div");
    flipHost.append(root);
    const els = Array.from({ length: book.count }, (_, i) => makePage(i));
    this.pf = new PageFlip(root, {
      width: w,
      height: h,
      size: "fixed" as never,
      startPage: start,
      showCover: true,
      usePortrait: true,
      autoSize: true,
      drawShadow: true,
      maxShadowOpacity: 0.35,
      flippingTime: 650,
      // The corner preview follows every mouse move and made the pages twitch.
      showPageCorners: false,
      mobileScrollSupport: false,
      swipeDistance: 30,
      clickEventForward: true,
      useMouseEvents: true,
      startZIndex: 2,
    });
    this.pf.loadFromHTML(els);
    this.pf.on("flip", (e) => onChange(Number(e.data)));
    // Draw the pages behind the one being dragged before they show.
    this.pf.on("changeState", (e) => {
      this.state = String(e.data);
      if (e.data === "user_fold" || e.data === "fold_corner") prefetch(current);
      // A turn asked for during an animation runs as soon as the page lies flat.
      if (e.data === "read" && this.pending) {
        const d = Math.sign(this.pending);
        this.pending -= d;
        requestAnimationFrame(() => (d > 0 ? this.pf.flipNext() : this.pf.flipPrev()));
      }
    });
  }
  state = "read";
  pending = 0;
  /** Turn now, or right after the turn in progress (up to three wait; the opposite direction cancels). */
  turn(d: 1 | -1) {
    if (this.state === "read") {
      if (d > 0) this.pf.flipNext();
      else this.pf.flipPrev();
    } else this.pending = Math.sign(this.pending) === -d ? 0 : Math.max(-3, Math.min(3, this.pending + d));
  }
  go(i: number) {
    if (Math.abs(i - current) <= 2) {
      this.pf.flip(i);
      return;
    }
    // Far jumps turn straight to the page: twenty flips in a row help nobody.
    this.pf.turnToPage(i);
    onPage(i);
  }
  next() {
    this.turn(1);
  }
  prev() {
    this.turn(-1);
  }
  destroy() {
    try {
      this.pf.destroy();
    } catch {
      /* already gone */
    }
    flipHost.innerHTML = "";
  }
}

class FadeViewer implements Viewer {
  i = 0;
  constructor(start: number, private onChange: (i: number) => void) {
    flipHost.hidden = true;
    fadeHost.hidden = false;
    this.show(start, false);
  }
  show(i: number, fade = true) {
    const v = visible(Math.max(0, Math.min(book.count - 1, i)));
    this.i = v[0];
    const { w, h, landscape } = layout;
    const render = () => {
      fadeHost.innerHTML = "";
      fadeHost.style.width = `${landscape ? 2 * w : w}px`;
      fadeHost.style.height = `${h}px`;
      for (const n of v) {
        const el = makePage(n);
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
        fadeHost.append(el);
      }
      if (landscape && v.length === 1) {
        (fadeHost.firstElementChild as HTMLElement).style.marginLeft = v[0] === 0 ? `${w}px` : "0";
      }
      fadeHost.classList.remove("swap");
      this.onChange(this.i);
    };
    if (fade && !fadeHost.hidden && fadeHost.childElementCount) {
      fadeHost.classList.add("swap");
      setTimeout(render, 140);
    } else render();
  }
  go(i: number) {
    this.show(i);
  }
  next() {
    const v = visible(this.i);
    const n = v[v.length - 1] + 1;
    if (n < book.count) this.show(n);
  }
  prev() {
    const n = this.i - 1;
    if (n >= 0) this.show(n);
  }
  destroy() {
    fadeHost.innerHTML = "";
  }
}

function build(start: number) {
  viewer?.destroy();
  pageEls.clear();
  layout = computeLayout(book.ratio);
  placeBoard();
  viewer = reduceMotion.matches ? new FadeViewer(start, onPage) : new FlipViewer(start, onPage);
  onPage(start);
}

// ---------- what happens on every page change ----------
let hashTimer = 0;
function onPage(i: number) {
  current = Math.max(0, Math.min(book.count - 1, i));
  const v = visible(current);
  jumpInput.value = String(v[0] + 1);
  pageOf.textContent = v.length > 1 ? `–${v[1] + 1} of ${book.count}` : `of ${book.count}`;
  pageOf.classList.toggle("spread", v.length > 1);
  jumpInput.setAttribute("aria-label", `Page ${v[0] + 1} of ${book.count}. Type a page number to go there`);
  prevBtn.disabled = current <= 0;
  nextBtn.disabled = v[v.length - 1] >= book.count - 1;
  prefetch(current);
  updateEdges();
  markCurrent();
  if (!zoomView.hidden && !zoomPages.includes(current)) renderZoom();
  clearTimeout(hashTimer);
  hashTimer = window.setTimeout(() => {
    history.replaceState(null, "", `#p=${v[0] + 1}`);
    try {
      localStorage.setItem(STORE, String(v[0]));
    } catch {
      /* private mode */
    }
  }, 120);
}

function pageFromHash(): number | null {
  const m = /p=(\d+)/.exec(location.hash);
  if (!m) return null;
  const n = parseInt(m[1], 10) - 1;
  return Number.isFinite(n) ? Math.max(0, Math.min(book.count - 1, n)) : null;
}

function go(i: number) {
  if (document.body.classList.contains("reading-mode")) {
    document.getElementById(`rp-${i}`)?.scrollIntoView({ block: "start" });
    return;
  }
  viewer?.go(i);
}

// ---------- side panel: contents, pages, search ----------
const panel = $("#panel");
const panelTitle = $("#panel-title");
const panelButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-panel]"));
let openView: string | null = null;

function openPanel(view: string | null) {
  openView = view;
  panel.hidden = !view;
  for (const b of panelButtons) b.setAttribute("aria-expanded", String(b.dataset.panel === view));
  if (!view) return;
  panelTitle.textContent = { contents: "Contents", pages: "Pages", search: "Search" }[view] || "";
  for (const body of panel.querySelectorAll<HTMLElement>(".panel-body")) body.hidden = body.dataset.view !== view;
  if (view === "pages") buildThumbs();
  if (view === "search") $<HTMLInputElement>("#search-input").focus();
  markCurrent();
}
const closeOnSmall = () => {
  if (window.innerWidth < 760) openPanel(null);
};

function renderToc() {
  const ol = $("#toc");
  ol.innerHTML = "";
  if (!toc.length) {
    ol.innerHTML = `<li class="lvl-1"><a href="#p=1">Cover<span class="pg">1</span></a></li>`;
    return;
  }
  for (const t of toc) {
    const li = document.createElement("li");
    li.className = `lvl-${t.level}`;
    const a = document.createElement("a");
    a.href = `#p=${t.index + 1}`;
    a.dataset.i = String(t.index);
    a.innerHTML = `<span></span><span class="pg">${t.index + 1}</span>`;
    (a.firstElementChild as HTMLElement).textContent = t.title;
    a.addEventListener("click", closeOnSmall);
    li.append(a);
    ol.append(li);
  }
}

let thumbsBuilt = false;
function buildThumbs() {
  if (thumbsBuilt) return;
  thumbsBuilt = true;
  const ol = $("#thumbs");
  ol.style.setProperty("--ratio", String(book.ratio));
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const btn = e.target as HTMLElement;
        io.unobserve(btn);
        const i = Number(btn.dataset.i);
        const c = btn.querySelector("canvas")!;
        schedule(`thumb-${i}`, 20 + i / 100, () => draw(book, i, c, 108)).catch(() => undefined);
      }
    },
    { root: panel.querySelector('[data-view="pages"]'), rootMargin: "300px" },
  );
  for (let i = 0; i < book.count; i++) {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.i = String(i);
    b.setAttribute("aria-label", `Go to page ${i + 1}`);
    b.innerHTML = `<span class="tcanvas"><canvas aria-hidden="true"></canvas></span><span>${i + 1}</span>`;
    b.addEventListener("click", () => {
      go(i);
      closeOnSmall();
    });
    li.append(b);
    ol.append(li);
    io.observe(b);
  }
  markCurrent();
}

function markCurrent() {
  if (!book) return;
  const v = visible(current);
  for (const b of document.querySelectorAll<HTMLElement>("#thumbs button")) {
    const on = v.includes(Number(b.dataset.i));
    if (on) b.setAttribute("aria-current", "true");
    else b.removeAttribute("aria-current");
  }
  let best: HTMLElement | null = null;
  for (const a of document.querySelectorAll<HTMLElement>("#toc a[data-i]")) {
    a.removeAttribute("aria-current");
    if (Number(a.dataset.i) <= v[v.length - 1]) best = a;
  }
  best?.setAttribute("aria-current", "true");
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
let searchTimer = 0;
async function runSearch(q: string) {
  const status = $("#search-status");
  const list = $("#results");
  list.innerHTML = "";
  q = q.trim();
  if (q.length < 2) {
    status.textContent = "";
    return;
  }
  status.textContent = "Reading the book…";
  const texts = await allText(book);
  const needle = q.toLocaleLowerCase();
  let total = 0;
  let pagesHit = 0;
  for (let i = 0; i < texts.length && total < 80; i++) {
    const hay = texts[i].toLocaleLowerCase();
    let from = 0;
    let onPage = 0;
    while (onPage < 3) {
      const at = hay.indexOf(needle, from);
      if (at < 0) break;
      if (!onPage) pagesHit++;
      onPage++;
      total++;
      from = at + needle.length;
      const a = Math.max(0, at - 50);
      const b = Math.min(texts[i].length, at + needle.length + 60);
      const snippet =
        (a > 0 ? "…" : "") +
        esc(texts[i].slice(a, at)) +
        `<mark>${esc(texts[i].slice(at, at + needle.length))}</mark>` +
        esc(texts[i].slice(at + needle.length, b)) +
        (b < texts[i].length ? "…" : "");
      const li = document.createElement("li");
      li.innerHTML = `<button type="button"><span class="rp">Page ${i + 1}</span>${snippet}</button>`;
      li.firstElementChild!.addEventListener("click", () => {
        go(i);
        closeOnSmall();
      });
      list.append(li);
    }
  }
  status.textContent = total
    ? `${total}${total >= 80 ? "+" : ""} result${total === 1 ? "" : "s"} on ${pagesHit} page${pagesHit === 1 ? "" : "s"}`
    : `Nothing found for “${q}”`;
}

// ---------- zoom ----------
const zoomView = $("#zoom-view");
const zoomScroll = $("#zoom-scroll");
const zoomLevels = [1, 1.25, 1.5, 2, 2.5, 3, 4];
let zoomAt = 0;
let zoomBase = 0;
let zoomPages: number[] = [];
let zoomRedraw = 0;
function zoomCss() {
  return Math.min(zoomBase * zoomLevels[zoomAt], 4096 / (window.devicePixelRatio || 1));
}
/** Build the canvases once per opening; later zoom steps only resize them, then redraw sharp. */
function renderZoom() {
  zoomPages = document.body.classList.contains("reading-mode") ? [current] : visible(current);
  const v = zoomPages;
  $("#zoom-label").textContent = v.length > 1 ? `Pages ${v[0] + 1}–${v[1] + 1}` : `Page ${v[0] + 1}`;
  // 100% fits the pages on screen; the other levels enlarge from there.
  zoomBase = Math.min((window.innerWidth - 64) / v.length - 6, (window.innerHeight - 80) * book.ratio);
  const wrap = document.createElement("div");
  wrap.className = "zwrap";
  for (let k = 0; k < v.length; k++) wrap.append(document.createElement("canvas"));
  zoomScroll.replaceChildren(wrap);
  applyZoom(null);
}
/** Change the size keeping the point under the cursor (or the centre) where it is. */
function applyZoom(anchor: { x: number; y: number } | null) {
  const r = zoomScroll.getBoundingClientRect();
  const ax = anchor ? anchor.x - r.left : r.width / 2;
  const ay = anchor ? anchor.y - r.top : r.height / 2;
  const oldW = zoomScroll.scrollWidth || 1;
  const oldH = zoomScroll.scrollHeight || 1;
  const fx = (zoomScroll.scrollLeft + ax) / oldW;
  const fy = (zoomScroll.scrollTop + ay) / oldH;
  const css = zoomCss();
  $("#zoom-level").textContent = `${Math.round(zoomLevels[zoomAt] * 100)}%`;
  const canvases = Array.from(zoomScroll.querySelectorAll("canvas"));
  for (const c of canvases) {
    c.style.width = `${css}px`;
    c.style.height = `${css / book.ratio}px`;
  }
  zoomScroll.scrollLeft = fx * zoomScroll.scrollWidth - ax;
  zoomScroll.scrollTop = fy * zoomScroll.scrollHeight - ay;
  zoomScroll.classList.toggle("pannable", zoomAt > 0);
  clearTimeout(zoomRedraw);
  zoomRedraw = window.setTimeout(() => {
    canvases.forEach((c, k) => draw(book, zoomPages[k], c, css).catch(() => undefined));
  }, 160);
}
function stepZoom(d: number, anchor: { x: number; y: number } | null = null) {
  const next = Math.max(0, Math.min(zoomLevels.length - 1, zoomAt + d));
  if (next === zoomAt) return;
  zoomAt = next;
  applyZoom(anchor);
}
function openZoom() {
  zoomAt = 2;
  zoomView.hidden = false;
  renderZoom();
  $("#zoom-close").focus();
}
function closeZoom() {
  zoomView.hidden = true;
  zoomScroll.replaceChildren();
  $("#zoom").focus();
}
function wireZoomGestures() {
  // Ctrl/⌘ + wheel and trackpad pinch zoom around the cursor; a plain wheel scrolls.
  let wheelAcc = 0;
  zoomScroll.addEventListener(
    "wheel",
    (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      wheelAcc += e.deltaY;
      if (Math.abs(wheelAcc) < 40) return;
      stepZoom(wheelAcc < 0 ? 1 : -1, { x: e.clientX, y: e.clientY });
      wheelAcc = 0;
    },
    { passive: false },
  );
  // Drag to move around an enlarged page.
  let drag: { x: number; y: number; l: number; t: number } | null = null;
  zoomScroll.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.pointerType === "touch") return;
    drag = { x: e.clientX, y: e.clientY, l: zoomScroll.scrollLeft, t: zoomScroll.scrollTop };
    zoomScroll.setPointerCapture(e.pointerId);
    zoomScroll.classList.add("dragging");
  });
  zoomScroll.addEventListener("pointermove", (e) => {
    if (!drag) return;
    zoomScroll.scrollLeft = drag.l - (e.clientX - drag.x);
    zoomScroll.scrollTop = drag.t - (e.clientY - drag.y);
  });
  const end = () => {
    drag = null;
    zoomScroll.classList.remove("dragging");
  };
  zoomScroll.addEventListener("pointerup", end);
  zoomScroll.addEventListener("pointercancel", end);
  zoomScroll.addEventListener("dblclick", (e) => stepZoom(zoomAt >= zoomLevels.length - 1 ? -zoomAt : 1, { x: e.clientX, y: e.clientY }));
}

// ---------- the mouse wheel and the trackpad turn pages, one per gesture ----------
// A trackpad swipe sends a long train of wheel events that fade out (inertia).
// One train = one turn. A new swipe is recognised either after a short pause or
// when the events grow again while the old train was fading.
function wireBookWheel() {
  let acc = 0;
  let fired = false;
  let last = 0;
  let lastAbs = 0;
  let quiet = 0;
  stage.addEventListener(
    "wheel",
    (e) => {
      if (!zoomView.hidden || document.body.classList.contains("reading-mode")) return;
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        if (e.deltaY < 0) openZoom();
        return;
      }
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1;
      const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * unit;
      const abs = Math.abs(d);
      const now = performance.now();
      const newGesture = now - last > 160 || (fired && abs > 12 && abs > lastAbs * 1.8) || Math.sign(d) !== Math.sign(acc);
      if (newGesture) {
        acc = 0;
        fired = false;
      }
      last = now;
      lastAbs = abs;
      acc += d;
      clearTimeout(quiet);
      quiet = window.setTimeout(() => {
        acc = 0;
        fired = false;
      }, 180);
      if (fired || Math.abs(acc) < 36) return;
      fired = true;
      if (acc > 0) viewer?.next();
      else viewer?.prev();
    },
    { passive: false },
  );
  stage.addEventListener("dblclick", (e) => {
    if ((e.target as HTMLElement).closest("button, a, input")) return;
    openZoom();
  });
}

// ---------- reading mode: every page, scrolling, selectable text ----------
const reading = $("#reading");
let readingBuilt = false;
function readingWidth() {
  return Math.min(920, window.innerWidth - 32);
}
function buildReading() {
  if (readingBuilt) return;
  readingBuilt = true;
  const w = readingWidth();
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const sec = e.target as HTMLElement;
        io.unobserve(sec);
        const i = Number(sec.dataset.i);
        const c = sec.querySelector("canvas")!;
        const tl = sec.querySelector<HTMLElement>(".textLayer")!;
        schedule(`read-${i}`, 10 + i / 100, async () => {
          await draw(book, i, c, w);
          await textLayer(book, i, tl, w);
        }).catch(() => undefined);
      }
    },
    { rootMargin: "1200px 0px" },
  );
  for (let i = 0; i < book.count; i++) {
    const sec = document.createElement("section");
    sec.className = "rpage";
    sec.id = `rp-${i}`;
    sec.dataset.i = String(i);
    sec.setAttribute("aria-label", `Page ${i + 1}`);
    sec.style.width = `${w}px`;
    sec.style.height = `${w / book.ratio}px`;
    sec.innerHTML = `<span class="plabel" aria-hidden="true">${i + 1}</span><canvas aria-hidden="true"></canvas><div class="textLayer"></div>`;
    reading.append(sec);
    io.observe(sec);
  }
}
function pageInReading(): number {
  let best = current;
  for (const sec of reading.querySelectorAll<HTMLElement>(".rpage")) {
    const r = sec.getBoundingClientRect();
    if (r.bottom > 90) {
      best = Number(sec.dataset.i);
      break;
    }
  }
  return best;
}
function setReading(on: boolean) {
  const btn = $("#mode-btn");
  btn.setAttribute("aria-pressed", String(on));
  if (on) {
    buildReading();
    reading.hidden = false;
    document.body.classList.add("reading-mode");
    document.getElementById(`rp-${current}`)?.scrollIntoView({ block: "start" });
    reading.focus?.();
  } else {
    const i = pageInReading();
    reading.hidden = true;
    document.body.classList.remove("reading-mode");
    build(i);
  }
}
let readTick = 0;
window.addEventListener(
  "scroll",
  () => {
    if (!document.body.classList.contains("reading-mode")) return;
    cancelAnimationFrame(readTick);
    readTick = requestAnimationFrame(() => {
      const i = pageInReading();
      if (i !== current) {
        current = i;
        if (!zoomView.hidden) closeZoom();
        jumpInput.value = String(i + 1);
        pageOf.textContent = `of ${book.count}`;
        history.replaceState(null, "", `#p=${i + 1}`);
      }
    });
  },
  { passive: true },
);

// ---------- wiring ----------
function wire(cfg: Config) {
  const dl = $<HTMLAnchorElement>("#download");
  dl.href = `./${cfg.pdf}`;
  dl.download = cfg.downloadName;
  prevBtn.addEventListener("click", () => (document.body.classList.contains("reading-mode") ? go(current - 1) : viewer?.prev()));
  nextBtn.addEventListener("click", () => (document.body.classList.contains("reading-mode") ? go(current + 1) : viewer?.next()));
  $("#jump-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const n = parseInt(jumpInput.value, 10);
    if (Number.isFinite(n)) go(Math.max(0, Math.min(book.count - 1, n - 1)));
    jumpInput.blur();
  });
  jumpInput.addEventListener("focus", () => jumpInput.select());
  for (const b of panelButtons) b.addEventListener("click", () => openPanel(openView === b.dataset.panel ? null : b.dataset.panel!));
  $("#panel-close").addEventListener("click", () => openPanel(null));
  $("#search-form").addEventListener("submit", (e) => e.preventDefault());
  $<HTMLInputElement>("#search-input").addEventListener("input", (e) => {
    clearTimeout(searchTimer);
    const q = (e.target as HTMLInputElement).value;
    searchTimer = window.setTimeout(() => runSearch(q), 220);
  });
  $("#mode-btn").addEventListener("click", () => setReading(!document.body.classList.contains("reading-mode")));
  $("#skip-link").addEventListener("click", (e) => {
    e.preventDefault();
    setReading(true);
  });
  $("#zoom").addEventListener("click", openZoom);
  $("#zoom-close").addEventListener("click", closeZoom);
  $("#zoom-in").addEventListener("click", () => stepZoom(1));
  $("#zoom-out").addEventListener("click", () => stepZoom(-1));
  wireZoomGestures();
  wireBookWheel();
  // A link or the back button changes #p=N: go there, and let an open zoom follow.
  window.addEventListener("hashchange", () => {
    const n = pageFromHash();
    if (n === null || n === current) return;
    go(n);
    if (!zoomView.hidden) {
      current = n;
      renderZoom();
    }
  });
  const fsBtn = $<HTMLButtonElement>("#fullscreen");
  if (!document.fullscreenEnabled) fsBtn.hidden = true;
  fsBtn.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => undefined);
  });
  document.addEventListener("fullscreenchange", () => {
    fsBtn.setAttribute("aria-label", document.fullscreenElement ? "Leave full screen" : "Full screen");
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!zoomView.hidden) closeZoom();
      else if (openView) openPanel(null);
      return;
    }
    if (!zoomView.hidden && !e.metaKey && !e.ctrlKey && (e.key === "+" || e.key === "=" || e.key === "-" || e.key === "0")) {
      if (e.key === "0") {
        zoomAt = 0;
        applyZoom(null);
      } else stepZoom(e.key === "-" ? -1 : 1);
      e.preventDefault();
      return;
    }
    const t = e.target as HTMLElement;
    if (t.closest("input, textarea, [contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!zoomView.hidden || document.body.classList.contains("reading-mode")) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") viewer?.next();
    else if (e.key === "ArrowLeft" || e.key === "PageUp") viewer?.prev();
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(book.count - 1);
    else return;
    e.preventDefault();
  });

  window.addEventListener("hashchange", () => {
    const i = pageFromHash();
    if (i !== null && !visible(current).includes(i)) go(i);
  });

  let resizeTimer = 0;
  let lastW = window.innerWidth;
  let lastH = window.innerHeight;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (Math.abs(window.innerWidth - lastW) < 8 && Math.abs(window.innerHeight - lastH) < 40) return;
      lastW = window.innerWidth;
      lastH = window.innerHeight;
      if (!document.body.classList.contains("reading-mode")) build(current);
    }, 180);
  });
  reduceMotion.addEventListener("change", () => build(current));
}

async function start() {
  let cfg: Config = { title: document.title, downloadName: "cadence-documentation.pdf", pdf: "book.pdf" };
  try {
    cfg = { ...cfg, ...(await (await fetch("./reader.json")).json()) };
  } catch {
    /* defaults */
  }
  try {
    book = await openBook(`./${cfg.pdf}`);
  } catch {
    loading.innerHTML = `The book could not be opened here. <a href="./${cfg.pdf}" style="color:#e9d28f">Download the PDF</a> instead.`;
    $("#intro")?.remove();
    return;
  }
  wire(cfg);
  let startAt = pageFromHash();
  if (startAt === null) {
    const saved = Number(localStorage.getItem(STORE));
    startAt = Number.isFinite(saved) && saved > 0 && saved < book.count ? saved : 0;
  }
  build(startAt);
  outline(book).then((t) => {
    toc = t;
    renderToc();
    markCurrent();
  });
  const intro = $("#intro");
  const wantIntro = startAt === 0 && !reduceMotion.matches && !new URLSearchParams(location.search).has("nointro");
  whenDrawn(visible(startAt)[0]).then(() => (loading.hidden = true));
  if (wantIntro) {
    await playIntro(intro, flipHost, layout, () => whenDrawn(0));
  } else {
    intro.remove();
  }
}

start();
