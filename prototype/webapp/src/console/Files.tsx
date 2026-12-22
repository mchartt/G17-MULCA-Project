import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useRef } from "react";
import { fileKind, fileSize, type ReadFile } from "../lib/documents";
import { faCheck, faXmark } from "../lib/icons";

/** A sheet of paper with a folded corner, in the colour of the file's family, its ending written on it. */
export function PageIcon({ name }: { name: string }) {
  const { family, letters } = fileKind(name);
  return (
    <svg className={`page-icon page-icon--${family}`} viewBox="0 0 36 44" aria-hidden="true">
      <path d="M6 1.5h16.5L34.5 13.5V38a4.5 4.5 0 0 1-4.5 4.5H6A4.5 4.5 0 0 1 1.5 38V6A4.5 4.5 0 0 1 6 1.5Z" fill="currentColor" fillOpacity=".1" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M22.5 1.5V10a3.5 3.5 0 0 0 3.5 3.5h8.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="4.5" y="23" width="27" height="13" rx="2.5" fill="currentColor" />
      <text x="18" y="32.6">{letters}</text>
    </svg>
  );
}

/** One line; a long name loses its middle, never its ending ("Verbale della riun…ne.docx"). */
export function FileName({ name }: { name: string }) {
  const tail = name.length > 16 ? 9 : 0;
  return (
    <span className="file-name" title={name}>
      <span>{tail ? name.slice(0, -tail) : name}</span>
      {tail > 0 && <span>{name.slice(-tail)}</span>}
    </span>
  );
}

/** A file waiting in the composer: its page or its picture, its name and size. No `read` yet: still being read. */
export function FileTile({ name, size, read, onRemove }: { name: string; size: number; read?: ReadFile; onRemove: () => void }) {
  const picture = read?.pictures?.[0];
  return (
    <li className={`waiting${read ? "" : " waiting--reading"}`}>
      <div className="waiting__face">{picture ? <img src={picture} alt="" /> : <PageIcon name={name} />}</div>
      <div className="waiting__about">
        <FileName name={name} />
        <span className="waiting__meta">{!read ? "Reading…" : read.truncated ? "First part only" : fileSize(size)}</span>
      </div>
      <button type="button" className="icon-btn" aria-label={`Remove ${name}`} title="Remove" onClick={onRemove}><FontAwesomeIcon icon={faXmark} /></button>
    </li>
  );
}

/**
 * The files of a message in the chat. A photo is there only while the chat is
 * open (later it is in the Library); a document says when its text is among the project's.
 */
export function SharedFiles({ names, previews = {}, kept }: { names: string[]; previews?: Record<string, string>; kept: string[] }) {
  return (
    <ul className="files" aria-label="Files">
      {names.map((name, n) => (
        <li key={`${n}-${name}`}>
          {previews[name] ? <Photo name={name} src={previews[name]} /> : (
            <div className="file">
              <PageIcon name={name} />
              <span className="file__about">
                <FileName name={name} />
                <span className="file__meta">
                  {kept.includes(name) ? <><FontAwesomeIcon icon={faCheck} aria-hidden="true" />In the project's documents</> : fileKind(name).label}
                </span>
              </span>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Photo({ name, src }: { name: string; src: string }) {
  const large = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="photo" aria-label={`Open ${name}`} onClick={() => large.current?.showModal()}><img src={src} alt={name} /></button>
      <dialog ref={large} className="lightbox" aria-label={name} onClick={(e) => e.target === e.currentTarget && large.current?.close()}>
        <div className="lightbox__bar">
          <FileName name={name} />
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => large.current?.close()}><FontAwesomeIcon icon={faXmark} /></button>
        </div>
        <img src={src} alt={name} />
      </dialog>
    </>
  );
}
