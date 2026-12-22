// The Library (left rail, 22/12): every document of the project, newest first,
// six at a time, narrowed by the day it was added. A card opens the original
// file, or saves it on the computer; a document that came without one (the
// project's description, or anything shared before files were kept) has only
// its text, and its card says so.
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useRef, useState } from "react";
import { bookshelf } from "../lib/bookshelf";
import { DOCUMENT_TYPES, fileKind, opensInTab } from "../lib/documents";
import { faCalendarDays, faChevronLeft, faChevronRight, faDownload, faPlus, faTrashCan, faXmark } from "../lib/icons";
import type { Person, ProjectDocument } from "../lib/types";
import { clock, dayKey, dayLabel, fullDate } from "../lib/when";
import { initials } from "./Chat";
import { FileName, PageIcon } from "./Files";
import { dotFor } from "./space";
import { useDocumentActions } from "./useDocumentActions";

export const PER_PAGE = 6;

const SPANS = [
  { days: 0, label: "Any time" },
  { days: 1, label: "Today" },
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
];

/** What the date filter is set to: the last `days` calendar days (0: all of them), or one `day`. */
type DateFilter = { days: number; day: string };

/** The documents the filter lets through, newest first. Days are the reader's own. */
export function shelf(documents: ProjectDocument[], { days, day }: DateFilter, now: number): ProjectDocument[] {
  const today = new Date(now);
  const first = dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - days + 1).getTime() / 1000);
  return documents
    .filter((d) => (day ? dayKey(d.added_at) === day : days === 0 || dayKey(d.added_at) >= first))
    .sort((a, b) => b.added_at - a.added_at);
}

/**
 * The first lines of the document on a sheet of paper; an older server does
 * not send them, and the page with the letters of its type stands there.
 */
