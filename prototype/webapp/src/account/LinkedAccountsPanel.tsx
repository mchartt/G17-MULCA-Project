import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useState } from "react";
import { initials } from "../console/Chat";
import {
  clearConnectResult,
  connectResult,
  linkedAccounts,
  removeLinked,
  savedAccount,
  startLinking,
  type LinkedAccounts,
  type Platform,
} from "../lib/account";
import { ApiError } from "../lib/api";
import { faCircleCheck, faLink } from "../lib/icons";

const NAMES: Record<Platform, string> = { discord: "Discord", slack: "Slack" };
const PROBLEMS: Record<string, string> = {
  cancelled: "Nothing was connected: the sign-in was cancelled.",
  expired: "The sign-in took too long. Press Connect again.",
  failed: "The platform did not confirm who you are. Try again in a minute.",
  not_set_up: "This Cadence server cannot connect that account yet.",
};

type Props = {
  /** Your name here, shown beside the account there. */
  displayName: string;
  /** Show only one platform (the Connect dialog shows the one the group picked). */
  only?: Platform;
};

/**
 * "You here = you there": connect your Discord or Slack account with the
 * platform's own sign-in, so Cadence knows Luca on Discord is Luca here
 * (identity_routes.py). Cadence gets only the name and picture.
 */
export function LinkedAccountsPanel({ displayName, only }: Props) {
  const [data, setData] = useState<LinkedAccounts | null>(null);
  const [busy, setBusy] = useState<Platform | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(() => {
    const result = connectResult();
    if (!result) return null;
    if (result.platform) return { ok: true, text: `${NAMES[result.platform]} connected: you are yourself there too.` };
    return { ok: false, text: PROBLEMS[result.error ?? ""] ?? PROBLEMS.failed! };
  });

  useEffect(() => {
    if (message) clearConnectResult();
    if (!savedAccount()) return;
    let live = true;
    linkedAccounts()
      .then((found) => live && setData(found))
      .catch(() => live && setData({ accounts: [], available: { discord: false, slack: false } }));
    return () => {
      live = false;
    };
  }, []);

  // Back from the platform's sign-in without finishing it: the browser shows
  // this page from its back/forward cache, "Opening…" and all. Ready again.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => event.persisted && setBusy(null);
    addEventListener("pageshow", onShow);
    return () => removeEventListener("pageshow", onShow);
  }, []);

  if (!savedAccount()) return null; // a guest has no profile to connect to: the personal code is their way
  const platforms = (only ? [only] : (["discord", "slack"] as Platform[]));

  async function connect(platform: Platform) {
    setBusy(platform);
    setMessage(null);
    try {
      location.assign(await startLinking(platform));
    } catch (err) {
      setMessage({ ok: false, text: err instanceof ApiError ? err.message : "Could not open the sign-in. Try again." });
      setBusy(null);
    }
  }

  async function disconnect(platform: Platform) {
    setBusy(platform);
    try {
      await removeLinked(platform);
      setData((d) => d && { ...d, accounts: d.accounts.filter((a) => a.platform !== platform) });
      setMessage({ ok: true, text: `${NAMES[platform]} disconnected.` });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof ApiError ? err.message : "Not disconnected. Try again." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="linked" aria-labelledby="linked-title">
      <h3 id="linked-title" className="linked__title">You on Discord and Slack</h3>
      <p className="muted small">
        Connect your account so your group sees you as {displayName} everywhere, and your tasks follow you. Cadence gets only your name and picture there.
      </p>
      <ul className="linked__list">
        {platforms.map((platform) => {
          const account = data?.accounts.find((a) => a.platform === platform);
          const available = data?.available[platform] ?? false;
          return (
            <li key={platform} className={`linked__row linked__row--${platform}`}>
              <span className="linked__platform">{NAMES[platform]}</span>
              {account ? (
                <>
                  <span className="linked__pair" aria-label={`${displayName} here is ${account.name} on ${NAMES[platform]}`}>
                    <span className="linked__face" aria-hidden="true">{initials(displayName)}</span>
                    <span className="linked__equals" aria-hidden="true">=</span>
                    {account.avatarUrl ? (
                      <img className="linked__face" src={account.avatarUrl} alt="" />
                    ) : (
                      <span className="linked__face linked__face--there" aria-hidden="true">{initials(account.name)}</span>
                    )}
                    <span className="linked__name">
                      <FontAwesomeIcon icon={faCircleCheck} aria-hidden="true" /> {account.name || "Connected"}
                    </span>
                  </span>
                  <button type="button" className="btn btn--link btn--small" disabled={busy !== null} onClick={() => void disconnect(platform)}>
                    {busy === platform ? "Disconnecting…" : "Disconnect"}
                  </button>
                </>
              ) : data === null ? (
                <span className="muted small">Checking…</span>
              ) : available ? (
                <button type="button" className="btn btn--primary btn--small" disabled={busy !== null} onClick={() => void connect(platform)}>
                  <FontAwesomeIcon icon={faLink} /> {busy === platform ? "Opening…" : `Connect ${NAMES[platform]}`}
                </button>
              ) : (
                <span className="muted small">Not available on this Cadence server yet.</span>
              )}
            </li>
          );
        })}
      </ul>
      {message && <p className={message.ok ? "form__ok" : "form__error"} role={message.ok ? "status" : "alert"}>{message.text}</p>}
    </section>
  );
}
