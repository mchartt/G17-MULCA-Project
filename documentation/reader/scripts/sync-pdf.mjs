// Copies the book PDF and the brand assets the reader needs into public/.
// The PDF to publish is set once, in reader.config.json ("source").
import { copyFileSync, mkdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(join(root, "reader.config.json"), "utf8"));
const pub = join(root, "public");
const workspace = resolve(root, "..");

const source = resolve(root, config.source);
if (!existsSync(source)) {
  console.error(`sync-pdf: ${source} does not exist. Build the PDF first or fix reader.config.json.`);
  process.exit(1);
}
mkdirSync(join(pub, "fonts"), { recursive: true });
mkdirSync(join(pub, "brand"), { recursive: true });
copyFileSync(source, join(pub, "book.pdf"));

// Fonts are kept in public/fonts as WOFF2 (converted once from assets/fonts/book).
for (const f of ["cadence-mark.svg", "cadence-icon-512.png", "topo-gold.svg", "topo-night.svg", "topo-violet.svg"]) {
  copyFileSync(join(workspace, "assets/brand", f), join(pub, "brand", f));
}
// The closed book of the opening animation wears the first page of the PDF (200 dpi).
const pdf = getDocument({ data: new Uint8Array(readFileSync(source)), verbosity: 0 });
const page = await (await pdf.promise).getPage(1);
const viewport = page.getViewport({ scale: 200 / 72 });
const canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height));
await page.render({ canvas, viewport }).promise;
writeFileSync(join(pub, "brand/cover.png"), canvas.toBuffer("image/png"));
await pdf.destroy();

// The app reads the title and download name at runtime.
writeFileSync(
  join(pub, "reader.json"),
  JSON.stringify({ title: config.title, downloadName: config.downloadName, pdf: "book.pdf" }, null, 2),
);
console.log(`sync-pdf: ${config.source} -> public/book.pdf`);
