// Loads the book with pdf.js and draws pages into canvases, with a small
// cache and a queue so that pages near the reader are drawn first.
import { getDocument, GlobalWorkerOptions, TextLayer } from "pdfjs-dist";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

export type Book = {
  doc: PDFDocumentProxy;
  count: number;
  ratio: number; // width / height of page 1
};

export async function openBook(url: string): Promise<Book> {
  const doc = await getDocument({ url }).promise;
  const first = await doc.getPage(1);
  const vp = first.getViewport({ scale: 1 });
  return { doc, count: doc.numPages, ratio: vp.width / vp.height };
}

export const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 2.5);

const pages = new Map<number, Promise<PDFPageProxy>>();
export function page(book: Book, index: number): Promise<PDFPageProxy> {
  let p = pages.get(index);
  if (!p) {
    p = book.doc.getPage(index + 1);
    pages.set(index, p);
  }
  return p;
}

type Job = { key: string; priority: number; run: () => Promise<void>; resolve: () => void; reject: (e: unknown) => void };
const queue: Job[] = [];
const inFlight = new Map<string, Promise<void>>();
let running = 0;
const MAX_PARALLEL = 2;

function pump() {
  while (running < MAX_PARALLEL && queue.length) {
    queue.sort((a, b) => a.priority - b.priority);
    const job = queue.shift()!;
    running++;
    job
      .run()
      .then(job.resolve, job.reject)
      .finally(() => {
        running--;
        inFlight.delete(job.key);
        pump();
      });
  }
}

/** Queue a drawing job; the lower the priority number, the sooner it runs. */
export function schedule(key: string, priority: number, run: () => Promise<void>): Promise<void> {
  const existing = inFlight.get(key);
  if (existing) {
    const queued = queue.find((j) => j.key === key);
    if (queued) queued.priority = Math.min(queued.priority, priority);
    return existing;
  }
  const promise = new Promise<void>((resolve, reject) => {
    queue.push({ key, priority, run, resolve, reject });
  });
  inFlight.set(key, promise);
  pump();
  return promise;
}

/** Draw page `index` into `canvas` so that it is sharp at `cssWidth` CSS pixels. */
export async function draw(book: Book, index: number, canvas: HTMLCanvasElement, cssWidth: number): Promise<void> {
  const p = await page(book, index);
  const base = p.getViewport({ scale: 1 });
  const scale = (cssWidth * pixelRatio()) / base.width;
  const vp = p.getViewport({ scale });
  // Draw off screen first so a half-drawn page is never shown.
  const off = document.createElement("canvas");
  off.width = Math.round(vp.width);
  off.height = Math.round(vp.height);
  await p.render({ canvas: off, canvasContext: off.getContext("2d", { alpha: false })!, viewport: vp }).promise;
  canvas.width = off.width;
  canvas.height = off.height;
  canvas.getContext("2d", { alpha: false })!.drawImage(off, 0, 0);
  off.width = off.height = 0;
}

/** A selectable text layer over a page drawn at `cssWidth`. */
export async function textLayer(book: Book, index: number, container: HTMLElement, cssWidth: number): Promise<void> {
  const p = await page(book, index);
  const base = p.getViewport({ scale: 1 });
  const scale = cssWidth / base.width;
  const vp = p.getViewport({ scale });
  container.style.setProperty("--scale-factor", String(scale));
  container.style.setProperty("--total-scale-factor", String(scale));
  container.style.setProperty("--user-unit", "1");
  const layer = new TextLayer({ textContentSource: p.streamTextContent(), container, viewport: vp });
  await layer.render();
}

/** Plain text of every page, for search; read once and kept. */
let texts: Promise<string[]> | null = null;
export function allText(book: Book): Promise<string[]> {
  if (!texts) {
    texts = (async () => {
      const out: string[] = [];
      for (let i = 0; i < book.count; i++) {
        const p = await page(book, i);
        const tc = await p.getTextContent();
        let s = "";
        for (const item of tc.items) {
          if ("str" in item) s += item.str + (item.hasEOL ? " " : "");
        }
        out.push(s.replace(/\s+/g, " ").replace(/(\w)- (\w)/g, "$1$2").trim());
      }
      return out;
    })();
  }
  return texts;
}

export type TocItem = { title: string; index: number; level: number };

/** The PDF outline flattened to two levels, with page indexes resolved. */
export async function outline(book: Book): Promise<TocItem[]> {
  const items = (await book.doc.getOutline()) || [];
  const out: TocItem[] = [];
  const walk = async (list: typeof items, level: number) => {
    for (const it of list) {
      let index = -1;
      try {
        const dest = typeof it.dest === "string" ? await book.doc.getDestination(it.dest) : it.dest;
        if (Array.isArray(dest) && dest[0]) {
          index = typeof dest[0] === "number" ? dest[0] : await book.doc.getPageIndex(dest[0]);
        }
      } catch {
        index = -1;
      }
      if (index >= 0) out.push({ title: it.title, index, level });
      if (level < 2 && it.items?.length) await walk(it.items, level + 1);
    }
  };
  await walk(items, 1);
  return out;
}
