// Cadence's chat replies, read as a few safe blocks (20/11, spec 4.3): short
// paragraphs, lists, steps, short headings, tables, `code`, formulas ($...$ and
// $$...$$, drawn by Formula.tsx), **bold**, and the last "From:" / "Fonti:" line kept
// apart as the sources. An answer found on the web ends with a "Web sources:" /
// "Fonti web:" block instead: its [1] marks and its links are read here too. A pure function over plain text: no HTML is ever
// parsed, so nothing a model writes can become markup or a script.

export type Inline = { text: string; bold: boolean; as?: "code" | "math" };
export type Block =
  | { kind: "paragraph"; parts: Inline[] }
  | { kind: "heading"; parts: Inline[] }
  | { kind: "list"; items: Inline[][]; start?: number }
  | { kind: "table"; head: Inline[][]; rows: Inline[][][]; numeric: boolean[] }
  | { kind: "code"; text: string }
  | { kind: "math"; text: string };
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
const ITEM = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/;
const HEADING = /^#{1,4}\s+(.+?)\s*#*$/;
const FENCE = /^\s*```/;
const TABLE_RULE = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const NUMBER = /^[^\p{L}]*\d[^\p{L}]*(?:\p{L}{1,3}\.?)?$/u;
// "$5 and $10" is money: a formula opens before a character and closes after
// one, not before a digit; "$12/month, or 10$" has an amount and a word.
// Same rules as the Discord and Slack side (mulca_discord/rich_text.py).
const SPECIAL = /`([^`\n]+)`|(?<![\\$\w])\$(?=[^\s$])([^$\n]*?[^\s$\\])\$(?![\d$])|\\\((.+?)\\\)/g;
const MONEY = /^\d.*(?<![\\\w{])\p{L}{3,}/u;

/** "a **b** c" -> [a, b(bold), c]; an unpaired "**" stays as written. */
export function inline(text: string): Inline[] {
  const pieces = text.split(/\*\*(.+?)\*\*/g);
  return pieces.flatMap((piece, i) => special(piece, i % 2 === 1)).filter((p) => p.text !== "");
}

/** `code` and $formulas$ inside a piece of text. */
function special(text: string, bold: boolean): Inline[] {
  const parts: Inline[] = [];
  let from = 0;
  for (const found of text.matchAll(SPECIAL)) {
    const math = found[2] ?? found[3];
    if (found[2] !== undefined && MONEY.test(found[2])) continue;
    parts.push({ text: text.slice(from, found.index), bold });
    parts.push(math !== undefined ? { text: math, bold, as: "math" } : { text: found[1]!, bold, as: "code" });
    from = found.index + found[0].length;
  }
  parts.push({ text: text.slice(from), bold });
  return parts;
}

function cells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim().replaceAll("\\|", "|"));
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
  /** The lines from `n` up to the one `ends` accepts (left out); the index of that line. */
  const until = (n: number, ends: (line: string) => boolean): [string[], number] => {
    const at = lines.findIndex((line, i) => i >= n && ends(line));
    const end = at < 0 ? lines.length : at;
    return [lines.slice(n, end), end];
  };
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n]!;
    const item = ITEM.exec(line);
    const heading = HEADING.exec(line);
    const formula = /^\s*(?:\$\$|\\\[)/.exec(line);
    if (FENCE.test(line)) {
      flush();
      const [inside, end] = until(n + 1, (l) => FENCE.test(l));
      blocks.push({ kind: "code", text: inside.join("\n") });
      n = end;
    } else if (formula) {
      flush();
      const first = line.slice(formula[0].length);
      const closes = /(?:\$\$|\\\])\s*[.,;]?\s*$/;
      if (closes.test(first)) {
        blocks.push({ kind: "math", text: first.replace(closes, "").trim() });
      } else {
        const [inside, end] = until(n + 1, (l) => closes.test(l));
        blocks.push({ kind: "math", text: [first, ...inside, (lines[end] ?? "").replace(closes, "")].join(" ").trim() });
        n = end;
      }
    } else if (line.includes("|") && lines[n + 1]?.includes("|") && TABLE_RULE.test(lines[n + 1]!)) {
      flush();
      const head = cells(line);
      const [body, end] = until(n + 2, (l) => !l.includes("|"));
      const rows = body.map((row) => head.map((_, c) => cells(row)[c] ?? ""));
      const numeric = head.map((_, c) => rows.length > 0 && rows.every((row) => !row[c] || NUMBER.test(row[c]!)));
      blocks.push({ kind: "table", head: head.map(inline), rows: rows.map((row) => row.map(inline)), numeric });
      n = end - 1;
    } else if (heading) {
      flush();
      blocks.push({ kind: "heading", parts: inline(heading[1]!.replaceAll("**", "")) });
    } else if (item) {
      flush();
      const previous = blocks[blocks.length - 1];
      const step = item[1] !== undefined;
      if (previous?.kind === "list" && (previous.start !== undefined) === step) previous.items.push(inline(item[2]!));
      else blocks.push({ kind: "list", items: [inline(item[2]!)], ...(step ? { start: Number(item[1]) } : {}) });
    } else if (!line.trim()) {
      flush();
    } else {
      paragraph.push(line.trim());
    }
  }
  flush();
  return { blocks, sources, web };
}
