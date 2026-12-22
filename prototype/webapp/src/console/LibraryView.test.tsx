import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { MemberId, ProjectDocument } from "../lib/types";
import { LibraryPage, PER_PAGE, shelf } from "./LibraryView";

const NOW = new Date(2026, 11, 22, 9, 0).getTime();
/** A document added `days` calendar days before NOW, at eight in the morning. */
const doc = (name: string, days: number): ProjectDocument => ({ document_id: name, name, chars: 10, added_by: 1 as MemberId, added_at: new Date(2026, 11, 22 - days, 8, 0).getTime() / 1000 });
const names = (documents: ProjectDocument[]) => documents.map((d) => d.name);

test("the date filter counts calendar days, newest first", () => {
  const all = [doc("month", 29), doc("old", 30), doc("week", 6), doc("eight", 7), doc("today", 0), doc("yesterday", 1)];
  expect(names(shelf(all, { days: 0, day: "" }, NOW))).toEqual(["today", "yesterday", "week", "eight", "month", "old"]);
  expect(names(shelf(all, { days: 1, day: "" }, NOW))).toEqual(["today"]);
  expect(names(shelf(all, { days: 7, day: "" }, NOW))).toEqual(["today", "yesterday", "week"]);
  expect(names(shelf(all, { days: 30, day: "" }, NOW))).toEqual(["today", "yesterday", "week", "eight", "month"]);
  expect(names(shelf(all, { days: 0, day: "2026-12-21" }, NOW))).toEqual(["yesterday"]);
});

describe("the page", () => {
  beforeEach(() => void vi.spyOn(Date, "now").mockReturnValue(NOW));
  afterEach(() => vi.restoreAllMocks());

  const show = (documents: ProjectDocument[], more = {}) =>
    render(<LibraryPage documents={documents} members={[{ id: 1, name: "Ada" }]} onAdd={vi.fn().mockResolvedValue(null)} onRemove={vi.fn().mockResolvedValue(null)} onFile={vi.fn().mockResolvedValue(undefined)} {...more} />);
  const cards = () => within(screen.getByRole("list", { name: "Documents" })).getAllByRole("listitem");

  test("six documents a page; a filter goes back to the first page", async () => {
    show(Array.from({ length: 8 }, (_, n) => doc(`file${n}.pdf`, n)));
    expect(cards()).toHaveLength(PER_PAGE);
    expect(cards()[0]).toHaveTextContent("Ada");
    expect(cards()[0]).toHaveTextContent("Today");
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(cards()).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Last 7 days" }));
    expect(cards()).toHaveLength(PER_PAGE);
    expect(screen.getByText("7 documents")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(cards()).toHaveLength(1);
    expect(screen.queryByRole("navigation", { name: "Pages of documents" })).not.toBeInTheDocument();
  });

  test("a day with nothing says so and offers all the documents again", async () => {
    show([doc("notes.docx", 3)]);
    fireEvent.change(screen.getByLabelText("Added on this day"), { target: { value: "2026-12-01" } });
    expect(screen.getByText("No documents from these dates")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show all documents" }));
    expect(cards()).toHaveLength(1);
  });

  test("a document is removed only after a second click", async () => {
    const onRemove = vi.fn().mockResolvedValue(null);
    show([doc("notes.docx", 0)], { onRemove });
    await userEvent.click(screen.getByRole("button", { name: "Remove notes.docx" }));
    expect(onRemove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(onRemove).toHaveBeenCalledWith("notes.docx");
  });

  test("the cover shows the first lines, or the plain page when the server does not send them", () => {
    show([{ ...doc("notes.docx", 0), opening: "Slide 1:\nMeeting notes\n\n Ada books the room " }, doc("old.pdf", 1)]);
    expect(within(cards()[0]).getByText("Ada books the room")).toBeInTheDocument();
    expect(within(cards()[0]).queryByText("Slide 1:")).not.toBeInTheDocument();
    expect(cards()[1].querySelector(".page-icon--pdf")).toBeInTheDocument();
  });

  test("a card opens its file; an Office file is downloaded; without a file its text opens", async () => {
    const onFile = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("The file itself was not kept."));
    show([{ ...doc("brief.pdf", 0), file: "g1-a-1" }, { ...doc("notes.docx", 1), file: "g1-b-1" }, doc("Project description", 2)], { onFile });
    await userEvent.click(screen.getByRole("button", { name: "Open brief.pdf" }));
    expect(onFile).toHaveBeenLastCalledWith(expect.objectContaining({ document_id: "brief.pdf" }), "open");
    await userEvent.click(screen.getByRole("button", { name: "Download notes.docx" }));
    expect(screen.getByRole("alert")).toHaveTextContent("notes.docx: The file itself was not kept.");
    await userEvent.click(screen.getByRole("button", { name: "Download brief.pdf" }));
    expect(onFile).toHaveBeenLastCalledWith(expect.anything(), "save");
    expect(within(cards()[2]).getByText("Text only")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Open Project description" }));
    expect(onFile).toHaveBeenLastCalledWith(expect.objectContaining({ name: "Project description" }), "open");
    await userEvent.click(screen.getByRole("button", { name: "Download Project description" }));
    expect(onFile).toHaveBeenLastCalledWith(expect.objectContaining({ name: "Project description" }), "save");
  });

  test("an empty library says how to fill it, without filters", () => {
    show([]);
    expect(screen.getByText("The shelf is empty")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Today" })).not.toBeInTheDocument();
  });
});
