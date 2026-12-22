// The text of a document a member uploads (PDF, Word, PowerPoint, Excel, text), read
// by the web adapter (POST /api/extract). The file waits there, and is kept only if it
// becomes one of the project's documents (GET /api/documents/<id>/file).
import { ADAPTER_URL, ApiError } from "./api";

export const DOCUMENT_TYPES = ".pdf,.docx,.pptx,.xlsx,.csv,.txt,.md";
/** In the chat also photos and screenshots: Cadence looks at them. */
export const CHAT_TYPES = `${DOCUMENT_TYPES},.png,.jpg,.jpeg,.webp,.gif`;
/** Files in one chat message: the adapter refuses more (web/app.py). */
export const MAX_CHAT_FILES = 3;
/** A file read by the adapter, ready to go with a message. */
export type ReadFile = { name: string; text: string; truncated: boolean; pictures?: string[]; /** The adapter's id of the original. */ file?: string };

/** What a file is, from its name: the family that gives its icon the colour, the letters on it, and words. */
export type FileKind = { family: "pdf" | "word" | "slides" | "sheet" | "image" | "text"; letters: string; label: string };
const FAMILIES: [FileKind["family"], string, string[]][] = [
  ["pdf", "PDF", ["pdf"]],
  ["word", "Word document", ["docx", "doc"]],
  ["slides", "PowerPoint slides", ["pptx", "ppt"]],
  ["sheet", "Spreadsheet", ["xlsx", "xls", "csv", "tsv"]],
  ["image", "Image", ["png", "jpg", "jpeg", "webp", "gif", "bmp"]],
];

export function fileKind(name: string): FileKind {
  const ending = /\.([a-z0-9]{1,5})$/i.exec(name)?.[1]?.toLowerCase() ?? "";
  const [family, label] = FAMILIES.find(([, , endings]) => endings.includes(ending)) ?? (["text", "Text file"] as const);
  return { family, label, letters: (ending || "file").toUpperCase().replace(/^(DOC|PPT|XLS)X$/, "$1").replace("JPEG", "JPG").slice(0, 4) };
}

/** "2.4 MB", "312 KB". */
export function fileSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1).replace(/\.0$/, "")} MB`;
}

/** A message as every channel stores it: its words, then one "📎 name" line per file (attachments.py, with_file_names). */
export function splitFiles(text: string): { words: string; files: string[] } {
  const lines = text.split("\n");
  const files: string[] = [];
  while (lines.length && lines[lines.length - 1]!.startsWith("📎 ")) files.unshift(lines.pop()!.slice(2).trim());
  return { words: lines.join("\n").trim(), files };
}

export const MAX_BYTES = 10 * 1024 * 1024;

export async function readDocument(token: string, file: File, pictures = false): Promise<ReadFile> {
  if (file.size > MAX_BYTES) throw new ApiError("The file is larger than 10 MB.");
  let res: Response;
  try {
    res = await fetch(`${ADAPTER_URL}/api/extract${pictures ? "?pictures=true" : ""}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": file.type || "application/octet-stream",
        "X-File-Name": encodeURIComponent(file.name),
      },
      body: file,
    });
  } catch {
    throw new ApiError("Cadence can't be reached. Check your connection, then try again.");
  }
  if (res.ok) return res.json();
  let detail = "";
  try {
    detail = (await res.json()).detail;
  } catch {
    /* no explanation from the server */
  }
  throw new ApiError(typeof detail === "string" && detail ? detail : "The file could not be read.");
}

/** The original of a document, as the adapter gives it back to a member of its group. */
export async function originalFile(token: string, documentId: string): Promise<Blob> {
  let res: Response;
  try {
    res = await fetch(`${ADAPTER_URL}/api/documents/${encodeURIComponent(documentId)}/file`, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new ApiError("Cadence can't be reached. Check your connection, then try again.");
  }
  if (res.ok) return res.blob();
  const detail = await res.json().then((body) => body.detail, () => "");
  throw new ApiError(typeof detail === "string" && detail ? detail : "The file could not be opened.");
}

/** What a browser shows by itself, in a tab of its own; the other files are downloaded. */
const SHOWN = /^(application\/pdf|image\/jpeg|text\/plain)\b/;
export const opensInTab = (name: string) => ["pdf", "image", "text"].includes(fileKind(name).family) || /\.(csv|tsv)$/i.test(name);

/** The name of a document kept only as text: "Project description.txt", "Notes.txt" for what was Notes.docx. */
export const asText = (name: string) => `${name.replace(/\.(pdf|docx?|pptx?|xlsx?|csv|tsv|txt|md|png|jpe?g|webp|gif)$/i, "")}.txt`;

/** A text of Cadence as a file; the first character tells every program that it is UTF-8. */
export const textFile = (text: string) => new Blob(["\uFEFF", text], { type: "text/plain;charset=utf-8" });

/**
 * Opens a file in a new tab, or saves it on the computer. The tab is
 * opened before the file arrives: a browser blocks one opened later.
 */
export async function giveFile(document_: { name: string }, how: "open" | "save", bring: () => Promise<Blob>): Promise<void> {
  const tab = how === "open" && opensInTab(document_.name) ? window.open("", "_blank") : null;
  let file: Blob;
  try {
    file = await bring();
  } catch (error) {
    tab?.close();
    throw error;
  }
  const url = URL.createObjectURL(file);
  if (tab && SHOWN.test(file.type)) {
    tab.location.href = url;
  } else {
    tab?.close();
    const link = document.createElement("a");
    link.href = url;
    // A photo is kept as a JPEG, whatever it was.
    link.download = file.type === "image/jpeg" ? document_.name.replace(/(\.[^.]*)?$/, ".jpg") : document_.name;
    link.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60_000);
}
