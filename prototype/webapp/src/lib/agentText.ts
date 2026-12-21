// Cadence's chat replies, read as a few safe blocks (20/11, spec 4.3): short
// paragraphs, "- " lists, **bold**, and the last "From:" / "Fonti:" line kept
// apart as the sources. An answer found on the web ends with a "Web sources:" /
// "Fonti web:" block instead: its [1] marks and its links are read here too. A pure function over plain text: no HTML is ever
// parsed, so nothing a model writes can become markup or a script.

export type Inline = { text: string; bold: boolean };
export type Block =
  | { kind: "paragraph"; parts: Inline[] }
  | { kind: "list"; items: Inline[][] };
export type WebSource = {
  n: number;
  title: string;
  date: string;
  url: string;
  host: string;
  /** The first sentence of the answer that cites this page, or "". */
  claim: string;
};
export type WebAnswer = {
  label: string;
  sources: WebSource[];
  /** Why Cadence looked this up when nobody asked ("Stepping in because…"), or "". */
  why: string;
};
export type AgentText = { blocks: Block[]; sources: { label: string; text: string } | null; web: WebAnswer | null };

const SOURCES = /^(From|Fonti):\s*(.+)$/;
const WEB_LABEL = /^(Web sources|Fonti web):$/;
const WEB_SOURCE = /^\[(\d)\] (.+?)(?: \(([^()]{1,20})\))? — (https?:\/\/\S+)$/;
const WHY = /^(?:Stepping in because|Intervengo perché)\s/;
const ITEM = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/;

/** "a **b** c" -> [a, b(bold), c]; an unpaired "**" stays as written. */
export function inline(text: string): Inline[] {
  const pieces = text.split(/\*\*(.+?)\*\*/g);
  return pieces
    .map((piece, i) => ({ text: piece, bold: i % 2 === 1 }))
    .filter((p) => p.text !== "");
}

/** The sentences of an answer, each with its own marks: "Yes. [1] No [2]." -> "Yes [1].", "No [2].". */
function sentences(text: string): string[] {
  return text
    .replaceAll("**", "")
    .replace(/([.!?])((?:\s*\[\d\])+)/g, "$2$1")
    .split(/(?<=[.!?])\s+(?=[\p{Lu}\d«“"])/u);
}

/** The web sources under an answer, taken off `lines`; null when the block is not exactly the server's. */
function takeWebSources(lines: string[]): WebAnswer | null {
  const at = lines.findIndex((line) => WEB_LABEL.test(line.trim()));
  if (at < 0) return null;
  const sources: WebSource[] = [];
  for (const line of lines.slice(at + 1)) {
    const found = WEB_SOURCE.exec(line.trim());
    if (!found) return null;
    try {
      const url = new URL(found[4]!); // http(s) only, by the pattern above
      sources.push({ n: Number(found[1]), title: found[2]!, date: found[3] ?? "", url: url.href, host: url.hostname.replace(/^www\./, ""), claim: "" });
    } catch {
      return null;
    }
  }
  if (!sources.length) return null;
  const label = lines[at]!.trim().replace(/:$/, "");
  lines.length = at;
  let why = "";
  if (WHY.test(lines[0] ?? "") && lines[1] === "") {
    why = lines[0]!;
    lines.splice(0, 2);
  }
  const said = sentences(lines.join(" "));
  for (const source of sources) {
    const claim = said.find((sentence) => sentence.includes(`[${source.n}]`)) ?? "";
    source.claim = claim.replace(/\s*\[\d\]/g, "").trim();
  }
  return { label, sources, why };
}

export function parseAgentText(raw: string): AgentText {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const web = takeWebSources(lines);
  let sources: AgentText["sources"] = null;
  // The sources line is the server's, always last.
  const last = lines.length ? lines[lines.length - 1]!.trim() : "";
  const found = SOURCES.exec(last);
  if (found) {
    sources = { label: found[1]!, text: found[2]! };
    lines.pop();
  }
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", parts: inline(paragraph.join(" ")) });
    paragraph = [];
  };
  for (const line of lines) {
    const item = ITEM.exec(line);
    if (item) {
      flush();
      const previous = blocks[blocks.length - 1];
      if (previous?.kind === "list") previous.items.push(inline(item[1]!));
      else blocks.push({ kind: "list", items: [inline(item[1]!)] });
    } else if (!line.trim()) {
      flush();
    } else {
      paragraph.push(line.trim());
    }
  }
  flush();
  return { blocks, sources, web };
}
