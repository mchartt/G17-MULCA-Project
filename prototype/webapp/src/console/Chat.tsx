import { Formula, InlineText } from "./Formula";
import { parseAgentText, type Inline, type WebSource } from "../lib/agentText";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent, type KeyboardEvent } from "react";
import { CHAT_TYPES, MAX_CHAT_FILES, splitFiles, type ReadFile } from "../lib/documents";
import { faCompass, faPaperclip, faPaperPlane } from "../lib/icons";
import type { Answer, Click, Person } from "../lib/types";
import { clock, dayKey, dayLabel, fullDate } from "../lib/when";
import { mentionParts, parseSlash, suggest } from "../lib/slash";
import { FileTile, SharedFiles } from "./Files";
import { finishedLongAgo } from "./plan";
import { ProposalCard } from "./ProposalCard";
import { useNow } from "./useNow";
import { WebSources } from "./WebSources";
import { dotFor, nameOf, type Space } from "./space";

// "discord_voice": a line said in the Discord voice call, transcribed by MUCA-Server.
const CHANNEL_NAMES: Record<string, string> = { web: "Web", discord: "Discord", discord_voice: "Discord voice", slack: "Slack", calendar: "Calendar" };

type Props = {
  space: Space;
  onSay: (text: string, files?: ReadFile[]) => void;
  /** Read a file the member attaches (the file is kept only if it becomes a document). */
  onRead: (file: File) => Promise<ReadFile>;
  /** A line that starts with "/": run it, never send it to the group. */
  onCommand: (text: string) => void;
  onAnswer: (proposalId: string, click: Click) => Promise<Answer>;
  disabled: boolean;
};

