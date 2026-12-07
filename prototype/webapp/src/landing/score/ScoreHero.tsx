import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ScoreHandle } from "./scene";
import { ScoreStill } from "./ScoreStill";

/** The three beats of the picture, in words: the same story for every visitor, with or without the scene. */
const BEATS = [
  { at: 0, title: "Your group talks.", text: "Who reads what, who books the room: it is all in the chat." },
  { at: 0.3, title: "Cadence suggests tasks.", text: "Each message becomes a task on its owner's row, dashed until confirmed." },
  { at: 0.7, title: "Your group confirms.", text: "One click from any member and the task is in the plan." },
];

const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Wide screens pin the scene and play it with the scroll; small ones play it once, in time, when it is seen. */
const wide = () => typeof matchMedia === "function" && matchMedia("(min-width: 761px)").matches;
function webgl() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
const saveData = () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/**
 * The landing's second section: the copy on the left, "the score" behind it.
 * The 3D scene (scene.ts, three.js) is loaded after the first paint, runs only
 * while the section is on screen and the tab is visible, and is replaced by
 * a still SVG for reduced motion, missing WebGL or Save-Data.
 */
export function ScoreHero({ children, titleId }: { children: ReactNode; titleId: string }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<"loading" | "live" | "still">(() => (calm() || saveData() ? "still" : "loading"));
  const [beat, setBeat] = useState(() => (calm() ? BEATS.length - 1 : 0));

  useEffect(() => {
    if (mode === "still") return;
    if (typeof window === "undefined" || !webgl()) { setMode("still"); return; }
    const el = section.current!;
    const cv = canvas.current!;
    let handle: ScoreHandle | null = null;
    let alive = true;
    let visible = true;
    let played = 0; // small screens: time-driven progress
    let clock = 0;
    let lastBeat = -1;
    const pinned = wide();

    const progress = () => {
      if (!pinned) return played;
      const r = el.getBoundingClientRect();
      const run = r.height - innerHeight;
      return run > 0 ? Math.max(0, Math.min(1, -r.top / run)) : 0;
    };
    const push = () => {
      const p = progress();
      el.style.setProperty("--p", p.toFixed(4));
      handle?.setProgress(p);
      const b = BEATS.reduce((n, s, i) => (p >= s.at ? i : n), 0);
      if (b !== lastBeat) { lastBeat = b; setBeat(b); }
    };
    const run = () => { if (handle && visible && !document.hidden) handle.start(); else handle?.stop(); };

    // Small screens: once the scene is seen, play it in about eleven seconds.
    const tick = (t0: number) => (t: number) => {
      played = Math.min(1, (t - t0) / 11000);
      push();
      if (played < 1 && alive) clock = requestAnimationFrame(tick(t0));
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      run();
      if (visible && !pinned && played === 0 && handle && !clock) clock = requestAnimationFrame((t) => tick(t + 400)(t));
    }, { threshold: 0.15 });

    const onScroll = () => push();
    const onResize = () => { handle?.resize(); push(); };
    const onMove = (e: PointerEvent) => handle?.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    const onVis = () => run();

    // Load three.js after the first paint, when the browser is idle: the headline is the first thing to see.
    const idle = (cb: () => void) => ("requestIdleCallback" in window ? (window as Window & { requestIdleCallback: (f: () => void, o?: object) => number }).requestIdleCallback(cb, { timeout: 1200 }) : setTimeout(cb, 300));
    idle(() => {
      Promise.all([import("./scene"), Promise.all([document.fonts?.load('500 32px "JetBrains Mono Variable"'), document.fonts?.load('650 32px "Schibsted Grotesk Variable"'), document.fonts?.load('italic 500 32px "Schibsted Grotesk Variable"')]).catch(() => null)])
        .then(([{ createScore }]) => {
          if (!alive) return;
          handle = createScore(cv, { compact: !pinned, onReady: () => alive && setMode("live") });
          push();
          io.observe(el);
          addEventListener("scroll", onScroll, { passive: true });
          addEventListener("resize", onResize);
          if (pinned) addEventListener("pointermove", onMove, { passive: true });
          document.addEventListener("visibilitychange", onVis);
          run();
        })
        .catch(() => alive && setMode("still"));
    });

    return () => {
      alive = false;
      cancelAnimationFrame(clock);
      io.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onResize);
      removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
      handle?.dispose();
    };
    // The mode only matters for the first decision: the scene is built once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className={`score score--${mode}`} ref={section} aria-labelledby={titleId}>
      <div className="score__pin">
        <div className="score__copy">{children}</div>
        <div className="score__board">
          <div className="score__bar">
            <span className="score__dots" aria-hidden="true"><i /><i /><i /></span>
            <span className="score__name">Group project · Plan</span>
            <span className="score__now" aria-live="polite">{BEATS[beat].title}</span>
            <span className="score__key" aria-hidden="true">
              <span className="score__swatch score__swatch--suggested" /> Suggested
              <span className="score__swatch score__swatch--confirmed" /> Confirmed
            </span>
          </div>
          <div className="score__stage" aria-hidden="true">
            {mode === "still" ? <ScoreStill /> : <canvas ref={canvas} className="score__canvas" />}
          </div>
          <p className="sr-only">{BEATS.map((b) => `${b.title} ${b.text}`).join(" ")}</p>
        </div>
      </div>
    </section>
  );
}
