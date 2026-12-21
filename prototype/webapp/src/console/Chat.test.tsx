import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import type { ReadFile } from "../lib/documents";
import { Chat } from "./Chat";
import { emptySpace, type Space } from "./space";

// jsdom has no layout, so no scrolling.
Element.prototype.scrollIntoView = vi.fn();

const noAnswer = async () => ({ type: "notice" as const, ok: true, text: "" });

const readIt = async (file: File) => ({ name: file.name, text: "text", truncated: false });

function open(space: Space = emptySpace, onRead: (file: File) => Promise<ReadFile> = readIt) {
  const onSay = vi.fn();
  const onCommand = vi.fn();
  render(<Chat space={space} onSay={onSay} onRead={onRead} onCommand={onCommand} onAnswer={noAnswer} disabled={false} />);
  return { onSay, onCommand, box: screen.getByLabelText("Message to the group") };
}

test("a line that starts with / runs as a command and is not sent to the group", async () => {
  const { onSay, onCommand, box } = open();
  await userEvent.type(box, "/checkin{Enter}");
  expect(onCommand).toHaveBeenCalledWith("/checkin");
  expect(onSay).not.toHaveBeenCalled();
});

test("an ordinary message is sent to the group", async () => {
  const { onSay, onCommand, box } = open();
  await userEvent.type(box, "@coordinator who takes the slides?{Enter}");
  expect(onSay).toHaveBeenCalledWith("@coordinator who takes the slides?");
  expect(onCommand).not.toHaveBeenCalled();
});

test("typing / lists the commands; Tab completes the first one", async () => {
  const { box } = open();
  await userEvent.type(box, "/pl");
  expect(screen.getByRole("list", { name: "Suggestions" })).toHaveTextContent("/planning");
  await userEvent.tab();
  expect(box).toHaveValue("/planning ");
});

test("typing @ offers the coordinator's tag", async () => {
  const { box } = open();
  await userEvent.type(box, "hi @");
  await userEvent.click(screen.getByRole("button", { name: /@coordinator/ }));
  expect(box).toHaveValue("hi @coordinator ");
});

test("@coordinator in a message is shown as a tag", () => {
  const ada = { id: 1, name: "Ada" };
  const space: Space = {
    ...emptySpace,
    me: ada,
    members: [ada],
    timeline: [{ kind: "message", message: { id: 1, author: ada, text: "@Coordinator help", channel: "web", ts: 0 } }],
  };
  open(space);
  expect(screen.getByText("@Coordinator")).toHaveClass("mention");
});

test("suggestions are chosen with the arrow keys; Enter completes a half-typed command and does not send it", async () => {
  const { onSay, onCommand, box } = open();
  await userEvent.type(box, "/c{ArrowDown}{Enter}"); // /checkin is first, /catchup second
  expect(box).toHaveValue("/catchup ");
  expect(onCommand).not.toHaveBeenCalled();
  await userEvent.type(box, "{Enter}");
  expect(onCommand).toHaveBeenCalledWith("/catchup ");
  await userEvent.type(box, "/pla{Tab}");
  expect((box as HTMLTextAreaElement).value.startsWith("/plan")).toBe(true);
  await userEvent.type(box, "{Escape}");
  expect(onSay).not.toHaveBeenCalled();
});

test("the empty chat says what Cadence does in plain words, without teaching @ or /", () => {
  open();
  expect(screen.getByText(/Talk normally\. Cadence reads along and steps in only when it notices a coordination gap/)).toBeInTheDocument();
  expect(screen.getByText(/Nothing changes until one of you clicks/)).toBeInTheDocument();
  expect(screen.queryByText(/Type \/ to see the commands/)).toBeNull();
});

test("while Cadence prepares an answer the chat says so, and its message clears the line", async () => {
  const { reduce } = await import("./space");
  let space = reduce({ ...emptySpace, agentName: "Cadence" }, { type: "typing", on: true });
  const { unmount } = render(<Chat space={space} onSay={vi.fn()} onRead={readIt} onCommand={vi.fn()} onAnswer={noAnswer} disabled={false} />);
  const line = screen.getByTestId("thinking");
  expect(line).toHaveAttribute("role", "status");
  expect(line.textContent).toMatch(/Cadence is thinking…|Cadence is cooking…|Let me see…|Cadence is looking at the plan…/);
  unmount();
  space = reduce(space, { type: "message", message: { id: 9, author: null, text: "Il dashboard è di Bruno.", channel: "web", at: 0 } as never });
  expect(space.thinking).toBe(false);
  // A member's message does not end it: Cadence is still working.
  const again = reduce(reduce(space, { type: "typing", on: true }), { type: "message", message: { id: 10, author: { id: 1, name: "Ada" }, text: "ok", channel: "web", at: 0 } as never });
  expect(again.thinking).toBe(true);
  // A reconnect ("hello") starts clean.
  const back = reduce(again, { type: "hello", agentName: "Cadence", group: null, me: null, members: [], messages: [] } as never);
  expect(back.thinking).toBe(false);
});

