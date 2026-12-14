// Copies the book PDF and the brand assets the reader needs into public/.
// The PDF to publish is set once, in reader.config.json ("source").
import { copyFileSync, mkdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
// The app reads the title and download name at runtime.
writeFileSync(
  join(pub, "reader.json"),
  JSON.stringify({ title: config.title, downloadName: config.downloadName, pdf: "book.pdf" }, null, 2),
);
console.log(`sync-pdf: ${config.source} -> public/book.pdf`);
