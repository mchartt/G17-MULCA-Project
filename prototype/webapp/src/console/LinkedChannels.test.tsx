import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";
import type { LinkedChannel } from "../lib/types";
import { ConnectDialog } from "./Dialogs";
import { channelTitle } from "./LinkedChannels";
import { Sidebar } from "./Sidebar";
import { emptySpace } from "./space";

const GENERAL: LinkedChannel = { channel: "discord", name: "#general", server: "Group 17", linked_at: 1_798_000_000 };

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ discord: null, slack: null }), { status: 200 }));
});

test("the Connect dialog says which channels are already linked, per platform", async () => {
  render(<ConnectDialog open code="AB12CD" linked={[GENERAL]} onClose={() => undefined} />);
  const on = within(screen.getByRole("region", { name: "Connected on Discord" }));
  expect(on.getByText("Discord is already connected")).toBeInTheDocument();
  expect(on.getByText("#general in Group 17")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "To connect another channel" })).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Discord (connected)" })).toBeInTheDocument();

  await userEvent.click(screen.getByRole("radio", { name: "Slack" }));
  expect(screen.queryByText(/is already connected/)).toBeNull();
  expect(screen.getByText("No Slack channel is connected to this space yet.")).toBeInTheDocument();
  expect(screen.getByText(/connects when you paste the link in it \(step 2\)/)).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "To connect another channel" })).toBeNull();
});

test("the room block lists the linked channels; without any it offers to connect one", () => {
  const props = { view: "chat" as const, onView: vi.fn(), onLeave: vi.fn(), onSettings: vi.fn(), onMember: vi.fn(), onConnect: vi.fn() };
  const { rerender } = render(<Sidebar space={{ ...emptySpace, state: { channels: [GENERAL] } }} {...props} />);
  expect(screen.getByRole("list", { name: "Linked channels" })).toHaveTextContent(/Discord: #general\s*Connected/);
  expect(screen.getByRole("button", { name: "Slack and Discord" })).toBeInTheDocument();

  rerender(<Sidebar space={{ ...emptySpace, state: {} }} {...props} />); // an older server sends no list
  expect(screen.queryByRole("list", { name: "Linked channels" })).toBeNull();
  expect(screen.getByRole("button", { name: "Connect Slack or Discord" })).toBeInTheDocument();
});

test("a channel whose bot has not said its name yet still counts as connected", () => {
  expect(channelTitle({ ...GENERAL, name: "", server: "" })).toBe("A Discord channel");
});
