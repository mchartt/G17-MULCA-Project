// Contrast of the v4 "Score" tokens (WCAG 2.x). Run: node docs/redesign/contrast.mjs
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("../../src/styles/tokens.css", import.meta.url), "utf8");
const tok = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [
  ...["ink", "ink2", "ink3", "ag-fg", "ok", "wn", "er", "in", "m1", "m2", "m3", "m4", "m5"].map((f) => [f, "surface", 4.5]),
  ...["ink", "ink2", "ink3", "ag-fg"].map((f) => [f, "canvas", 4.5]),
  ["ink3", "subtle", 4.5], ["ag-fg", "ag-bg", 4.5], ["ok", "ok-bg", 4.5], ["wn", "wn-bg", 4.5], ["er", "er-bg", 4.5], ["in", "in-bg", 4.5],
  ["ink2", "act-s", 4.5], ["ink", "act-s", 4.5],
  ["line-x", "surface", 3], ["ag-solid", "surface", 3], ["ag-ln", "surface", 1.5],
  ["surface", "act", 4.5], ["surface", "ag-solid", 3],
];
let bad = 0;
for (const [f, b, min] of pairs) {
  const r = ratio(tok[f], tok[b]);
  if (r < min) bad++;
  console.log(`${r >= min ? "ok " : "LOW"} --${f} on --${b}: ${r.toFixed(2)}:1 (min ${min})`);
}
process.exit(bad ? 1 : 0);
