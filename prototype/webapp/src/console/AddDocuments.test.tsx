import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { AddDocuments } from "./AddDocuments";

const file = (name: string, size = 4) => {
  const f = new File(["text"], name);
  Object.defineProperty(f, "size", { value: size });
  return f;
};
const row = (name: string) => screen.getByTitle(name).closest("li")!;

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event("close")); };
});

async function start(onAdd: (f: File) => Promise<string | null>) {
  render(<AddDocuments onAdd={onAdd} look="primary" />);
  await userEvent.click(screen.getByRole("button", { name: "Add a document" }));
}
const choose = (...files: File[]) => fireEvent.change(screen.getByTestId("add-documents"), { target: { files } });

test("a file that fails does not stop the others, and can be tried again", async () => {
  const onAdd = vi.fn().mockResolvedValueOnce("No text in it.").mockResolvedValue(null);
  await start(onAdd);
  choose(file("one.pdf"), file("two.docx"));
  expect(await screen.findByText("1 file added, 1 file not added")).toBeInTheDocument();
  expect(row("one.pdf")).toHaveTextContent("No text in it.");
  await userEvent.click(screen.getByRole("button", { name: "Try again: one.pdf" }));
  expect(await screen.findByText("2 files added")).toBeInTheDocument();
  expect(onAdd).toHaveBeenCalledTimes(3);
});

test("a wrong type or a file too large is refused without being sent, also when dropped", async () => {
  const onAdd = vi.fn().mockResolvedValue(null);
  await start(onAdd);
  fireEvent.drop(screen.getByRole("dialog"), { dataTransfer: { types: ["Files"], files: [file("logo.sketch"), file("big.pdf", 11 * 1024 * 1024)] } });
  expect(row("logo.sketch")).toHaveTextContent("Cadence can't read this type of file.");
  expect(row("big.pdf")).toHaveTextContent("larger than 10 MB");
  expect(screen.queryByRole("button", { name: /try again/i })).not.toBeInTheDocument();
  expect(onAdd).not.toHaveBeenCalled();
});

test("closed while files go up: they keep going, and the page says what went wrong", async () => {
  let finish: (problem: string | null) => void = () => {};
  const onAdd = vi.fn(() => new Promise<string | null>((done) => { finish = done; }));
  await start(onAdd);
  choose(file("one.pdf"), file("two.pdf"));
  await userEvent.click(screen.getByRole("button", { name: "Take two.pdf off the list" }));
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.getAllByRole("status")[0]).toHaveTextContent("Adding 1 file…");
  finish("Cadence can't be reached.");
  await userEvent.click(await screen.findByRole("button", { name: "See why" }));
  expect(row("one.pdf")).toHaveTextContent("Cadence can't be reached.");
  expect(onAdd).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByTitle("one.pdf")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Cancel", hidden: true })).toBeInTheDocument();
});