test("a card about a task finished more than an hour ago leaves the chat; one finished just now stays", () => {
  const now = Date.now() / 1000;
  const card = (id: string, taskId: string) => ({
    proposal_id: id, kind: "blocker", status: "applied",
    payload: { context: { strategy_id: "cs7_blockers_dependencies", topic: id, evidence: [] }, task_id: taskId, title: `Task ${taskId}` },
  });
  const space = {
    ...emptySpace,
    state: { tasks: [
      { task_id: "old", title: "Old", status: "done", done_at: now - 7200 },
      { task_id: "new", title: "New", status: "done", done_at: now - 60 },
    ] },
    proposals: { p1: card("p1", "old"), p2: card("p2", "new") },
    timeline: [{ kind: "proposal", id: "p1" }, { kind: "proposal", id: "p2" }],
  } as unknown as Space;
  open(space);
  expect(screen.queryByText("Task old")).toBeNull();
  expect(screen.getByText("Task new")).toBeInTheDocument();
});

test("an attached file is read, shown as a chip and sent with the message, or alone", async () => {
  const { onSay, box } = open();
  const send = screen.getByRole("button", { name: "Send" });
  await userEvent.upload(screen.getByTestId("chat-files"), new File(["x"], "minutes.pdf"));
  expect(await screen.findByRole("list", { name: "Attached files" })).toHaveTextContent("minutes.pdf");
  expect(send).toBeEnabled(); // a file with no words is a message too
  await userEvent.type(box, "/checkin what changes?{Enter}"); // with a file it is a message, not a command
  expect(onSay).toHaveBeenCalledWith("/checkin what changes?", [{ name: "minutes.pdf", text: "text", truncated: false }]);
  expect(screen.queryByRole("list", { name: "Attached files" })).toBeNull();
  expect(send).toBeDisabled();
});

test("an attached file can be removed, and one that cannot be read says why and is not sent", async () => {
  const { onSay, box } = open(emptySpace, async (file) => {
    if (file.name === "scan.pdf") throw new Error("No text could be read from this file.");
    return readIt(file);
  });
  await userEvent.upload(screen.getByTestId("chat-files"), [new File(["x"], "scan.pdf"), new File(["x"], "plan.docx")]);
  expect(await screen.findByText("scan.pdf: No text could be read from this file.")).toBeVisible();
  await userEvent.click(await screen.findByRole("button", { name: "Remove plan.docx" }));
  await userEvent.type(box, "hello{Enter}");
  expect(onSay).toHaveBeenCalledWith("hello");
});

test("a message carries at most three files, dropped on the box too", async () => {
  const { box } = open();
  const files = ["a", "b", "c", "d"].map((n) => new File(["x"], `${n}.txt`));
  fireEvent.drop(box.closest("section")!, { dataTransfer: { files, types: ["Files"] } });
  expect(await screen.findByText("Up to 3 files in one message.")).toBeVisible();
  expect(screen.getAllByRole("button", { name: /^Remove/ })).toHaveLength(3);
  expect(screen.getByRole("button", { name: "Attach files" })).toBeDisabled();
});

test("a photo shows as a small picture on its chip and goes with the message", async () => {
  const photo = { name: "board.png", text: "", truncated: false, pictures: ["data:image/jpeg;base64,/9j/AAAA"] };
  const { onSay } = open(emptySpace, async () => photo);
  await userEvent.upload(screen.getByTestId("chat-files"), new File(["x"], "board.png", { type: "image/png" }));
  const chips = await screen.findByRole("list", { name: "Attached files" });
  expect(chips.querySelector("img")).toHaveAttribute("src", photo.pictures[0]);
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(onSay).toHaveBeenCalledWith("", [photo]);
});

test("files in a message are cards, a photo opens large, and its names are not shown as text", () => {
  const message = {
    id: 1, author: { id: 2, name: "Bruno" }, channel: "web" as const, ts: 1,
    text: "Here they are\n📎 Minutes of the meeting.docx\n📎 board.png", previews: { "board.png": "data:image/jpeg;base64,/9j/AAAA" },
  };
  const documents = [{ document_id: "d", name: "Minutes of the meeting.docx" }];
  open({ ...emptySpace, state: { documents }, timeline: [{ kind: "message", message }] } as unknown as Space);
  const files = screen.getByRole("list", { name: "Files" });
  expect(files).toHaveTextContent("Minutes of the meeting.docx");
  expect(files).toHaveTextContent("In the project's documents");
  expect(screen.getByRole("button", { name: "Open board.png" })).toBeVisible();
  expect(screen.getByRole("log")).not.toHaveTextContent("📎");
});

test("every message shows its time, and each day is written once above its first message", () => {
  const ada = { id: 1, name: "Ada" };
  const at = (daysAgo: number, hours: number, minutes: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hours, minutes, 0, 0);
    return d.getTime() / 1000;
  };
  const say = (id: number, ts: number) => ({ kind: "message" as const, message: { id, author: id === 3 ? null : ada, text: `line ${id}`, channel: "web" as const, ts } });
  open({ ...emptySpace, me: ada, members: [ada], timeline: [say(1, at(1, 9, 5)), say(2, at(1, 18, 30)), say(3, at(0, 0, 1))] });

  const log = screen.getByRole("log");
  expect([...log.querySelectorAll(".chat__day")].map((d) => d.textContent)).toEqual(["Yesterday", "Today"]);
  const times = [...log.querySelectorAll<HTMLTimeElement>(".msg__time")];
  expect(times).toHaveLength(3); // Cadence's lines too
  expect(times[0]!.textContent).toMatch(/0?9:05/);
  expect(times[0]!.title).toMatch(/\d{4}/); // the whole date on hover
  expect(log.textContent!.indexOf("line 2")).toBeLessThan(log.textContent!.indexOf("Today"));
});
