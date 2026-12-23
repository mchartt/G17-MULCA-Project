import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { faCircleCheck, faCircleExclamation, faCompass, faXmark } from "../lib/icons";

/** Long enough to read a line; paused while the pointer or the focus is on it. */
const SHOW_MS = 7000;
/** "Reading…" stays until its answer replaces it; this only ends one that never came. */
const WORKING_MS = 90_000;
const LEAVE_MS = 160;
const LONG = 110;

/** What a notice says: Cadence is at work, something was saved, something went wrong, or an answer. */
export type NoticeKind = "working" | "done" | "problem" | "answer";
export interface Notice { text: string; kind: NoticeKind }

const ICONS = { done: faCircleCheck, problem: faCircleExclamation, answer: faCompass };

/**
 * Cadence's short answers to an action ("Task added", "Dependency saved"):
 * a toast in the page's bar, never a banner that pushes the page down. It is one
 * line; a longer answer has "Read all" behind it and never grows past a third of the screen.
 * Rendered with a new key for each message, so it starts closed and with its full time.
 */
export function Toast({ text, kind, onClose }: Notice & { onClose: () => void }) {
  const [open, setOpen] = useState(false);
  const [held, setHeld] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const close = useRef(onClose);
  close.current = onClose;
  const exit = useRef<ReturnType<typeof setTimeout>>(undefined);

  const leave = useCallback(() => {
    setLeaving(true);
    clearTimeout(exit.current);
    exit.current = setTimeout(() => close.current(), LEAVE_MS);
  }, []);
  // A newer message may take its place while it fades: that one must not be closed.
  useEffect(() => () => clearTimeout(exit.current), []);

  useEffect(() => {
    if (held || open) return;
    const timer = setTimeout(leave, kind === "working" ? WORKING_MS : SHOW_MS);
    return () => clearTimeout(timer);
  }, [text, kind, held, open, leave]);

  const line = useRef<HTMLParagraphElement>(null);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const p = line.current;
    if (p && p.scrollHeight > p.clientHeight + 1) setCut(true);
  }, []);
  const long = cut || text.length > LONG || text.includes("\n");
  return (
    <div
      className={`toast toast--${kind}${open ? " toast--open" : ""}${leaving ? " toast--leaving" : ""}`}
      role="status"
      aria-live="polite"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <span className="toast__icon" aria-hidden="true">
        {kind === "working" ? <span className="toast__spin" /> : <FontAwesomeIcon icon={ICONS[kind]} />}
      </span>
      <p ref={line} className="toast__text">{text}</p>
      <div className="toast__actions">
        {long && (
          <button type="button" className="link-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Show less" : "Read all"}
          </button>
        )}
        <button type="button" className="icon-btn toast__close" aria-label="Dismiss" onClick={leave}>
          <FontAwesomeIcon icon={faXmark} />
        </button>
      </div>
    </div>
  );
}
