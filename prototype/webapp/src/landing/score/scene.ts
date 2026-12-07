/**
 * The landing's signature scene: "the score".
 *
 * A sheet of paper with five staff lines, one per member, and weeks as bars.
 * At the start the group's messages hang over it as loose slips. As the
 * visitor scrolls, they fall onto their owner's line one beat after the
 * other and become blocks: Cadence's proposals, outlined in Cadence violet, dashed.
 * The ties between them are drawn (what waits on what), the camera turns
 * from a desk view to the plan seen from above, and members ink the
 * proposals one by one. Two stay in pencil: nobody confirmed them yet.
 *
 * Plain three.js, loaded only on the landing (dynamic import in ScoreHero).
 * One rAF loop that runs only while the hero is on screen and the tab is
 * visible; everything is created once and disposed on unmount.
 */
import {
  AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, DirectionalLight, EdgesGeometry,
  Fog, Group, Line, LineBasicMaterial, LineDashedMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, QuadraticBezierCurve3, Scene, ShadowMaterial, SRGBColorSpace,
  Vector3, WebGLRenderer, type Material, type Texture,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { label, seeded, strip } from "./paper";
import { INK, LANES, MEMBER_COLORS, MILESTONE_WEEK, PAPER, PENCIL, RULE, SHEET, TASKS, TIES, TODAY_WEEK, WEEKS } from "./plan";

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

const W = 2.15;                 // one week, in world units
const LANE = 1.05;              // distance between two staff lines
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
  words: Mesh<BufferGeometry, MeshBasicMaterial>;
  cap: Mesh<PlaneGeometry, MeshBasicMaterial>;
  from: { pos: Vector3; rot: Vector3; sx: number };
  to: Vector3;
  land: number;      // when it starts to fall (0..1)
  ink: number | null; // when a member inks it, or null: it stays a proposal
  bob: number;
};