function Cover({ name, opening }: { name: string; opening?: string }) {
  const { family } = fileKind(name);
  const lines = (opening ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
  return (
    <div className={`book__cover book__cover--${family}`} aria-hidden="true">
      {lines.length === 0 ? <PageIcon name={name} /> : (
        <div className="book__sheet">{lines.map((line, n) => <p key={n}>{line}</p>)}</div>
      )}
    </div>
  );
}

/** "Ada" with the colour the chat gives her; nothing when nobody in the group added it. */
function AddedBy({ id, members }: { id: ProjectDocument["added_by"]; members: Person[] }) {
  const person = members.find((m) => m.id === id);
  if (!person) return null;
  return (
    <span className="book__who">
      <span className="avatar avatar--tiny" style={{ background: dotFor(person.id, members) }} aria-hidden="true">{initials(person.name)}</span>
      <span>{person.name}</span>
    </span>
  );
}

type Props = {
  documents: ProjectDocument[];
  members: Person[];
  onAdd: (file: File) => Promise<string | null>;
  onRemove: (id: string) => Promise<string | null>;
  /** Open the original in a new tab or save it; it rejects with what to tell the member. */
  onFile: (document: ProjectDocument, how: "open" | "save") => Promise<void>;
};

export function LibraryPage({ documents, members, onAdd, onRemove, onFile }: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const calendar = useRef<HTMLInputElement>(null);
  const { busy, error, confirming, setConfirming, add, remove } = useDocumentActions(onAdd, onRemove);
  const [filter, setFilter] = useState<DateFilter>({ days: 0, day: "" });
  const [page, setPage] = useState(0);
  const [fetching, setFetching] = useState<string | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const now = Date.now();
  const found = shelf(documents, filter, now);
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const current = Math.min(page, pages - 1); // a removal can empty the last page
  const shown = found.slice(current * PER_PAGE, (current + 1) * PER_PAGE);

  const narrow = (next: DateFilter) => {
    setFilter(next);
    setPage(0);
    setConfirming(null);
  };
  const turn = (to: number) => {
    setPage(to);
    setConfirming(null);
  };

  async function give(d: ProjectDocument, how: "open" | "save") {
    setTrouble(null);
    setFetching(d.document_id);
    try {
      await onFile(d, how);
    } catch (problem) {
      setTrouble(`${d.name}: ${problem instanceof Error ? problem.message : "The file could not be opened."}`);
    }
    setFetching(null);
  }

  return (
    <section className="page library" aria-label="Library">
      <header className="page__head">
        <p className="muted">Every document of the group, in one place. Cadence reads them when it answers.</p>
        <button type="button" className="btn btn--primary btn--small" disabled={busy !== null} onClick={() => picker.current?.click()}>
          <FontAwesomeIcon icon={faPlus} /> Add a document
        </button>
        <input ref={picker} data-testid="library-files" className="sr-only" type="file" multiple accept={DOCUMENT_TYPES} tabIndex={-1} aria-hidden="true" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
      </header>

      {documents.length > 0 && (
        <div className="library__filters" role="group" aria-label="Filter by date added">
          {SPANS.map(({ days, label }) => (
            <button key={days} type="button" className="chip" aria-pressed={!filter.day && filter.days === days} onClick={() => narrow({ days, day: "" })}>{label}</button>
          ))}
          <span className="library__day">
            <button type="button" className="chip" aria-pressed={filter.day !== ""} onClick={() => calendar.current?.showPicker()}>
              <FontAwesomeIcon icon={faCalendarDays} aria-hidden="true" /> {filter.day ? dayLabel(new Date(`${filter.day}T12:00`).getTime() / 1000, now) : "Pick a day"}
            </button>
            <input ref={calendar} type="date" aria-label="Added on this day" tabIndex={-1} max={dayKey(now / 1000)} value={filter.day} onChange={(e) => narrow({ days: 0, day: e.target.value })} />
            {filter.day && <button type="button" className="icon-btn" aria-label="Clear the day" title="Clear the day" onClick={() => narrow({ days: 0, day: "" })}><FontAwesomeIcon icon={faXmark} /></button>}
          </span>
          <span className="library__count" role="status">{found.length} {found.length === 1 ? "document" : "documents"}</span>
        </div>
      )}

      {busy && <p className="muted small" role="status">{busy}</p>}
      {(error || trouble) && <p className="form__error" role="alert">{error || trouble}</p>}

      {documents.length === 0 ? (
        <div className="library__empty">
          <FontAwesomeIcon icon={bookshelf} aria-hidden="true" />
          <h3>The shelf is empty</h3>
          <p className="muted">Share a file in the chat or add one here. It stays in the library for the whole group.</p>
        </div>
      ) : shown.length === 0 ? (
        <div className="library__empty">
          <FontAwesomeIcon icon={bookshelf} aria-hidden="true" />
          <h3>No documents from these dates</h3>
          <button type="button" className="btn btn--soft btn--small" onClick={() => narrow({ days: 0, day: "" })}>Show all documents</button>
        </div>
      ) : (
        <ul className="library__grid" aria-label="Documents">
          {shown.map((d) => (
            <li key={d.document_id} className="book" aria-busy={fetching === d.document_id}>
              {/* The button lies over the cover: the words on the sheet are a picture of the file, not its name. */}
              <div className="book__front">
                <Cover name={d.name} opening={d.opening} />
                {d.file && <button type="button" className="book__open" aria-label={`${opensInTab(d.name) ? "Open" : "Download"} ${d.name}`} title={opensInTab(d.name) ? "Open in a new tab" : "Download"} disabled={fetching !== null} onClick={() => void give(d, "open")} />}
              </div>
              {confirming === d.document_id ? (
                <div className="book__confirm">
                  <span>Remove it for everyone?</span>
                  <button type="button" autoFocus className="btn btn--soft btn--small" onClick={() => setConfirming(null)}>Keep</button>
                  <button type="button" className="btn btn--danger btn--small" disabled={busy !== null} onClick={() => void remove(d.document_id)}>Remove</button>
                </div>
              ) : (
                <div className="book__about">
                  <span className="book__name">
                    <span className={`book__type book__type--${fileKind(d.name).family}`} aria-hidden="true">{fileKind(d.name).letters}</span>
                    <FileName name={d.name} />
                  </span>
                  <span className="book__facts">
                    <AddedBy id={d.added_by} members={members} />
                    {!d.file && <span className="book__only" title="Shared without a file, or before files were kept">Text only</span>}
                    <time dateTime={new Date(d.added_at * 1000).toISOString()} title={fullDate(d.added_at)}>{dayLabel(d.added_at, now)}{dayKey(d.added_at) === dayKey(now / 1000) && `, ${clock(d.added_at)}`}</time>
                  </span>
                  <span className="book__tools">
                    {d.file && opensInTab(d.name) && <button type="button" className="icon-btn" aria-label={`Download ${d.name}`} title="Download" disabled={fetching !== null} onClick={() => void give(d, "save")}><FontAwesomeIcon icon={faDownload} /></button>}
                    <button type="button" className="icon-btn book__remove" aria-label={`Remove ${d.name}`} title="Remove" onClick={() => setConfirming(d.document_id)}><FontAwesomeIcon icon={faTrashCan} /></button>
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav className="pager library__pager" aria-label="Pages of documents">
          <button type="button" className="btn btn--soft btn--round" onClick={() => turn(current - 1)} disabled={current === 0} aria-label="Previous page"><FontAwesomeIcon icon={faChevronLeft} /></button>
          <span className="pager__where" aria-live="polite">Page {current + 1} of {pages}</span>
          <button type="button" className="btn btn--soft btn--round" onClick={() => turn(current + 1)} disabled={current >= pages - 1} aria-label="Next page"><FontAwesomeIcon icon={faChevronRight} /></button>
        </nav>
      )}
    </section>
  );
}
