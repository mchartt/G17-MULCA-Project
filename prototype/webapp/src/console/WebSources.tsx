import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { createContext, useContext, useEffect, useId, useRef } from "react";
import type { WebSource } from "../lib/agentText";
import { faArrowUpRightFromSquare, faChevronRight, faGlobe, faXmark } from "../lib/icons";

const PAGE = { target: "_blank", rel: "noopener noreferrer" };
// The interface is in English; this list belongs to an answer, so it speaks the answer's language.
const WORDS = {
  it: { about: "Cosa conferma ogni pagina", close: "Chiudi" },
  en: { about: "What each page backs up", close: "Close" },
};

/** The pages of one answer, shown in the panel at the right of the chat. `id`: the button that opened it. */
export type OpenSources = { id: string; label: string; sources: WebSource[] };
/** Which answer's pages are open, and how a bubble asks to open or close its own. */
export const SourcesContext = createContext<{ openId: string | null; toggle: (pages: OpenSources) => void }>({ openId: null, toggle: () => {} });

/**
 * The pages an answer rests on, always one line in the chat: a link when there is
 * one page, else a button that opens the list in the panel at the right.
 */
export function WebSources({ label, sources }: { label: string; sources: WebSource[] }) {
  const id = useId();
  const { openId, toggle } = useContext(SourcesContext);
  const only = sources.length === 1 ? sources[0]! : null;
  if (only) {
    return (
      <a className="websources" href={only.url} {...PAGE}>
        <FontAwesomeIcon icon={faGlobe} aria-hidden="true" />
        <span className="sr-only">{label}: </span>
        <span className="websources__title">{only.title}</span>
        <span className="websources__host">{only.host}</span>
      </a>
    );
  }
  return (
    <button type="button" id={id} className="websources" aria-expanded={openId === id} aria-controls="sources" onClick={() => toggle({ id, label, sources })}>
      <FontAwesomeIcon icon={faGlobe} aria-hidden="true" />
      <span className="websources__title">{sources.length} {label.toLowerCase()}</span>
      <FontAwesomeIcon className="websources__more" icon={faChevronRight} aria-hidden="true" />
    </button>
  );
}

/**
 * The list itself: a column beside the chat, in the place of Quick access, so it
 * covers no message however long it is; on a phone, a sheet from the bottom.
 * It scrolls inside. Same frame as QuickPanel (.quick in experience.css).
 */
export function SourcesPanel({ pages, onClose }: { pages: OpenSources; onClose: () => void }) {
  const words = pages.label === "Fonti web" ? WORDS.it : WORDS.en;
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus({ preventScroll: true }), [pages.id]);
  return (
    <aside id="sources" className="quick webpages" aria-labelledby="sources-title" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="quick__head webpages__head">
        <div>
          <h2 id="sources-title">{pages.label}</h2>
          <p>{words.about}</p>
        </div>
        <button ref={close} className="icon-btn quick__close" aria-label={words.close} title={words.close} onClick={onClose}><FontAwesomeIcon icon={faXmark} /></button>
      </div>
      <ol>
        {pages.sources.map((s) => (
          <li key={s.n}>
            <a href={s.url} {...PAGE}>
              <span className="webpages__n" aria-hidden="true">{s.n}</span>
              <span className="webpages__title">{s.title}</span>
              <FontAwesomeIcon className="webpages__out" icon={faArrowUpRightFromSquare} aria-hidden="true" />
              {s.claim && <span className="webpages__claim">{s.claim}</span>}
              <span className="webpages__host">{s.host}{s.date && `, ${s.date}`}</span>
            </a>
          </li>
        ))}
      </ol>
    </aside>
  );
}
