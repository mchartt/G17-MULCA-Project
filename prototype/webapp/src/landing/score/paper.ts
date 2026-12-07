/** Helpers of the score scene: print on paper, and a seeded random. */
import { BufferAttribute, BufferGeometry, CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from "three";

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


/**
 * What is written on a sticky: a title and a small line under it, on a plane
 * the size of the sticky's top face (len × depth). The text is fitted to the
 * width, never cut. Interface type (Schibsted Grotesk), deep violet.
 */
export function stickyText(title: string, sub: string, len: number, depth: number, color: string, subColor: string, italic = false): Mesh {
  const px = 220; // texture pixels per world unit
  const w = Math.round(len * px), h = Math.round(depth * px);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const pad = 0.16 * px;
  const fit = (text: string, weight: number, size: number, style = "") => {
    let s = size;
    do { ctx.font = `${style} ${weight} ${s}px "Schibsted Grotesk Variable", "Schibsted Grotesk", system-ui, sans-serif`; s -= 2; }
    while (ctx.measureText(text).width > w - pad * 2 && s > 12);
  };
  ctx.textBaseline = "alphabetic";
  if (sub) {
    fit(title, 650, Math.round(h * 0.3), italic ? "italic" : "");
    ctx.fillStyle = color; ctx.fillText(title, pad, h * 0.47);
    fit(sub, 500, Math.round(h * 0.22));
    ctx.fillStyle = subColor; ctx.fillText(sub, pad, h * 0.8);
  } else {
    fit(title, 600, Math.round(h * 0.3), italic ? "italic" : "");
    ctx.fillStyle = color; ctx.fillText(title, pad, h * 0.6);
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  const plane = new Mesh(new PlaneGeometry(len, depth), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  plane.rotation.x = -Math.PI / 2;
  return plane;
}

/** The board's dot grid, as a repeating texture (FigJam-like canvas). */
export function dotGrid(color: string, cells: number): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(32, 32, 3.2, 0, Math.PI * 2); ctx.fill();
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(cells, cells);
  tex.anisotropy = 8;
  return tex;
}

/**
 * A connector's path on the board, as [x, z] points: out of a sticky's end,
 * a soft S through the gap at the middle, into the other sticky's start.
 * The same row gives a straight line.
 */
export function ribbonPath(ax: number, az: number, bx: number, bz: number): [number, number][] {
  if (Math.abs(az - bz) < 1e-6) return [[ax, az], [bx, bz]];
  const pts: [number, number][] = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    // Smoothstep across: flat at both ends, so it leaves and enters the stickies straight.
    const s = t * t * (3 - 2 * t);
    pts.push([ax + (bx - ax) * t, az + (bz - az) * s]);
  }
  return pts;
}

/** A flat ribbon of the given width along [x, z] points, at height y: crisp at any size, unlike GL lines. */
export function ribbon(pts: [number, number][], width: number, y: number): BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[Math.max(0, i - 1)], [x1, z1] = pts[Math.min(pts.length - 1, i + 1)];
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * width / 2, nz = (dx / l) * width / 2;
    const [x, z] = pts[i];
    pos.push(x + nx, y, z + nz, x - nx, y, z - nz);
    if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  return g;
}
