/** Helpers of the score scene: print on paper, and a seeded random. */
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from "three";

/** A small deterministic random, so the slips hang in the same places on every visit. */
export function seeded(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Text printed on the sheet: a texture on a plane lying flat on the paper. */
export function label(text: string, color: string, size: number, weight = 500): Mesh {
  const scale = 4;
  const font = `${weight} ${32 * scale}px "JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace`;
  const measure = document.createElement("canvas").getContext("2d")!;
  measure.font = font;
  const w = Math.ceil(measure.measureText(text).width) + 8 * scale;
  const h = 44 * scale;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = "middle";
  ctx.fillText(text, 4 * scale, h / 2);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const plane = new Mesh(new PlaneGeometry((size * w) / h, size), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  plane.rotation.x = -Math.PI / 2;
  plane.geometry.translate((size * w) / h / 2, 0, 0); // anchored at its left edge
  return plane;
}

/** A flat strip of ink on the sheet (staff lines, barlines): it gets thinner with distance, like print. */
export function strip(width: number, depth: number, color: string, opacity = 1): Mesh {
  const m = new Mesh(new PlaneGeometry(width, depth), new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

