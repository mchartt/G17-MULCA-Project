// Dependencies as a jam board (Matteo, 20/11): every task is a sticky note,
// arrows show what waits on what, and Cadence's suggestions (CS7 "possible"
// cards, made when a task is added) are dashed arrows with Confirm / Not now.
// Notes start from an automatic layout (needed tasks left, the ones that wait
// on them right) and can be dragged; positions are kept in this browser only.
// The board is for looking; the list below says the same in words, for the
// keyboard and for screen readers.
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { faBorderAll, faCheck, faCircleCheck, faDownLeftAndUpRightToCenter, faCrosshairs, faLink, faMinus, faPlus, faUpRightAndDownLeftFromCenter } from "../lib/icons";
import type { MemberId, Proposal } from "../lib/types";
import { Capped } from "./Capped";
import { fitView, insideBoard, keepInSight, outOfSight, MAX_ZOOM, MIN_ZOOM, READABLE_ZOOM, wheelFactor, zoomAt, type Box, type Point, type Size, type View } from "./boardView";
import { layoutDependencies } from "./graph";
import { finishedLongAgo, waitingOn, type Task } from "./plan";
import { useNow } from "./useNow";

const NOTE_W = 184;
const NOTE_H = 112;
const COL = 260;
const ROW = 148;
const PAD = 40;
const PORT = 18; // diameter of the dots on the notes
const STORE = "cadence.jam";

type Suggestion = { proposalId: string; from: string; to: string; question: string };

const STATUS_NAMES: Record<string, string> = { todo: "To do", doing: "In progress", done: "Done", blocked: "Blocked" };

function savedPositions(): Record<string, Point> {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "{}");
  } catch {
    return {};
  }
}

function keepPositions(positions: Record<string, Point>) {
  try {
    localStorage.setItem(STORE, JSON.stringify(positions));
  } catch {
    /* private mode: the layout is recomputed next time */
  }
}

/** Where each note starts: linked tasks by layer, the others in a block below. */
export function startPositions(tasks: Task[], ideas: { from: string; to: string }[] = []): Record<string, Point> {
  // Cadence's suggested links count for the layout too, so a suggested pair sits side by side.
  const withIdeas = tasks.map((t) => {
    const extra = ideas.filter((i) => i.to === t.task_id).map((i) => i.from);
    return extra.length ? { ...t, depends_on: [...new Set([...(t.depends_on ?? []), ...extra])] } : t;
  });
  const { nodes, rows } = layoutDependencies(withIdeas);
  const out: Record<string, Point> = {};
  for (const n of nodes) out[n.id] = { x: PAD + n.layer * COL, y: PAD + n.row * ROW };
  const rest = tasks.filter((t) => t.task_id && !out[t.task_id]);
  const top = PAD + (nodes.length ? rows * ROW + 40 : 0);
  rest.forEach((t, i) => {
    out[t.task_id!] = { x: PAD + (i % 4) * (NOTE_W + 32), y: top + Math.floor(i / 4) * ROW };
  });
  return out;
}

/** The pending "possible dependency" cards, as arrows to draw. */
function suggestions(proposals: Proposal[]): Suggestion[] {
  return proposals.flatMap((p) => {
    const payload = p.payload as Record<string, unknown>;
    if (p.kind !== "blocker" || p.status !== "pending" || payload.certainty !== "possible") return [];
    const to = payload.task_id as string | undefined;
    const from = payload.depends_on_task_id as string | undefined;
    return to && from ? [{ proposalId: p.proposal_id, from, to, question: String(payload.question ?? "") }] : [];
  });
}

type Props = {
  tasks: Task[];
  proposals: Proposal[];
  nameOf: (id?: MemberId | null) => string | undefined;
  onNew: () => void;
  onLink: (taskId: string | null) => void;
  /** Drawn on the board: `to` now waits on `from` too. */
  onConnect?: (from: string, to: string) => void;
  /** Pulled off the board: `to` no longer waits on `from`. */
  onDisconnect?: (from: string, to: string) => void;
  onAnswer: (proposalId: string, action: "confirm" | "not_now") => void;
};

