// "You on Discord and Slack" (LinkedAccountsPanel) against a fake adapter.
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { saveAccount } from "../lib/account";
import { LinkedAccountsPanel } from "./LinkedAccountsPanel";

type Call = { method: string; path: string };
let calls: Call[];
let linked: { platform: string; name: string; avatarUrl: string }[];

beforeEach(() => {
  calls = [];
  linked = [];
  localStorage.clear();
  history.replaceState(null, "", "/");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const call = { method: init.method ?? "GET", path: new URL(url, "http://t").pathname };
    calls.push(call);
    if (call.path === "/api/me/accounts") return new Response(JSON.stringify({ accounts: linked, available: { discord: true, slack: false } }));
    if (call.path === "/api/me/accounts/discord/start") return new Response(JSON.stringify({ url: "https://discord.com/oauth2/authorize?x=1" }));
    if (call.path.endsWith("/remove")) return new Response(JSON.stringify({ removed: true }));
    return new Response("{}", { status: 404 });
  });
});

test("a guest sees nothing: the personal code is their way", () => {
  const { container } = render(<LinkedAccountsPanel displayName="Luca" />);
  expect(container).toBeEmptyDOMElement();
});

test("connect opens the platform's sign-in; a platform this server lacks says so", async () => {
  saveAccount("acc");
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign, search: "", pathname: "/", hash: "" });
  render(<LinkedAccountsPanel displayName="Luca" />);
  await userEvent.click(await screen.findByRole("button", { name: /Connect Discord/ }));
  expect(assign).toHaveBeenCalledWith("https://discord.com/oauth2/authorize?x=1");
  expect(screen.getByText("Not available on this Cadence server yet.")).toBeInTheDocument();
  vi.unstubAllGlobals();
});

test("a connected account shows you here = you there, and can be disconnected", async () => {
  saveAccount("acc");
  linked = [{ platform: "discord", name: "nelly", avatarUrl: "" }];
  render(<LinkedAccountsPanel displayName="Luca" only="discord" />);
  expect(await screen.findByLabelText("Luca here is nelly on Discord")).toBeInTheDocument();
  expect(screen.queryByText("Slack")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Disconnect" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Discord disconnected.");
  expect(calls.some((c) => c.path === "/api/me/accounts/discord/remove" && c.method === "POST")).toBe(true);
});

test("coming back from the sign-in shows the result once and cleans the address", async () => {
  saveAccount("acc");
  history.replaceState(null, "", "/?connected=discord");
  render(<LinkedAccountsPanel displayName="Luca" />);
  expect(screen.getByRole("status")).toHaveTextContent("Discord connected: you are yourself there too.");
  expect(location.search).toBe("");
  history.replaceState(null, "", "/?connect_error=expired");
  render(<LinkedAccountsPanel displayName="Luca" />);
  expect(screen.getByRole("alert")).toHaveTextContent("The sign-in took too long. Press Connect again.");
});

test("back from an unfinished sign-in (page from the back/forward cache): Connect works again", async () => {
  saveAccount("acc");
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign, search: "", pathname: "/", hash: "" });
  render(<LinkedAccountsPanel displayName="Luca" only="discord" />);
  await userEvent.click(await screen.findByRole("button", { name: /Connect Discord/ }));
  expect(screen.getByRole("button", { name: /Opening…/ })).toBeDisabled();
  const back = new Event("pageshow") as PageTransitionEvent;
  Object.defineProperty(back, "persisted", { value: true });
  act(() => void dispatchEvent(back));
  expect(screen.getByRole("button", { name: /Connect Discord/ })).toBeEnabled();
  vi.unstubAllGlobals();
});
