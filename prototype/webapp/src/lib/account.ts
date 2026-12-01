// Accounts: register, log in, my profile, my spaces (web adapter: account_routes.py).
//
// Two tokens live in this browser, on purpose:
//   - the account token says who you are (this file);
//   - the space token opens one space as you (api.ts, used by the console).
import { ADAPTER_URL, ApiError } from "./api";

const ACCOUNT_KEY = "cadence.account";

export type User = {
  id: number;
  email: string;
  displayName: string;
  discipline: string;
  skills: string[];
  weeklyHours: number | null;
  /** A few lines the person writes about what they studied and did before. */
  background?: string;
};
export type SpaceRef = { id: number; name: string; inviteCode: string };
export type ProfileInput = Pick<User, "displayName" | "discipline" | "skills" | "weeklyHours" | "background">;
type Session = { accountToken: string; user: User };
type SpaceAccess = { token: string; inviteCode: string; memberId: number };

export function savedAccount(): string | null {
  try {
    return localStorage.getItem(ACCOUNT_KEY);
  } catch {
    return null;
  }
}

export function saveAccount(token: string | null): void {
  try {
    if (token) localStorage.setItem(ACCOUNT_KEY, token);
    else localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    /* private mode: the login lasts as long as the tab */
  }
}

/** One call to the adapter. The server's own words are shown when it explains the problem. */
async function call<T>(method: "GET" | "POST" | "PUT", path: string, body?: unknown, token?: string | null): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${ADAPTER_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Cadence can't be reached. Check your connection, then try again.");
  }
  if (res.ok) return res.json();
  if (res.status === 422) throw new ApiError("Check the fields: something is missing or too long.");
  let detail = "";
  try {
    detail = (await res.json()).detail;
  } catch {
    /* no explanation from the server */
  }
  throw new ApiError(typeof detail === "string" && detail ? detail : "Something went wrong on the server. Try again in a moment.");
}

export async function register(email: string, password: string, displayName: string): Promise<User> {
  const session = await call<Session>("POST", "/api/register", { email, password, displayName });
  saveAccount(session.accountToken);
  return session.user;
}

export async function login(email: string, password: string): Promise<User> {
  const session = await call<Session>("POST", "/api/login", { email, password });
  saveAccount(session.accountToken);
  return session.user;
}

export async function logout(): Promise<void> {
  const token = savedAccount();
  saveAccount(null);
  if (token) await call("POST", "/api/logout", undefined, token).catch(() => undefined);
}

/** Who is logged in on this browser and their spaces, or null (never throws). */
export async function me(): Promise<{ user: User; spaces: SpaceRef[] } | null> {
  const token = savedAccount();
  if (!token) return null;
  try {
    return await call("GET", "/api/me", undefined, token);
  } catch {
    return null;
  }
}

export async function saveProfile(profile: ProfileInput): Promise<User> {
  return (await call<{ user: User }>("PUT", "/api/me", profile, savedAccount())).user;
}

export const createMySpace = (groupName: string) => call<SpaceAccess>("POST", "/api/groups", { groupName }, savedAccount());
export const joinMySpace = (inviteCode: string) => call<SpaceAccess>("POST", "/api/join", { inviteCode }, savedAccount());
export const openMySpace = (groupId: number) => call<SpaceAccess>("POST", "/api/spaces/open", { groupId }, savedAccount());

// Connected accounts (web adapter: identity_routes.py): "Connect Discord" /
// "Connect Slack", so the person is themselves in the group's channels too.
export type Platform = "discord" | "slack";
export type LinkedAccount = { platform: Platform; name: string; avatarUrl: string };
export type LinkedAccounts = { accounts: LinkedAccount[]; available: Record<Platform, boolean> };

export const linkedAccounts = () => call<LinkedAccounts>("GET", "/api/me/accounts", undefined, savedAccount());
/** The platform's sign-in page; the browser goes there and comes back with ?connected=<platform>. */
export const startLinking = async (platform: Platform) =>
  (await call<{ url: string }>("POST", `/api/me/accounts/${platform}/start`, undefined, savedAccount())).url;
export const removeLinked = (platform: Platform) =>
  call<{ removed: boolean }>("POST", `/api/me/accounts/${platform}/remove`, undefined, savedAccount());

/** What the sign-in round trip left in the address (?connected= / ?connect_error=), read once. */
export function connectResult(): { platform?: Platform; error?: string } | null {
  const params = new URLSearchParams(location.search);
  const platform = params.get("connected");
  const error = params.get("connect_error");
  if (!platform && !error) return null;
  return {
    ...(platform === "discord" || platform === "slack" ? { platform } : {}),
    ...(error ? { error } : {}),
  };
}

export function clearConnectResult(): void {
  const params = new URLSearchParams(location.search);
  params.delete("connected");
  params.delete("connect_error");
  const rest = params.toString();
  history.replaceState(null, "", location.pathname + (rest ? `?${rest}` : "") + location.hash);
}
