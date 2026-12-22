// "Add a document", in the Library and in Project settings: a button and its
// popup. Files are dropped anywhere on the popup or chosen, and each one says
// how it went: a file that fails does not stop the others.
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useRef, useState, type DragEvent } from "react";
import { DOCUMENT_TYPES, fileSize, MAX_BYTES } from "../lib/documents";
import { faCheck, faPlus, faXmark } from "../lib/icons";
import { Dialog } from "./Dialog";
import { FileName, PageIcon } from "./Files";

type Upload = { id: number; file: File; state: "waiting" | "reading" | "added" | "failed"; problem?: string; /** Trying again cannot help. */ final?: boolean };

/** Why a file cannot be added, known before it is sent. */
function refusal(file: File): string | null {
  const ending = /\.[^.]+$/.exec(file.name)?.[0].toLowerCase() ?? "";
  if (!DOCUMENT_TYPES.split(",").includes(ending)) return "Cadence can't read this type of file.";
  return file.size > MAX_BYTES ? "The file is larger than 10 MB." : null;
}

const files = (n: number) => `${n} ${n === 1 ? "file" : "files"}`;

export function AddDocuments({ onAdd, look }: { onAdd: (file: File) => Promise<string | null>; look: "primary" | "soft" }) {
  const picker = useRef<HTMLInputElement>(null);
  const queue = useRef<Upload[]>([]);
  const running = useRef(false);
  const nextId = useRef(0);
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState(false);
  const [uploads, setUploads] = useState<Upload[]>([]);

  const added = uploads.filter((u) => u.state === "added").length;
  const failed = uploads.filter((u) => u.state === "failed").length;
  const left = uploads.length - added - failed;

  // Once nothing is moving, what went wrong comes first: in a long list it would be out of sight.
  const shown = left > 0 ? uploads : [...uploads].sort((a, b) => Number(b.state === "failed") - Number(a.state === "failed"));

  const change = (id: number, to: Partial<Upload>) => setUploads((all) => all.map((u) => (u.id === id ? { ...u, ...to } : u)));

  /** One file at a time, in order; it goes on when the popup is closed. */
  async function work() {
    if (running.current) return;
    running.current = true;
    for (let next = queue.current.shift(); next; next = queue.current.shift()) {
      change(next.id, { state: "reading" });
      const problem = await onAdd(next.file).catch(() => "The file was not added.");
      change(next.id, problem ? { state: "failed", problem } : { state: "added" });
    }
    running.current = false;
  }

  function take(chosen: File[]) {
    const fresh = chosen.map((file): Upload => {
      const problem = refusal(file);
      return { id: nextId.current++, file, ...(problem ? { state: "failed", problem, final: true } : { state: "waiting" }) };
    });
    setUploads((all) => [...all, ...fresh]);
    queue.current.push(...fresh.filter((u) => u.state === "waiting"));
    void work();
  }

  function again(upload: Upload) {
    change(upload.id, { state: "waiting", problem: undefined });
    queue.current.push(upload);
    void work();
  }

  function drop(id: number) {
    queue.current = queue.current.filter((u) => u.id !== id);
    setUploads((all) => all.filter((u) => u.id !== id));
  }

  /** What is finished has been seen: the next time the popup starts clean. */
  function close() {
    setOpen(false);
    setOver(false);
    setUploads((all) => all.filter((u) => u.state === "waiting" || u.state === "reading"));
  }

  const holdsFiles = (e: DragEvent) => e.dataTransfer.types.includes("Files");
  const summary = left > 0 ? `Adding ${files(left)}…` : [added && `${files(added)} added`, failed && `${files(failed)} not added`].filter(Boolean).join(", ");

  return (
    <div
      className="adddocs"
      onDragOver={(e) => { if (open && holdsFiles(e)) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(e) => { if (open && holdsFiles(e)) { e.preventDefault(); setOver(false); take([...e.dataTransfer.files]); } }}
    >
      <button type="button" className={`btn btn--${look} btn--small`} onClick={() => setOpen(true)}>
        <FontAwesomeIcon icon={faPlus} /> Add a document
      </button>
      {!open && summary && <span className="adddocs__aside" role="status">{summary}{left === 0 && failed > 0 && <button type="button" className="link-btn" onClick={() => setOpen(true)}>See why</button>}</span>}

      <Dialog open={open} title="Add documents" onClose={close}>
        <p className="muted small adddocs__lead">Shared with the whole group. Cadence reads them when it answers.</p>

        <button type="button" className={`adddocs__drop${uploads.length ? " adddocs__drop--slim" : ""}${over ? " adddocs__drop--over" : ""}`} onClick={() => picker.current?.click()}>
          <span className="adddocs__fan" aria-hidden="true"><PageIcon name="a.docx" /><PageIcon name="a.pdf" /><PageIcon name="a.xlsx" /></span>
          <span className="adddocs__words">
            <span className="adddocs__call"><span className="adddocs__mouse">{over ? "Drop to add" : <>Drop {uploads.length ? "more files" : "files"} here or <u>choose them</u></>}</span><span className="adddocs__touch">Choose {uploads.length ? "more files" : "files"}</span></span>
            <span className="adddocs__types">PDF, Word, PowerPoint, Excel or text, up to 10 MB each</span>
          </span>
        </button>
        <input ref={picker} data-testid="add-documents" className="sr-only" type="file" multiple accept={DOCUMENT_TYPES} tabIndex={-1} aria-hidden="true" onChange={(e) => { take([...(e.target.files ?? [])]); e.target.value = ""; }} />

        {uploads.length > 0 && (
          <ul className="adddocs__list" aria-label="Files to add" tabIndex={0}>
            {shown.map((u) => (
              <li key={u.id} className={`adddocs__file adddocs__file--${u.state}`}>
                <PageIcon name={u.file.name} />
                <span className="adddocs__about">
                  <FileName name={u.file.name} />
                  <span className="adddocs__meta">{{ waiting: "Waiting", reading: "Reading…", added: `Added, ${fileSize(u.file.size)}`, failed: u.problem }[u.state]}</span>
                </span>
                {u.state === "failed" && !u.final && <button type="button" className="btn btn--soft btn--small" aria-label={`Try again: ${u.file.name}`} onClick={() => again(u)}>Try again</button>}
                {u.state === "reading" && <span className="adddocs__spin" aria-hidden="true" />}
                {u.state === "added" && <span className="adddocs__done" aria-hidden="true"><FontAwesomeIcon icon={faCheck} /></span>}
                {(u.state === "waiting" || u.state === "failed") && <button type="button" className="icon-btn" aria-label={`Take ${u.file.name} off the list`} title="Take off the list" onClick={() => drop(u.id)}><FontAwesomeIcon icon={faXmark} /></button>}
              </li>
            ))}
          </ul>
        )}

        <div className="adddocs__foot">
          <span className="muted small" role="status">{summary}{left > 0 && " You can close this, they keep going."}</span>
          <button type="button" className={`btn btn--small ${added > 0 && left === 0 ? "btn--primary" : "btn--soft"}`} onClick={close}>{uploads.length === 0 ? "Cancel" : left > 0 ? "Close" : "Done"}</button>
        </div>
      </Dialog>
    </div>
  );
}
