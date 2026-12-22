import { render, screen, waitFor, within } from "@testing-library/react";
import { AgentReply } from "../console/Chat";
import { SourcesContext, SourcesPanel } from "../console/WebSources";
import { inline, parseAgentText } from "./agentText";

test("a reply becomes paragraphs, a list and its sources, from plain text", () => {
  const text = "Nel piano due task aspettano qualcosa:\n- I **test di integrazione** aspettano le API\n- Il Design Document aspetta il RASD\nFonti: attività “Integration tests”, attività “Write the Design Document”.";
  const parsed = parseAgentText(text);
  expect(parsed.blocks.map((b) => b.kind)).toEqual(["paragraph", "list"]);
  expect(parsed.sources).toEqual({ label: "Fonti", text: "attività “Integration tests”, attività “Write the Design Document”." });
  const list = parsed.blocks[1]!;
  expect(list.kind === "list" && list.items[0]).toEqual([
    { text: "I ", bold: false },
    { text: "test di integrazione", bold: true },
    { text: " aspettano le API", bold: false },
  ]);
});

test("a simple answer stays one paragraph; an unpaired ** is left as written", () => {
  expect(parseAgentText("Il RASD scade il 24 novembre.")).toEqual({
    blocks: [{ kind: "paragraph", parts: [{ text: "Il RASD scade il 24 novembre.", bold: false }] }],
    sources: null,
    web: null,
  });
  expect(inline("2 ** 3")).toEqual([{ text: "2 ** 3", bold: false }]);
});

test("the bubble shows the list and the sources, and never turns model text into markup", () => {
  const { container } = render(
    <AgentReply text={"Ecco:\n- **Matías** consegna i dati <script>alert(1)</script>\n- <img src=x onerror=alert(1)>\nFrom: task “RASD”."} />,
  );
  const items = within(screen.getByRole("list")).getAllByRole("listitem");
  expect(items).toHaveLength(2);
  expect(within(items[0]!).getByText("Matías").tagName).toBe("STRONG");
  expect(container.querySelector("script, img")).toBeNull();
  expect(items[1]!).toHaveTextContent("<img src=x onerror=alert(1)>");
  expect(screen.getByText("From:")).toBeInTheDocument();
});

const WEB_ANSWER =
  "Intervengo perché la scelta dipende da questo limite.\n\nSì, basta [1], ma con 3 file [2].\nFonti web:\n" +
  "[1] Prezzi (2026-12-01) — https://www.example.org/pricing?x=1\n[2] Limiti [beta] — https://help.example.org/limits";

test("an answer found on the web keeps its reason, its marks and its pages apart", () => {
  const { web, blocks, sources } = parseAgentText(WEB_ANSWER);
  expect(sources).toBeNull();
  expect(blocks).toHaveLength(1);
  expect(web).toEqual({
    label: "Fonti web",
    why: "Intervengo perché la scelta dipende da questo limite.",
    sources: [
      { n: 1, title: "Prezzi", date: "2026-12-01", url: "https://www.example.org/pricing?x=1", host: "example.org", claim: "Sì, basta, ma con 3 file." },
      { n: 2, title: "Limiti [beta]", date: "", url: "https://help.example.org/limits", host: "help.example.org", claim: "Sì, basta, ma con 3 file." },
    ],
  });
});

test("each page carries the first sentence it backs up, wherever the model puts the mark", () => {
  const { web } = parseAgentText("Yes, for 3 people. [1][2] **Free** files stop at 3 [2]. No date.\nWeb sources:\n[1] A — https://a.org/\n[2] B — https://b.org/\n[3] C — https://c.org/");
  expect(web!.sources.map((s) => s.claim)).toEqual(["Yes, for 3 people.", "Yes, for 3 people.", ""]);
});

test("the marks and the pages are real links that open safely in a new tab", () => {
  const toggle = vi.fn();
  render(<SourcesContext value={{ openId: null, toggle }}><AgentReply text={WEB_ANSWER} /></SourcesContext>);
  expect(screen.queryByRole("list")).toBeNull(); // one line in the chat: the list has its own panel
  screen.getByRole("button", { name: "2 fonti web" }).click();
  const onClose = vi.fn();
  render(<SourcesPanel pages={toggle.mock.calls[0]![0]} onClose={onClose} />);
  const panel = screen.getByRole("complementary", { name: "Fonti web" });
  const pages = within(panel).getAllByRole("link");
  expect(pages.map((a) => a.getAttribute("href"))).toEqual(["https://www.example.org/pricing?x=1", "https://help.example.org/limits"]);
  const mark = screen.getByRole("link", { name: "2: Limiti [beta]" });
  expect(mark).toHaveAttribute("href", "https://help.example.org/limits");
  for (const link of screen.getAllByRole("link")) {
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  within(panel).getByRole("button", { name: "Chiudi" }).click();
  expect(onClose).toHaveBeenCalled();
});

test("one page is a link in the chat, with no list to open", () => {
  render(<AgentReply text={"Sì [1].\nFonti web:\n[1] Prezzi — https://example.org/p"} />);
  expect(screen.getByRole("link", { name: /^Fonti web: ?Prezzi/ })).toHaveAttribute("href", "https://example.org/p");
  expect(screen.queryByRole("button")).toBeNull();
});

test.each([
  "Ciao\nFonti web:\n[1] Trappola — javascript:alert(1)",
  "Ciao\nFonti web:\nnon è una fonte",
  "Ciao\nFonti web:",
])("a sources block that is not the server's becomes no link: %s", (text) => {
  render(<AgentReply text={text} />);
  expect(parseAgentText(text).web).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
});

const RICH = [
  "### Confronto", "| Strumento | Prezzo | Note |", "|---|---:|---|", "| **Figma** | 12 € | 3 file |", "| Miro | 0 € | |", "",
  "1. Provate `Miro`", "2. Decidete", "", "Il punteggio è $\\frac{a}{b}$:", "$$SUS = 2.5 \\sum_{i=1}^{10} s_i$$", "```", "npm test", "```", "Fonti: task “SUS”.",
].join("\n");

test("headings, tables, steps, code and formulas are read as such", () => {
  const { blocks, sources } = parseAgentText(RICH);
  expect(blocks.map((b) => b.kind)).toEqual(["heading", "table", "list", "paragraph", "math", "code"]);
  const table = blocks[1]!;
  expect(table.kind === "table" && [table.head.length, table.rows.length, table.numeric]).toEqual([3, 2, [false, true, false]]);
  expect(blocks[2]).toMatchObject({ kind: "list", start: 1 });
  expect(sources?.text).toBe("task “SUS”.");
});

test("a price is not a formula", () => {
  for (const text of ["Costs $5 and $10 a month.", "It is $12/month, or 10$ with the discount.", "Sì | no"]) {
    expect(parseAgentText(text).blocks).toEqual([{ kind: "paragraph", parts: [{ text, bold: false }] }]);
  }
});

test("a rich reply is drawn, and a formula can carry no markup of its own", async () => {
  const { container } = render(<AgentReply text={`${RICH}\n`} />);
  expect(screen.getByRole("columnheader", { name: "Prezzo" })).toHaveAttribute("data-numeric");
  expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(3);
  await waitFor(() => expect(container.querySelectorAll("math")).toHaveLength(2), { timeout: 4000 });
  const hostile = render(<AgentReply text={"$\\href{javascript:alert(1)}{x} <img src=x onerror=alert(1)>$"} />);
  await new Promise((done) => setTimeout(done, 50));
  expect(hostile.container.querySelector("a, img, script")).toBeNull();
});