export function Chat({ space, onSay, onRead, onCommand, onAnswer, disabled }: Props) {
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  // Files attached to the message being written: Cadence reads them against the plan.
  const picker = useRef<HTMLInputElement>(null);
  const [tray, setTray] = useState<{ id: number; name: string; size: number; read?: ReadFile }[]>([]);
  const nextTile = useRef(0);
  const files = tray.flatMap((t) => (t.read ? [t.read] : []));
  const reading = tray.length - files.length;
  const [refused, setRefused] = useState("");
  const [dropping, setDropping] = useState(false);
  // Commands after "/", Cadence and the teammates after "@", offered while typing.
  const teammates = space.members.filter((m) => m.id !== space.me?.id).map((m) => m.name);
  const hints = suggest(draft, teammates);
  // Which suggestion Enter or Tab takes: moved with the arrow keys.
  const [picked, setPicked] = useState(0);
  const pick = hints[Math.min(picked, hints.length - 1)];
  const end = useRef<HTMLDivElement>(null);
  // A card about a task finished more than an hour ago leaves the chat (the Tasks page keeps the task).
  const now = useNow();
  const finished = new Set((space.state?.tasks ?? []).filter((t) => t.task_id && finishedLongAgo(t, now)).map((t) => t.task_id!));
  const aboutOldDoneTask = (p: { payload: Record<string, unknown> }) => {
    const id = p.payload?.task_id;
    return typeof id === "string" && finished.has(id);
  };
  const shown = space.timeline.filter((t) => t.kind === "message" || (space.proposals[t.id] && !aboutOldDoneTask(space.proposals[t.id])));
  const ready = !disabled && !reading && (draft.trim() !== "" || files.length > 0);
  // The box is one line and grows with what is typed (up to its max-height in the CSS).
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [draft]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [space.timeline]);

  function send(e?: FormEvent) {
    e?.preventDefault();
    if (!ready) return;
    if (files.length) onSay(draft, files);
    else if (parseSlash(draft)) onCommand(draft);
    else onSay(draft);
    setDraft("");
    setTray([]);
    setRefused("");
  }

  async function attach(chosen: File[]) {
    if (!chosen.length || disabled) return;
    setRefused("");
    const room = Math.max(0, MAX_CHAT_FILES - tray.length);
    if (chosen.length > room) setRefused(`Up to ${MAX_CHAT_FILES} files in one message.`);
    const taken = chosen.slice(0, room).map((file) => ({ file, id: nextTile.current++ }));
    setTray((now) => [...now, ...taken.map(({ file, id }) => ({ id, name: file.name, size: file.size }))]);
    await Promise.all(
      taken.map(async ({ file, id }) => {
        try {
          const read = await onRead(file);
          setTray((now) => now.map((t) => (t.id === id ? { ...t, read } : t)));
        } catch (error) {
          setRefused(`${file.name}: ${error instanceof Error ? error.message : "the file could not be read."}`);
          setTray((now) => now.filter((t) => t.id !== id));
        }
      }),
    );
    input.current?.focus();
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDropping(false);
    void attach([...e.dataTransfer.files]);
  }

  function onPaste(e: ClipboardEvent) {
    // Text copied from Word can carry a picture of itself: with text, paste the text.
    if (!e.clipboardData.files.length || e.clipboardData.getData("text")) return;
    e.preventDefault();
    void attach([...e.clipboardData.files]);
  }

  function fill(text: string) {
    setDraft(text);
    setPicked(0);
    input.current?.focus();
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (pick && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      setPicked((Math.min(picked, hints.length - 1) + (e.key === "ArrowDown" ? 1 : hints.length - 1)) % hints.length);
      return;
    }
    // Tab always completes. Enter completes only a word still being typed
    // ("/che", "@mat"); a finished command ("/checkin") is sent as it is.
    if (pick && (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey && pick.fill.trim() !== draft.trim()))) {
      e.preventDefault();
      fill(pick.fill);
      return;
    }
    if (e.key === "Escape" && pick) {
      setDraft("");
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <section
      className="chat"
      aria-label="Group chat"
      data-tour="chat"
      onDragOver={(e) => { if (!disabled && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDropping(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false); }}
      onDrop={onDrop}
    >
      {dropping && (
        <div className="dropzone" aria-hidden="true">
          <p><FontAwesomeIcon icon={faPaperclip} /> Drop to attach</p>
          <span>PDF, Word, PowerPoint, Excel, text or images, up to {MAX_CHAT_FILES}</span>
        </div>
      )}
      <div className="chat__log" role="log" aria-live="polite" aria-relevant="additions" aria-label="Messages" tabIndex={0}>
        {space.timeline.length === 0 && (
          <div className="chat__empty">
            <span className="chat__empty-mark" aria-hidden="true"><FontAwesomeIcon icon={faCompass} /></span>
            <p className="chat__empty-title">Say hello to your group.</p>
            <p>Talk normally. Cadence reads along and steps in only when it notices a coordination gap: no owner, a blocker, a decision going in circles. Nothing changes until one of you clicks.</p>
            <p className="muted small">To ask Cadence directly, start with <code>@coordinator</code>. Type <code>/</code> to see the commands.</p>
          </div>
        )}
        {shown.map((item, n) => {
          const row = item.kind === "proposal" ? (
            <ProposalCard
              proposal={space.proposals[item.id]}
              agentName={space.agentName}
              language={space.state?.language ?? ""}
              memberName={(id) => nameOf(id, space) ?? "a member"}
              onAnswer={(click) => onAnswer(item.id, click)}
            />
          ) : (
            <Message space={space} author={item.message.author} text={item.message.text} channel={item.message.channel} ts={item.message.ts} previews={item.message.previews} mine={item.message.author?.id === space.me?.id} />
          );
          const day = startsDay(shown, n);
          return (
            <Fragment key={item.kind === "proposal" ? `p-${item.id}` : item.message.id}>
              {day !== null && <p className="chat__day"><time dateTime={dayKey(day)}>{dayLabel(day, now)}</time></p>}
              {row}
            </Fragment>
          );
        })}
        <div ref={end} />
      </div>
      {/* Outside the log: announced once as a status, not again as a new log line. */}
      {(space.searching || space.thinking) && <Thinking key={space.searching ? "web" : "plan"} name={space.agentName} searching={space.searching} />}
      {hints.length > 0 && (
        <ul className="hints" aria-label="Suggestions">
          {hints.map((h) => (
            <li key={h.label} className={h === pick ? "hints__picked" : undefined}>
              <button type="button" onClick={() => fill(h.fill)}>
                <code>{h.label}</code> <span className="muted">{h.about}</span>
                {h === pick && <kbd>Enter</kbd>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="composer"
        onSubmit={send}
        data-tour="composer"
      >
        {(tray.length > 0 || refused) && (
          <div className="tray">
            {tray.length > 0 && (
              <ul className="tray__files" aria-label="Attached files">
                {tray.map((t) => <FileTile key={t.id} name={t.name} size={t.size} read={t.read} onRemove={() => setTray(tray.filter((o) => o.id !== t.id))} />)}
              </ul>
            )}
            <p className={refused ? "tray__refused" : "tray__note"} role="status">
              {refused || (reading > 0 ? "Reading the file…" : "Cadence reads it when you send it. If it is about the project, the group finds it in the Library.")}
            </p>
          </div>
        )}
        <input ref={picker} className="sr-only" type="file" multiple accept={CHAT_TYPES} tabIndex={-1} aria-hidden="true" data-testid="chat-files" onChange={(e) => { void attach([...(e.target.files ?? [])]); e.target.value = ""; }} />
        <button type="button" className="icon-btn composer__attach" title="Attach files (PDF, Word, PowerPoint, Excel, text, images)" disabled={disabled || tray.length >= MAX_CHAT_FILES} onClick={() => picker.current?.click()}>
          <FontAwesomeIcon icon={faPaperclip} /><span className="sr-only">Attach files</span>
        </button>
        <label htmlFor="composer-input" className="sr-only">Message to the group</label>
        <textarea
          id="composer-input"
          ref={input}
          rows={1}
          value={draft}
          onChange={(e) => { setDraft(e.target.value); setPicked(0); }}
          onKeyDown={onKey}
          onPaste={onPaste}
          placeholder={disabled ? "Reconnecting…" : "Message the group"}
          disabled={disabled}
        />
        <button className="btn btn--primary btn--round" type="submit" aria-label="Send" disabled={!ready}><FontAwesomeIcon icon={faPaperPlane} /></button>
      </form>
    </section>
  );
}

/** A few ways of saying "working on it", one picked per answer so it does not read like a loop. */
export const THINKING_LINES = ["{name} is thinking…", "{name} is cooking…", "Let me see…", "{name} is looking at the plan…"];

/** Feedback while Cadence prepares an answer: three dots and a short line, in dark gray. */
export function Thinking({ name, searching = false }: { name: string; searching?: boolean }) {
  const [line] = useState(() => searching ? `${name} is searching the web…` : THINKING_LINES[Math.floor(Math.random() * THINKING_LINES.length)]!.replace("{name}", name));
  return (
    <div className="thinking" role="status" data-testid="thinking">
      <span className="thinking__dots" aria-hidden="true"><span /><span /><span /></span>
      <span className="thinking__text">{line}</span>
    </div>
  );
}

/** When this message is the first of its day, its time (the date goes above it); else null. */
function startsDay(timeline: Space["timeline"], n: number): number | null {
  const at = (item: Space["timeline"][number]) => (item.kind === "message" ? item.message.ts : item.ts);
  const ts = at(timeline[n]!);
  if (!ts) return null; // a card that has just arrived: today, under what was said today
  for (let i = n - 1; i >= 0; i--) {
    const before = at(timeline[i]!);
    if (before) return dayKey(before) === dayKey(ts) ? null : ts;
  }
  return ts;
}

/** The time a message was sent; the whole date on hover. */
function Sent({ ts }: { ts?: number }) {
  return ts ? <time className="msg__time" dateTime={new Date(ts * 1000).toISOString()} title={fullDate(ts)}>{clock(ts)}</time> : null;
}

/** One chat bubble; also used by the preview screens (src/preview/). */
export function Message({ space, author, text, channel, previews, mine, ts }: { space: Space; author: Person | null; text: string; channel: string; previews?: Record<string, string>; mine: boolean; ts?: number }) {
  if (!author) {
    return (
      <div className="msg msg--agent">
        <span className="avatar avatar--agent" aria-hidden="true"><FontAwesomeIcon icon={faCompass} /></span>
        <div className="bubble">
          <p className="msg__who"><span className="msg__agent-label">{space.agentName}</span><span className="tag">Coordinator</span><Sent ts={ts} /></p>
          {text ? <AgentReply text={text} /> : <p className="msg__text">…</p>}
        </div>
      </div>
    );
  }
  const { words, files } = splitFiles(text);
  return (
    <div className={`msg${mine ? " msg--mine" : ""}`}>
      <span className="avatar" style={{ background: dotFor(author.id, space.members) }} aria-hidden="true">{initials(author.name)}</span>
      <div className="bubble">
        <p className="msg__who">
          {mine ? "You" : author.name}
          {channel !== "web" && <span className="tag">{CHANNEL_NAMES[channel] ?? channel}</span>}
          <Sent ts={ts} />
        </p>
        {(words || !files.length) && <p className="msg__text">{withMentions(words, space.members.map((m) => m.name))}</p>}
        {files.length > 0 && <SharedFiles names={files} previews={previews} kept={(space.state?.documents ?? []).map((d) => d.name)} />}
      </div>
    </div>
  );
}

/** Cadence's reply: paragraphs, lists and bold read from plain text (never HTML), then its sources apart. */
export function AgentReply({ text }: { text: string }) {
  const { blocks, sources, web } = parseAgentText(text);
  const words = (t: string) => (web ? cited(t, web.sources) : t);
  const show = (parts: Inline[]) => <InlineText parts={parts} words={words} />;
  return (
    <div className="msg__text msg__text--agent">
      {web?.why && <p className="msg__why">{web.why}</p>}
      {blocks.map((block, n) => {
        switch (block.kind) {
          case "list": {
            const items = block.items.map((item, i) => <li key={i}>{show(item)}</li>);
            return block.start === undefined
              ? <ul key={n} className="msg__list">{items}</ul>
              : <ol key={n} className="msg__list" start={block.start}>{items}</ol>;
          }
          case "table":
            return (
              // Focusable, so the keyboard can scroll a table wider than the bubble.
              <div key={n} className="msg__table" role="region" aria-label="Table" tabIndex={0}>
                <table>
                  <thead><tr>{block.head.map((cell, i) => <th key={i} scope="col" data-numeric={block.numeric[i] || undefined}>{show(cell)}</th>)}</tr></thead>
                  <tbody>
                    {block.rows.map((row, r) => (
                      <tr key={r}>{row.map((cell, i) => <td key={i} data-numeric={block.numeric[i] || undefined}>{show(cell)}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "heading":
            return <p key={n} className="msg__heading" role="heading" aria-level={4}>{show(block.parts)}</p>;
          case "code":
            return <pre key={n} className="msg__pre" tabIndex={0}><code>{block.text}</code></pre>;
          case "math":
            return <Formula key={n} latex={block.text} display />;
          default:
            return <p key={n}>{show(block.parts)}</p>;
        }
      })}
      {sources && (
        <p className="msg__sources">
          <span className="msg__sources-label">{sources.label}:</span> {sources.text}
        </p>
      )}
      {web && <WebSources label={web.label} sources={web.sources} />}
    </div>
  );
}

/** "[1]" in an answer found on the web, as a small link to that source. */
function cited(text: string, sources: WebSource[]) {
  return text.split(/\s*\[(\d)\]/g).map((piece, i) => {
    if (i % 2 === 0) return piece;
    const source = sources.find((s) => s.n === Number(piece));
    if (!source) return ` [${piece}]`;
    return (
      <a key={i} className="cite" href={source.url} target="_blank" rel="noopener noreferrer" aria-label={`${piece}: ${source.title}`}>
        {piece}
      </a>
    );
  });
}

/** The message with @coordinator and every @Teammate shown as a tag, so the group sees who was addressed. */
function withMentions(text: string, people: string[]) {
  return mentionParts(text, people).map((part, n) => (part.mention ? <span key={n} className="mention">{part.text}</span> : part.text));
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}
