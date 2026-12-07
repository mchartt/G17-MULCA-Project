/**
 * The landing's signature scene: the group's board, in 3D.
 *
 * A white board with a lavender dot grid (the FigJam look of the site), one
 * row per member and weeks as columns. At the start the group's messages
 * float over it as white slips, each with its chat line written on it. As
 * the visitor scrolls, they fall onto their owner's row one after the other
 * and become stickies with the task written on them: Cadence's suggestions,
 * dashed violet. Connectors are drawn (what waits on what), the camera turns
 * from a desk view to the board seen from above, and members confirm the
 * suggestions one by one: the sticky turns lavender and solid. Two stay
 * dashed: nobody confirmed them yet.
 *
 * Plain three.js, loaded only on the landing (dynamic import in ScoreHero).
 * One rAF loop that runs only while the section is on screen and the tab is
 * visible; everything is created once and disposed on unmount.
 */
import {
  AmbientLight, BoxGeometry, CircleGeometry, DoubleSide, Color, DirectionalLight, EdgesGeometry,
  Fog, Group, LineDashedMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, SRGBColorSpace,
  Vector3, WebGLRenderer, type Material, type Texture,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { dotGrid, label, ribbon, ribbonPath, seeded, stickyText, strip } from "./paper";
import {
  CONFIRMED, DOT, INK, LANES, MEMBER_COLORS, MEMBERS, MILESTONE_LABEL, MILESTONE_WEEK, MUTED, PAPER, PENCIL, RULE, SHEET,
  TASKS, TIES, TODAY_WEEK, WEEKS,
} from "./plan";

export type ScoreHandle = {
  /** 0..1: how far the story has gone (scroll, or time on small screens). */
  setProgress(p: number): void;
  /** -1..1 on both axes: a slight parallax with the pointer. */
  setPointer(x: number, y: number): void;
  start(): void;
  stop(): void;
  resize(): void;
  dispose(): void;
};

const W = 2.3;                  // one week, in world units
const LANE = 1.25;              // distance between two rows
const DEPTH = 0.86;             // a sticky's depth (row height)
const HALF = (WEEKS * W) / 2;
const xOf = (week: number) => week * W - HALF;
const zOf = (lane: number) => (lane - (LANES - 1) / 2) * LANE;

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const span = (p: number, from: number, to: number) => clamp01((p - from) / (to - from));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

type Block = {
  group: Group;
  body: Mesh<RoundedBoxGeometry, MeshStandardMaterial>;
  outline: LineSegments<EdgesGeometry, LineDashedMaterial>;
  said: Mesh<PlaneGeometry, MeshBasicMaterial>;   // the chat line, while it floats
  task: Mesh<PlaneGeometry, MeshBasicMaterial>;   // the task, once it lands
  dot: Mesh<CircleGeometry, MeshBasicMaterial>;   // the owner's colour, once confirmed
  from: { pos: Vector3; rot: Vector3; sx: number };
  to: Vector3;
  land: number;       // when it starts to fall (0..1)
  ink: number | null; // when a member confirms it, or null: it stays a suggestion
  bob: number;
};

export function createScore(canvas: HTMLCanvasElement, opts: { compact: boolean; onReady?: () => void }): ScoreHandle {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, opts.compact ? 1.75 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  scene.fog = new Fog(new Color(PAPER), 22, 44);
  const camera = new PerspectiveCamera(30, 1, 0.1, 90);

  // Light: soft, neutral daylight from the upper left.
  scene.add(new AmbientLight(0xffffff, 1.9));
  const sun = new DirectionalLight(0xffffff, 1.6);
  sun.position.set(-7, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(opts.compact ? 1024 : 2048, opts.compact ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 10, bottom: -10, near: 1, far: 44 });
  sun.shadow.radius = 8;
  sun.shadow.bias = -0.0004;
  scene.add(sun);

  // The board: white with a lavender dot grid (unlit, so it matches the page), and a shadow catcher above it.
  const bw = HALF * 2 + 6, bd = LANES * LANE + 5;
  const grid = dotGrid(DOT, 1);
  grid.repeat.set(bw / 0.42, bd / 0.42);
  const sheet = new Mesh(new PlaneGeometry(bw, bd), new MeshBasicMaterial({ color: SHEET, map: grid }));
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(-0.6, -0.002, 0.3);
  scene.add(sheet);
  const shade = new Mesh(new PlaneGeometry(70, 50), new ShadowMaterial({ color: 0x2a2066, opacity: 0.14 }));
  shade.rotation.x = -Math.PI / 2;
  shade.receiveShadow = true;
  scene.add(shade);

  // Rows: one per member, with the member's colour and name at the start.
  const staff = new Group();
  const top = zOf(0) - 0.85;
  const bottom = zOf(LANES - 1) + 0.75;
  for (let l = 0; l < LANES; l++) {
    if (l < LANES - 1) {
      const line = strip(HALF * 2, 0.02, RULE);
      line.position.set(0, 0.001, zOf(l) + LANE / 2);
      staff.add(line);
    }
    const dot = new Mesh(new CircleGeometry(0.15, 32), new MeshBasicMaterial({ color: MEMBER_COLORS[l] }));
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(-HALF - 1.85, 0.002, zOf(l));
    const name = label(MEMBERS[l], INK, 0.34, 600);
    name.position.set(-HALF - 1.6, 0.002, zOf(l));
    staff.add(dot, name);
  }
  // Weeks: a light column line and its name above the board.
  for (let w = 0; w <= WEEKS; w++) {
    if (w === MILESTONE_WEEK) continue;
    const bar = strip(0.02, bottom - top, RULE);
    bar.position.set(xOf(w), 0.001, (top + bottom) / 2);
    staff.add(bar);
    if (w < WEEKS) {
      const n = label(`Week ${w + 1}`, MUTED, 0.3, 500);
      n.position.set(xOf(w) + 0.12, 0.002, top - 0.32);
      staff.add(n);
    }
  }
  // The presentation: a violet line across the board, with its date.
  const mx = xOf(MILESTONE_WEEK);
  const bar = strip(0.07, bottom - top + 0.3, PENCIL);
  bar.position.set(mx, 0.002, (top + bottom) / 2 + 0.15);
  const flag = label(MILESTONE_LABEL, PENCIL, 0.34, 650);
  flag.position.set(mx + 0.14, 0.003, top - 0.32);
  staff.add(bar, flag);
  scene.add(staff);

  // Today: a small marker in the week header, not a line across the stickies.
  const today = new Mesh(new CircleGeometry(0.1, 24), new MeshBasicMaterial({ color: "#7A68E8", transparent: true, opacity: 0 }));
  today.rotation.x = -Math.PI / 2;
  today.position.set(xOf(TODAY_WEEK), 0.004, top - 0.75);
  const todayLabel = label("Today", "#7A68E8", 0.28, 650);
  todayLabel.position.set(xOf(TODAY_WEEK) + 0.18, 0.004, top - 0.75);
  (todayLabel.material as MeshBasicMaterial).opacity = 0;
  scene.add(today, todayLabel);

  // The stickies: one per task. They start as message slips hanging over the board.
  const rand = seeded(17);
  const byStart = [...TASKS].sort((a, b) => a.start - b.start);
  const inkOrder = byStart.filter((t) => !t.pencil);
  const blocks: Block[] = byStart.map((t, i) => {
    const len = t.len * W - 0.16;
    const group = new Group();
    const body = new Mesh(new RoundedBoxGeometry(len, 0.12, DEPTH, 4, 0.08), new MeshStandardMaterial({ color: SHEET, roughness: 0.95, metalness: 0 }));
    body.castShadow = true;
    const outline = new LineSegments(new EdgesGeometry(new BoxGeometry(len + 0.03, 0.13, DEPTH + 0.03)), new LineDashedMaterial({ color: PENCIL, dashSize: 0.12, gapSize: 0.08, transparent: true }));
    outline.computeLineDistances();
    const said = stickyText(t.message, "", len, DEPTH, MUTED, MUTED, true) as Block["said"];
    const task = stickyText(t.title, `${MEMBERS[t.lane]}${t.pencil ? " · not confirmed" : ""}`, len, DEPTH, INK, MUTED) as Block["task"];
    said.position.y = task.position.y = 0.064;
    task.material.opacity = 0;
    const dot = new Mesh(new CircleGeometry(0.09, 24), new MeshBasicMaterial({ color: MEMBER_COLORS[t.lane], transparent: true, opacity: 0 }));
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(len / 2 - 0.22, 0.065, -DEPTH / 2 + 0.2);
    group.add(body, outline, said, task, dot);
    scene.add(group);
    const k = inkOrder.indexOf(t);
    return {
      group, body, outline, said, task, dot,
      from: {
        pos: new Vector3(mix(-7.5, 7.5, rand()), mix(2.2, 5, rand()), mix(-4.2, 3.2, rand())),
        rot: new Vector3((rand() - 0.5) * 0.5, (rand() - 0.5) * 0.9, (rand() - 0.5) * 0.5),
        sx: Math.min(1, 2.4 / len),
      },
      to: new Vector3(xOf(t.start) + len / 2 + 0.08, 0.06, zOf(t.lane)),
      land: 0.06 + i * 0.032,
      ink: k < 0 ? null : 0.7 + k * 0.03,
      bob: rand() * Math.PI * 2,
    };
  });

  // The connectors: what waits on what. Soft curves lying flat on the board
  // (FigJam style): out of the end of one sticky, through the gap between two
  // weeks, into the start of the other. Each is a flat ribbon, drawn on scroll.
  const ties = TIES.map(([a, b]) => {
    const ta = TASKS.find((t) => t.id === a)!;
    const tb = TASKS.find((t) => t.id === b)!;
    const ax = xOf(ta.start + ta.len) + 0.02, bx = xOf(tb.start) + 0.06, az = zOf(ta.lane), bz = zOf(tb.lane);
    const pts = ribbonPath(ax, az, bx, bz);
    const geo = ribbon(pts, 0.05, 0.13);
    const mesh = new Mesh(geo, new MeshBasicMaterial({ color: PENCIL, transparent: true, depthWrite: false, side: DoubleSide }));
    scene.add(mesh);
    const count = geo.index!.count;
    geo.setDrawRange(0, 0);
    const end = new Mesh(new CircleGeometry(0.075, 20), new MeshBasicMaterial({ color: PENCIL, transparent: true, opacity: 0 }));
    end.rotation.x = -Math.PI / 2;
    end.position.set(bx, 0.135, bz);
    scene.add(end);
    return (k: number) => {
      geo.setDrawRange(0, Math.floor((count / 6) * k) * 6);
      end.material.opacity = k >= 1 ? 1 : 0;
    };
  });

  // Camera: from the desk, a little to the side, to the board seen almost from above.
  const desk = opts.compact
    ? { pos: new Vector3(-3.5, 9, 11), look: new Vector3(-3.5, 1.4, -0.5) }
    : { pos: new Vector3(2.6, 11.5, 15.5), look: new Vector3(-1.4, 1.2, -0.4) };
  const plan = opts.compact
    ? { pos: new Vector3(-6.4, 12.5, 0.75), look: new Vector3(-6.4, 0, 0.7) }
    : { pos: new Vector3(-0.9, 21, 0.35), look: new Vector3(-0.9, 0, 0.3) };
  const look = new Vector3();
  const confirmed = new Color(CONFIRMED);
  const white = new Color(SHEET);

  let target = 0;
  let p = 0;
  let px = 0, py = 0, spx = 0, spy = 0;
  let raf = 0;
  let running = false;
  let ready = false;
  const t0 = performance.now();

  function frame() {
    raf = running ? requestAnimationFrame(frame) : 0;
    const time = (performance.now() - t0) / 1000;
    p += (target - p) * 0.09;
    if (Math.abs(target - p) < 0.0005) p = target;
    spx += (px - spx) * 0.05;
    spy += (py - spy) * 0.05;

    // Camera.
    const c = easeInOut(span(p, 0.25, 0.72));
    camera.position.lerpVectors(desk.pos, plan.pos, c);
    camera.position.x += (spx * 0.5 + Math.sin(time * 0.15) * 0.1) * (1 - c);
    camera.position.y += (spy * 0.3 + Math.sin(time * 0.21) * 0.05) * (1 - c);
    look.lerpVectors(desk.look, plan.look, c);
    if (opts.compact) {
      // Phones: the board is wider than the screen, so the view slides from the first weeks to the presentation.
      const pan = easeInOut(span(p, 0.7, 1)) * 11;
      camera.position.x += pan;
      look.x += pan;
    }
    camera.lookAt(look);

    // Stickies.
    for (const b of blocks) {
      const fall = easeInOut(span(p, b.land, b.land + 0.2));
      const float = (1 - fall) * Math.sin(time * 0.7 + b.bob) * 0.14;
      b.group.position.set(mix(b.from.pos.x, b.to.x, fall), mix(b.from.pos.y, b.to.y, fall) + float, mix(b.from.pos.z, b.to.z, fall));
      b.group.rotation.set(b.from.rot.x * (1 - fall), b.from.rot.y * (1 - fall) + (1 - fall) * Math.sin(time * 0.3 + b.bob) * 0.08, b.from.rot.z * (1 - fall));
      b.group.scale.x = mix(b.from.sx, 1, easeOut(span(p, b.land + 0.08, b.land + 0.22)));
      // The chat line fades into the task as it lands.
      const swap = span(p, b.land + 0.12, b.land + 0.2);
      b.said.material.opacity = 1 - swap;
      b.said.visible = swap < 0.99;
      b.task.material.opacity = swap;
      const inked = b.ink === null ? 0 : easeOut(span(p, b.ink, b.ink + 0.06));
      b.body.material.color.copy(white).lerp(confirmed, inked);
      b.outline.material.opacity = (1 - inked) * (0.35 + 0.65 * swap);
      b.outline.visible = inked < 0.99;
      b.dot.material.opacity = inked;
    }
    // Connectors and today.
    const tie = span(p, 0.5, 0.68);
    ties.forEach((draw, i) => draw(clamp01(tie * 1.6 - i * 0.15)));
    const todayIn = span(p, 0.42, 0.55);
    (today.material as MeshBasicMaterial).opacity = todayIn;
    (todayLabel.material as MeshBasicMaterial).opacity = todayIn;

    renderer.render(scene, camera);
    if (!ready) { ready = true; opts.onReady?.(); }
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 50 : camera.aspect < 1.6 ? 36 : 30;
    camera.updateProjectionMatrix();
  }
  resize();

  return {
    setProgress: (v) => { target = clamp01(v); },
    setPointer: (x, y) => { px = x; py = y; },
    start: () => { if (!running) { running = true; raf = requestAnimationFrame(frame); } },
    stop: () => { running = false; cancelAnimationFrame(raf); raf = 0; },
    resize,
    dispose: () => {
      running = false;
      cancelAnimationFrame(raf);
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        const mats = (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) as Material[];
        mats.forEach((mat) => { ((mat as MeshBasicMaterial).map as Texture | null)?.dispose(); mat.dispose(); });
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