export function DependenciesPage({ tasks: allTasks, proposals, nameOf, onNew, onLink, onConnect, onDisconnect, onAnswer }: Props) {
  // A task finished more than an hour ago leaves the board and the list (Matteo, 20/11); a switch shows them again.
  const now = useNow();
  const [showFinished, setShowFinished] = useState(false);
  const finished = allTasks.filter((t) => t.task_id && finishedLongAgo(t, now));
  const tasks = showFinished ? allTasks : allTasks.filter((t) => !finished.includes(t));
  const withIds = tasks.filter((t) => t.task_id);
  const ideas = suggestions(proposals).filter((s) => withIds.some((t) => t.task_id === s.from) && withIds.some((t) => t.task_id === s.to));
  const rows = waitingOn(tasks);
  const titles = new Map(withIds.map((t) => [t.task_id!, t.title]));

  return (
    <section className="page jam-page" aria-label="Dependencies">
      <header className="page__head">
        <p className="muted">Drag a note to move it, or its dot onto the note that waits on it. Click an arrow to change the link.</p>
        <div className="page__actions">
          {withIds.length > 1 && <button className="btn btn--soft btn--small" onClick={() => onLink(null)}><FontAwesomeIcon icon={faLink} /> Link tasks</button>}
          {finished.length > 0 && (
            <button className="btn btn--ghost btn--small" aria-pressed={showFinished} onClick={() => setShowFinished(!showFinished)}>
              <FontAwesomeIcon icon={faCircleCheck} /> {showFinished ? "Hide finished" : `Show finished (${finished.length})`}
            </button>
          )}
          <button className="btn btn--primary btn--small" onClick={onNew}><FontAwesomeIcon icon={faPlus} /> New task</button>
        </div>
      </header>

      {ideas.length > 0 && (
        <ul className="jam-ideas" aria-label="Cadence's suggestions">
          {ideas.map((s) => (
            <li key={s.proposalId} className="jam-idea">
              <span className="jam-idea__mark" aria-hidden="true">C</span>
              <p>
                <strong>Cadence suggests:</strong> “{titles.get(s.to)}” waits on “{titles.get(s.from)}”.
                {s.question && <span className="muted small"> {s.question.replace(/^Does .*?\?\s*/, "")}</span>}
              </p>
              <button className="btn btn--primary btn--small" onClick={() => onAnswer(s.proposalId, "confirm")}>Confirm</button>
              <button className="btn btn--soft btn--small" onClick={() => onAnswer(s.proposalId, "not_now")}>Not now</button>
            </li>
          ))}
        </ul>
      )}

      {withIds.length === 0 ? (
        <p className="muted register__empty">No tasks yet. Add one with “New task”; when tasks need each other, Cadence suggests the link here.</p>
      ) : (
        <Board tasks={withIds} ideas={ideas} nameOf={nameOf} onLink={onLink} onConnect={onConnect} onDisconnect={onDisconnect} />
      )}

      <section className="page__section" aria-labelledby="deps-list">
        <h3 id="deps-list">In words</h3>
        {rows.length === 0 ? (
          <p className="muted small">Nothing waits on anything yet.</p>
        ) : (
          <Capped
            className="deps"
            limit={4}
            title="What waits on what"
            items={rows}
            render={(row) => (
              <li key={row.task.task_id ?? row.task.title} className="deps__row">
                <p className="deps__head">
                  <strong>{row.task.title}</strong>
                  <span className={row.waiting ? "tag tag--warn" : "tag"}>{row.task.status === "done" ? "Done" : row.waiting ? "Waiting" : "Ready to start"}</span>
                  {row.task.task_id && <button className="link-btn" aria-label={`Change what ${row.task.title} waits on`} onClick={() => onLink(row.task.task_id!)}>Change</button>}
                </p>
                <ul className="deps__needs" aria-label={`${row.task.title} waits on`}>
                  {row.needs.map((n) => {
                    const source = row.task.dependency_sources?.[n.task.task_id ?? ""];
                    const why = source ? `Linked ${source.replace(/^card \w+/, "from a card")}` : "Origin of this link not recorded";
                    return (
                      <li key={n.task.task_id ?? n.task.title}>
                        {n.done ? <FontAwesomeIcon icon={faCheck} aria-hidden="true" /> : <span className="deps__open" aria-hidden="true" />}
                        <span className="deps__need">{n.task.title}</span>
                        <span className="muted small">{n.done ? "done" : STATUS_NAMES[n.task.status] ?? n.task.status}</span>
                        <details className="deps__why">
                          <summary className="small">Why?</summary>
                          <span className="muted small">{why}</span>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              </li>
            )}
          />
        )}
      </section>
    </section>
  );
}

function Board({ tasks, ideas, nameOf, onLink, onConnect, onDisconnect }: { tasks: Task[]; ideas: Suggestion[]; nameOf: (id?: MemberId | null) => string | undefined; onLink: (taskId: string) => void; onConnect?: (from: string, to: string) => void; onDisconnect?: (from: string, to: string) => void }) {
  const auto = useMemo(() => startPositions(tasks, ideas), [tasks, ideas]);
  const [moved, setMoved] = useState<Record<string, Point>>(savedPositions);
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 });
  const [glides, setGlides] = useState(false);
  const [large, setLarge] = useState(false);
  const touched = useRef(false); // a member moved the view or a note
  const fingers = useRef(new Map<number, Point>());
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ kind: "note" | "pan" | "wire" | "cut"; id?: string; waits?: string; start: Point; origin: Point; moved: boolean } | null>(null);
  // A link being drawn: from the dot of a note to the pointer (canvas coordinates).
  // `cut` is the waiting note whose existing link is being pulled off by its end dot.
  const [wire, setWire] = useState<{ from: string; to: Point; over: string | null; cut?: string } | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const pos = (id: string): Point => moved[id] ?? auto[id] ?? { x: PAD, y: PAD };
  const waiting = new Set(waitingOn(tasks).filter((w) => w.waiting).map((w) => w.task.task_id));
  const titles = new Map(tasks.map((t) => [t.task_id!, t.title]));

  const edges = tasks.flatMap((t) => (t.depends_on ?? []).filter((d) => auto[d] || moved[d]).map((d) => ({ from: d, to: t.task_id!, done: tasks.find((x) => x.task_id === d)?.status === "done" })));

  const notes = useMemo((): Box => {
    const all = tasks.map((t) => pos(t.task_id!));
    return {
      left: Math.min(...all.map((p) => p.x)), top: Math.min(...all.map((p) => p.y)),
      right: Math.max(...all.map((p) => p.x)) + NOTE_W, bottom: Math.max(...all.map((p) => p.y)) + NOTE_H,
    };
  }, [tasks, moved, auto]); // eslint-disable-line react-hooks/exhaustive-deps
  const boardSize = (): Size => ({ width: board.current?.clientWidth ?? 0, height: board.current?.clientHeight ?? 0 });

  /** Look from somewhere else. `glide`: a button was pressed, so the board travels there instead of jumping. */
  const look = (next: (v: View) => View, glide = false) => {
    setGlides(glide);
    setView((v) => keepInSight(next(v), notes, boardSize()));
  };
  const fit = (smallest?: number, glide = false) => {
    const size = boardSize();
    if (!size.width) return;
    touched.current = false;
    look(() => fitView(notes, size, smallest), glide);
  };
  // Until a member has moved something, every change of the plan is brought into view; after that the view is theirs.
  useEffect(() => { if (!touched.current && !drag.current) fit(READABLE_ZOOM); }, [notes]); // eslint-disable-line react-hooks/exhaustive-deps

  // Listeners that live as long as the board call the newest functions through this.
  const latest = useRef({ look, fit, large });
  latest.current = { look, fit, large };

  // The board changed size: until a member has moved the view, everything stays in the middle.
  useEffect(() => {
    if (!board.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => (touched.current ? latest.current.look((v) => v) : latest.current.fit(READABLE_ZOOM)));
    observer.observe(board.current);
    return () => observer.disconnect();
  }, []);

  // Ctrl + wheel, or a pinch on a trackpad, zooms the board and never the page. React listens to the
  // wheel passively, where preventDefault does nothing: the page used to zoom together with the board.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const at = (e: { clientX: number; clientY: number }): Point => {
      const box = board.current!.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const wheel = (e: WheelEvent) => {
      const zooms = e.ctrlKey || e.metaKey;
      if (!zooms && !latest.current.large) return; // a plain wheel scrolls the page, as everywhere
      e.preventDefault();
      if (drag.current) return;
      touched.current = true;
      if (zooms) latest.current.look((v) => zoomAt(v, at(e), wheelFactor(e.deltaY, e.deltaMode)));
      else latest.current.look((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    // Safari on a Mac has its own events for a pinch.
    let scale = 1;
    const gesture = (e: Event) => {
      e.preventDefault();
      const g = e as Event & { scale: number; clientX: number; clientY: number };
      const factor = e.type === "gesturestart" ? 1 : g.scale / scale;
      scale = e.type === "gesturestart" ? 1 : g.scale;
      touched.current = true;
      if (!fingers.current.size) latest.current.look((v) => zoomAt(v, at(g), factor));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("gesturestart", gesture, { passive: false });
    el.addEventListener("gesturechange", gesture, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("gesturestart", gesture);
      el.removeEventListener("gesturechange", gesture);
    };
  }, []);

  // Large: the board over the whole window, in the browser's top layer; its popups still open above it.
  useLayoutEffect(() => {
    if (!large) return;
    const el = frame.current;
    el?.showPopover?.();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) setLarge(false); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [large]);

  /** Two fingers on a touch screen: their distance zooms, their middle drags. */
  const pinch = (): { middle: Point; apart: number } => {
    const [a, b] = [...fingers.current.values()] as [Point, Point];
    return { middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, apart: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  const inBoard = (p: Point): Point => {
    const box = board.current!.getBoundingClientRect();
    return { x: p.x - box.left, y: p.y - box.top };
  };
  const fingerDown = (e: ReactPointerEvent) => {
    if (e.pointerType !== "touch") return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.current.size < 2) return;
    e.stopPropagation(); // the second finger zooms: whatever the first one was dragging stays where it is
    if (drag.current?.kind === "note" && drag.current.moved) keepPositions(moved);
    drag.current = null;
    setWire(null);
  };
  const fingerMove = (e: ReactPointerEvent) => {
    if (!fingers.current.has(e.pointerId)) return;
    if (fingers.current.size !== 2) return void fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const before = pinch();
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = pinch();
    touched.current = true;
    look((v) => zoomAt({ ...v, x: v.x + after.middle.x - before.middle.x, y: v.y + after.middle.y - before.middle.y }, inBoard(after.middle), after.apart / before.apart));
  };
  const fingerUp = (e: ReactPointerEvent) => void fingers.current.delete(e.pointerId);

  /** The pointer in canvas coordinates (the canvas is panned and zoomed). */
  const onCanvas = (e: { clientX: number; clientY: number }): Point => {
    const box = board.current?.getBoundingClientRect();
    return { x: (e.clientX - (box?.left ?? 0) - view.x) / view.zoom, y: (e.clientY - (box?.top ?? 0) - view.y) / view.zoom };
  };
  /** The note under the pointer, if any (its id). */
  const noteAt = (e: { clientX: number; clientY: number }) =>
    (document.elementFromPoint?.(e.clientX, e.clientY)?.closest("[data-task]") as HTMLElement | null)?.dataset.task ?? null;

  const down = (e: ReactPointerEvent, kind: "note" | "pan" | "wire" | "cut", id?: string, waits?: string) => {
    if (e.button !== 0) return;
    if ((kind === "wire" || kind === "cut") && id) {
      e.stopPropagation();
      drag.current = { kind, id, waits, start: { x: e.clientX, y: e.clientY }, origin: pos(id), moved: false };
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      setWire({ from: id, to: onCanvas(e), over: null, cut: waits });
      return;
    }
    const origin = kind === "note" && id ? pos(id) : { x: view.x, y: view.y };
    drag.current = { kind, id, start: { x: e.clientX, y: e.clientY }, origin, moved: false };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    if (kind === "note") e.stopPropagation();
  };
  const move = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.start.x;
    const dy = e.clientY - d.start.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    if (d.kind === "wire" || d.kind === "cut") {
      const over = noteAt(e);
      setWire({ from: d.id!, to: onCanvas(e), over: over && over !== d.id ? over : null, cut: d.waits });
      return;
    }
    if (d.kind === "pan") {
      touched.current = true;
      look((v) => ({ ...v, x: d.origin.x + dx, y: d.origin.y + dy }));
    }
    else if (d.id) {
      touched.current = true;
      const to = insideBoard({ x: d.origin.x + dx / view.zoom, y: d.origin.y + dy / view.zoom }, { width: NOTE_W, height: NOTE_H }, view, boardSize());
      setMoved((m) => ({ ...m, [d.id!]: to }));
    }
  };
  const up = (e?: ReactPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d?.kind === "wire") {
      const target = e ? noteAt(e) : null;
      setWire(null);
      if (target && target !== d.id) onConnect?.(d.id!, target);
      return;
    }
    if (d?.kind === "cut") {
      // Pulled off and let go in the open: the link is removed. Let go on any note (or cancel the
      // drag) and the link snaps back unchanged.
      const target = e ? noteAt(e) : null;
      setWire(null);
      if (d.moved && e && !target) onDisconnect?.(d.id!, d.waits!);
      return;
    }
    if (d?.kind === "note" && d.moved) keepPositions(moved);
    if (d?.kind === "note" && !d.moved && d.id) onLink(d.id);
  };
  /** The buttons zoom around the middle of the board. */
  const zoomBy = (factor: number) => {
    touched.current = true;
    const { width, height } = boardSize();
    look((v) => zoomAt(v, { x: width / 2, y: height / 2 }, factor), true);
  };
  /** A note reached with the keyboard comes into the board. */
  const reveal = (id: string) => {
    const { width, height } = boardSize();
    const p = pos(id);
    if (!width) return;
    look((v) => {
      const inside = (offset: number, at: number, size: number, room: number) =>
        Math.min(Math.max(offset, 24 - at * v.zoom), room - 72 - (at + size) * v.zoom);
      return { ...v, x: inside(v.x, p.x, NOTE_W, width), y: inside(v.y, p.y, NOTE_H, height) };
    }, true);
  };
  const tidy = () => {
    const kept = savedPositions();
    for (const t of tasks) delete kept[t.task_id!];
    keepPositions(kept);
    setMoved(kept);
    setTimeout(() => latest.current.fit(READABLE_ZOOM, true), 0);
  };

  /**
   * An arrow from the note that is needed to the one that waits, leaving from the side that faces it.
   * `end` is where the arrow meets the waiting note: the line stops one dot-radius short of it so the
   * arrowhead touches the dot that sits there (the dot that disconnects the link).
   */
  const route = (a: Point, b: Point): { d: string; end: Point } => {
    const R = PORT / 2;
    if (b.x >= a.x + NOTE_W * 0.75) {
      const x1 = a.x + NOTE_W, y1 = a.y + NOTE_H / 2, x2 = b.x, y2 = b.y + NOTE_H / 2;
      const bend = Math.max(40, (x2 - x1) / 2);
      return { d: `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - R - bend} ${y2}, ${x2 - R} ${y2}`, end: { x: x2, y: y2 } };
    }
    if (b.x + NOTE_W * 0.75 <= a.x) {
      const x1 = a.x, y1 = a.y + NOTE_H / 2, x2 = b.x + NOTE_W, y2 = b.y + NOTE_H / 2;
      const bend = Math.max(40, (x1 - x2) / 2);
      return { d: `M ${x1} ${y1} C ${x1 - bend} ${y1}, ${x2 + R + bend} ${y2}, ${x2 + R} ${y2}`, end: { x: x2, y: y2 } };
    }
    const down = b.y >= a.y;
    const x1 = a.x + NOTE_W / 2, y1 = down ? a.y + NOTE_H : a.y, x2 = b.x + NOTE_W / 2, y2 = down ? b.y : b.y + NOTE_H;
    const bend = Math.max(30, Math.abs(y2 - y1) / 2) * (down ? 1 : -1);
    const ye = down ? y2 - R : y2 + R;
    return { d: `M ${x1} ${y1} C ${x1} ${y1 + bend}, ${x2} ${ye - bend}, ${x2} ${ye}`, end: { x: x2, y: y2 } };
  };
  const adrift = outOfSight(view, notes, boardSize());
  const percent = `${Math.round(view.zoom * 100)}%`;
  const curve = (a: Point, b: Point) => route(a, b).d;
  const size = tasks.reduce((s, t) => {
    const p = pos(t.task_id!);
    return { w: Math.max(s.w, p.x + NOTE_W + PAD), h: Math.max(s.h, p.y + NOTE_H + PAD) };
  }, { w: 600, h: 300 });

  return (
    <div ref={frame} className={`jam${large ? " jam--large" : ""}`} popover={large ? "manual" : undefined} role="group" aria-label="Dependency board">
      <div
        ref={board}
        className="jam__board"
        style={{ backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${22 * view.zoom * (view.zoom < 0.6 ? 2 : 1)}px ${22 * view.zoom * (view.zoom < 0.6 ? 2 : 1)}px` }}
        onPointerDownCapture={fingerDown}
        onPointerMoveCapture={fingerMove}
        onPointerUpCapture={fingerUp}
        onPointerCancelCapture={fingerUp}
        onPointerDown={(e) => down(e, "pan")}
        onPointerMove={move}
        onPointerUp={(e) => up(e)}
        onPointerCancel={() => up()}
      >
        <div className={`jam__canvas${glides ? " jam__canvas--glides" : ""}`} style={{ width: size.w, height: size.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
          <svg className="jam__wires" width={size.w} height={size.h} aria-hidden="true">
            <defs>
              <marker id="jam-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" className="jam__head" /></marker>
              <marker id="jam-arrow-idea" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" className="jam__head jam__head--idea" /></marker>
            </defs>
            {edges.filter((e) => !(wire?.cut === e.to && wire.from === e.from)).map((e) => (
              <g key={`${e.from}-${e.to}`} className="jam__link">
                {/* A wide invisible stroke makes the arrow easy to click: it opens the waiting task's links. */}
                <path d={curve(pos(e.from), pos(e.to))} className="jam__hit" onPointerDown={(ev) => ev.stopPropagation()} onClick={() => onLink(e.to)} />
                <path d={curve(pos(e.from), pos(e.to))} className={`jam__wire${e.done ? " jam__wire--done" : ""}`} markerEnd="url(#jam-arrow)" />
              </g>
            ))}
            {wire && (
              <path
                d={`M ${pos(wire.from).x + NOTE_W} ${pos(wire.from).y + NOTE_H / 2} L ${wire.to.x} ${wire.to.y}`}
                className="jam__wire jam__wire--draft"
                markerEnd="url(#jam-arrow)"
              />
            )}
            {ideas.map((s) => (
              <path key={s.proposalId} d={curve(pos(s.from), pos(s.to))} className="jam__wire jam__wire--idea" markerEnd="url(#jam-arrow-idea)" />
            ))}
          </svg>
          {tasks.map((t, i) => {
            const p = pos(t.task_id!);
            const status = t.status === "done" ? "done" : t.status === "blocked" || waiting.has(t.task_id) ? "waiting" : t.status;
            const owner = t.owner_id ? nameOf(t.owner_id) : null;
            return (
              <button
                key={t.task_id}
                data-task={t.task_id}
                className={`note note--${status}${wire?.over === t.task_id ? " note--target" : ""}`}
                style={{ left: p.x, top: p.y, width: NOTE_W, height: NOTE_H, ["--tilt" as string]: `${((i % 5) - 2) * 0.6}deg` }}
                onPointerDown={(e) => down(e, "note", t.task_id!)}
                onFocus={(e) => { if (!drag.current && e.currentTarget.matches(":focus-visible")) reveal(t.task_id!); }}
                title={t.title}
              >
                <span className="note__title">{t.title}</span>
                <span className="note__foot">
                  <span>{owner ?? "No owner"}</span>
                  <span>{status === "done" && <FontAwesomeIcon icon={faCircleCheck} className="note__done" />} {status === "waiting" ? "Waiting" : STATUS_NAMES[t.status] ?? t.status}</span>
                </span>
                <span className="sr-only">Change what it waits on</span>
              </button>
            );
          })}
          {onConnect && tasks.map((t) => {
            const p = pos(t.task_id!);
            return (
              // Pointer only: with the keyboard, the note itself opens the same links in a popup.
              <span
                key={`port-${t.task_id}`}
                className="jam__port"
                style={{ left: p.x + NOTE_W - PORT / 2, top: p.y + NOTE_H / 2 - PORT / 2 }}
                title={`Drag onto the task that waits on “${t.title}”`}
                aria-hidden="true"
                onPointerDown={(e) => down(e, "wire", t.task_id!)}
              />
            );
          })}
          {/* The other end of each arrow: a dot where it meets the waiting note. Pull it off into the open to disconnect. */}
          {onDisconnect && edges.map((e) => {
            const end = route(pos(e.from), pos(e.to)).end;
            // Kept in the page while pulled (it holds the pointer), only hidden: the draft line takes its place.
            const lifted = wire?.cut === e.to && wire.from === e.from;
            return (
              <span
                key={`end-${e.from}-${e.to}`}
                className={`jam__port jam__port--end${lifted ? " jam__port--lifted" : ""}`}
                data-end={`${e.from}>${e.to}`}
                style={{ left: end.x - PORT / 2, top: end.y - PORT / 2 }}
                title={`Drag away to stop “${titles.get(e.to)}” waiting on “${titles.get(e.from)}”`}
                aria-hidden="true"
                onPointerDown={(ev) => down(ev, "cut", e.from, e.to)}
              />
            );
          })}
        </div>
      </div>
      <div className="jam__tools" role="toolbar" aria-label="Board">
        <span className="jam__group">
          <button type="button" aria-label="Zoom out" title="Zoom out (Ctrl + wheel)" disabled={view.zoom <= MIN_ZOOM} onClick={() => zoomBy(1 / 1.25)}><FontAwesomeIcon icon={faMinus} /></button>
          <button type="button" className="jam__zoom" aria-label={`Zoom ${percent}, back to 100%`} title="Back to 100%" onClick={() => zoomBy(1 / view.zoom)}>{percent}</button>
          <button type="button" aria-label="Zoom in" title="Zoom in (Ctrl + wheel)" disabled={view.zoom >= MAX_ZOOM} onClick={() => zoomBy(1.25)}><FontAwesomeIcon icon={faPlus} /></button>
        </span>
        <span className="jam__group">
          <button type="button" className={adrift ? "jam__center jam__center--adrift" : "jam__center"} aria-label="Center" title="Bring every note back to the middle" onClick={() => fit(undefined, true)}><FontAwesomeIcon icon={faCrosshairs} /><span className="jam__word">Center</span></button>
          <button type="button" aria-label="Tidy up" title="Put the notes back in order" onClick={tidy}><FontAwesomeIcon icon={faBorderAll} /><span className="jam__word">Tidy up</span></button>
        </span>
        <span className="jam__group">
          <button type="button" aria-label={large ? "Close full view" : "Full view"} title={large ? "Close full view (Esc)" : "Use the whole window"} onClick={() => setLarge(!large)}><FontAwesomeIcon icon={large ? faDownLeftAndUpRightToCenter : faUpRightAndDownLeftFromCenter} /></button>
        </span>
      </div>
    </div>
  );
}