export function createScore(canvas: HTMLCanvasElement, opts: { compact: boolean; onReady?: () => void }): ScoreHandle {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, opts.compact ? 1.5 : 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  scene.fog = new Fog(new Color(PAPER), 16, 34);
  const camera = new PerspectiveCamera(30, 1, 0.1, 80);

  // Light: a low warm window light from the upper left, the same as the film still of the closing section.
  scene.add(new AmbientLight(0xffffff, 1.6));
  const sun = new DirectionalLight(0xffffff, 2.1);
  sun.position.set(-7, 13, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(opts.compact ? 1024 : 2048, opts.compact ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 1, far: 40 });
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0004;
  scene.add(sun);

  // The sheet: flat paper (unlit, so it matches the page), and a shadow catcher above it.
  const sheet = new Mesh(new PlaneGeometry(HALF * 2 + 7, LANES * LANE + 5), new MeshBasicMaterial({ color: SHEET }));
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(0.4, -0.002, 0.2);
  scene.add(sheet);
  const shade = new Mesh(new PlaneGeometry(60, 40), new ShadowMaterial({ color: 0x15181e, opacity: 0.2 }));
  shade.rotation.x = -Math.PI / 2;
  shade.receiveShadow = true;
  scene.add(shade);

  // The staff: five lines, one per member, each with its colour where the line starts.
  const staff = new Group();
  for (let l = 0; l < LANES; l++) {
    const line = strip(HALF * 2, 0.018, RULE);
    line.position.set(0, 0.001, zOf(l));
    staff.add(line);
    const dot = new Mesh(new CircleGeometry(0.09, 24), new MeshBasicMaterial({ color: MEMBER_COLORS[l] }));
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(-HALF - 0.35, 0.002, zOf(l));
    staff.add(dot);
  }
  // Bars: one per week, with its number printed above the staff.
  const top = zOf(0) - 0.55;
  const bottom = zOf(LANES - 1) + 0.55;
  for (let w = 0; w <= WEEKS; w++) {
    if (w === MILESTONE_WEEK) continue;
    const bar = strip(0.016, bottom - top, RULE);
    bar.position.set(xOf(w), 0.001, (top + bottom) / 2);
    staff.add(bar);
    if (w < WEEKS) {
      const n = label(`W${w + 1}`, "#8C8678", 0.32);
      n.position.set(xOf(w) + 0.08, 0.002, top - 0.3);
      staff.add(n);
    }
  }
  // The demo: a final barline (thin, thick) and the next beat in violet, the brand's mark drawn into the plan.
  const mx = xOf(MILESTONE_WEEK);
  const thin = strip(0.035, bottom - top, INK);
  thin.position.set(mx - 0.16, 0.002, (top + bottom) / 2);
  const thick = strip(0.13, bottom - top, INK);
  thick.position.set(mx, 0.002, (top + bottom) / 2);
  const beat = new Mesh(new CircleGeometry(0.13, 32), new MeshBasicMaterial({ color: PENCIL }));
  beat.rotation.x = -Math.PI / 2;
  beat.position.set(mx + 0.42, 0.003, zOf(2));
  const demo = label("Demo · 2 Dec", INK, 0.34, 600);
  demo.position.set(mx - 0.2, 0.003, top - 0.3);
  staff.add(thin, thick, beat, demo);
  scene.add(staff);

  // Today: a violet line across the staff. It appears once the plan has landed.
  const today = strip(0.03, bottom - top + 0.5, PENCIL, 0);
  today.position.set(xOf(TODAY_WEEK), 0.004, (top + bottom) / 2 + 0.25);
  const todayLabel = label("Today", PENCIL, 0.3, 600);
  todayLabel.position.set(xOf(TODAY_WEEK) + 0.1, 0.004, bottom + 0.35);
  (todayLabel.material as MeshBasicMaterial).opacity = 0;
  scene.add(today, todayLabel);

  // The blocks: one per task. They start as message slips hanging over the desk.
  const rand = seeded(17);
  const byStart = [...TASKS].sort((a, b) => a.start - b.start);
  const inkOrder = byStart.filter((t) => !t.pencil);
  const wordsGeo = new BufferGeometry();
  {
    // Two short lines of "text" on top of a slip: it reads as a message, not a box.
    const quads: number[] = [];
    const add = (x0: number, x1: number, z: number) => {
      const y = 0.081, h = 0.035;
      quads.push(x0, y, z - h, x1, y, z - h, x1, y, z + h, x0, y, z - h, x1, y, z + h, x0, y, z + h);
    };
    add(-0.42, 0.32, -0.1);
    add(-0.42, 0.05, 0.1);
    wordsGeo.setAttribute("position", new BufferAttribute(new Float32Array(quads), 3));
  }
  const blocks: Block[] = byStart.map((t, i) => {
    const len = t.len * W - 0.14;
    const group = new Group();
    const body = new Mesh(new RoundedBoxGeometry(len, 0.15, 0.6, 3, 0.05), new MeshStandardMaterial({ color: SHEET, roughness: 0.92, metalness: 0 }));
    body.castShadow = true;
    const outline = new LineSegments(new EdgesGeometry(new BoxGeometry(len + 0.02, 0.16, 0.62)), new LineDashedMaterial({ color: PENCIL, dashSize: 0.11, gapSize: 0.07, transparent: true }));
    outline.computeLineDistances();
    const words = new Mesh(wordsGeo, new MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.55 }));
    const cap = new Mesh(new PlaneGeometry(0.16, 0.6), new MeshBasicMaterial({ color: MEMBER_COLORS[t.lane], transparent: true, opacity: 0 }));
    cap.rotation.x = -Math.PI / 2;
    cap.position.set(-len / 2 + 0.08, 0.077, 0);
    group.add(body, outline, words, cap);
    scene.add(group);
    const k = inkOrder.indexOf(t);
    return {
      group, body, outline, words, cap,
      from: {
        pos: new Vector3(mix(-7.5, 7.5, rand()), mix(2.4, 6.2, rand()), mix(-4.2, 3.2, rand())),
        rot: new Vector3((rand() - 0.5) * 1.1, (rand() - 0.5) * 1.6, (rand() - 0.5) * 1.1),
        sx: Math.min(1, 1.6 / len),
      },
      to: new Vector3(xOf(t.start) + len / 2 + 0.07, 0.075, zOf(t.lane)),
      land: 0.06 + i * 0.024,
      ink: k < 0 ? null : 0.7 + k * 0.021,
      bob: rand() * Math.PI * 2,
    };
  });

  // The ties: what waits on what, drawn from the end of one block to the start of the other.
  const ties = TIES.map(([a, b]) => {
    const ta = TASKS.find((t) => t.id === a)!;
    const tb = TASKS.find((t) => t.id === b)!;
    const p0 = new Vector3(xOf(ta.start + ta.len) - 0.05, 0.16, zOf(ta.lane));
    const p2 = new Vector3(xOf(tb.start) + 0.12, 0.16, zOf(tb.lane));
    const p1 = new Vector3((p0.x + p2.x) / 2, 0.9 + Math.abs(ta.lane - tb.lane) * 0.12, (p0.z + p2.z) / 2);
    const pts = new QuadraticBezierCurve3(p0, p1, p2).getPoints(48);
    const line = new Line(new BufferGeometry().setFromPoints(pts), new LineBasicMaterial({ color: INK, transparent: true, opacity: 0.75 }));
    line.geometry.setDrawRange(0, 0);
    scene.add(line);
    return line;
  });

  // Camera: from the desk, a little to the side, to the plan seen almost from above.
  const desk = opts.compact
    ? { pos: new Vector3(0.6, 7.5, 15.5), look: new Vector3(-0.6, 0.6, 0) }
    : { pos: new Vector3(3.2, 6.4, 13.2), look: new Vector3(-3.4, 0.9, -0.2) };
  const plan = opts.compact
    ? { pos: new Vector3(0.2, 19.5, 5.4), look: new Vector3(0.2, 0, 0.6) }
    : { pos: new Vector3(1.4, 15.2, 5.6), look: new Vector3(-2.6, 0, 0.5) };
  const look = new Vector3();
  const ink = new Color(INK);
  const paper = new Color(SHEET);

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
    const c = easeInOut(span(p, 0.3, 0.95));
    camera.position.lerpVectors(desk.pos, plan.pos, c);
    camera.position.x += spx * 0.5 * (1 - c * 0.6) + Math.sin(time * 0.15) * 0.12;
    camera.position.y += spy * 0.3 + Math.sin(time * 0.21) * 0.06;
    look.lerpVectors(desk.look, plan.look, c);
    camera.lookAt(look);

    // Blocks.
    for (const b of blocks) {
      const fall = easeInOut(span(p, b.land, b.land + 0.2));
      const float = (1 - fall) * Math.sin(time * 0.7 + b.bob) * 0.14;
      b.group.position.set(mix(b.from.pos.x, b.to.x, fall), mix(b.from.pos.y, b.to.y, fall) + float, mix(b.from.pos.z, b.to.z, fall));
      b.group.rotation.set(b.from.rot.x * (1 - fall), b.from.rot.y * (1 - fall) + (1 - fall) * Math.sin(time * 0.3 + b.bob) * 0.08, b.from.rot.z * (1 - fall));
      b.group.scale.x = mix(b.from.sx, 1, easeOut(span(p, b.land + 0.08, b.land + 0.22)));
      b.words.material.opacity = 0.55 * (1 - span(p, b.land + 0.1, b.land + 0.2));
      b.words.visible = b.words.material.opacity > 0.01;
      const inked = b.ink === null ? 0 : easeOut(span(p, b.ink, b.ink + 0.07));
      b.body.material.color.copy(paper).lerp(ink, inked);
      b.outline.material.opacity = 1 - inked;
      b.outline.visible = inked < 0.99;
      b.cap.material.opacity = inked;
    }
    // Ties and today.
    const tie = span(p, 0.5, 0.68);
    ties.forEach((l, i) => l.geometry.setDrawRange(0, Math.floor(49 * clamp01(tie * 1.6 - i * 0.15))));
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
    camera.fov = camera.aspect < 1 ? 46 : 30;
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
