"""
Connected accounts: a person links their Discord or Slack account from the
web profile ("Connect Discord", "Connect Slack"), with the platform's own
sign-in, so Cadence knows that Luca on Discord is Luca on the web without
anyone typing a code (DECISIONS.md, 30/11).

    web_linked_account  one row per (person, platform): the platform's user id,
                        the name and picture the platform gave, when.

An account belongs to one person: linking it again from another web account
moves it there (the platform proved who is signing in now).

What travels to MUCA-Server is only the account's member id, the integer every
channel already uses for that person (a Discord user id; a Slack id turned
into an integer by slack/ids.py), with the coordinator command "account".

Only what the sign-in needs is asked: Discord `identify` (id, name, picture;
no email, no servers), Slack OpenID `openid profile`.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
import sqlite3
import time
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlencode

from ..coordinator.texts import SLACK_ID_BASE

PLATFORMS = ("discord", "slack")
STATE_SECONDS = 600  # ten minutes on the platform's page

SCHEMA = """
CREATE TABLE IF NOT EXISTS web_linked_account (
    user_id     INTEGER NOT NULL REFERENCES web_user(id) ON DELETE CASCADE,
    platform    TEXT NOT NULL,              -- 'discord' | 'slack'
    account_id  TEXT NOT NULL,              -- the platform's user id, as the platform writes it
    name        TEXT NOT NULL DEFAULT '',
    avatar_url  TEXT NOT NULL DEFAULT '',
    linked_at   REAL NOT NULL,
    PRIMARY KEY (user_id, platform),
    UNIQUE (platform, account_id)
);
"""

DISCORD_AUTHORIZE = "https://discord.com/oauth2/authorize"
DISCORD_TOKEN = "https://discord.com/api/oauth2/token"
DISCORD_ME = "https://discord.com/api/users/@me"
SLACK_AUTHORIZE = "https://slack.com/openid/connect/authorize"
SLACK_TOKEN = "https://slack.com/api/openid.connect.token"
SLACK_USERINFO = "https://slack.com/api/openid.connect.userInfo"


@dataclass(frozen=True, slots=True)
class LinkedAccount:
    platform: str
    account_id: str
    name: str = ""
    avatar_url: str = ""

    @property
    def member_id(self) -> int:
        return account_member_id(self.platform, self.account_id)

    def to_json(self) -> dict:
        return {"platform": self.platform, "name": self.name, "avatarUrl": self.avatar_url}


def account_member_id(platform: str, account_id: str) -> int:
    """
    The integer MUCA-Server uses for this account in every channel: a Discord
    user id as it is; a Slack id like "U07ABC12DEF" as slack/ids.py reads it.
    """
    if platform == "discord":
        if not account_id.isdigit():
            raise ValueError("A Discord user id is a number.")
        return int(account_id)
    if platform == "slack":
        if not account_id.isalnum():
            raise ValueError("A Slack user id is letters and digits.")
        return SLACK_ID_BASE + int(account_id.upper(), 36)
    raise ValueError(f"Unknown platform {platform!r}.")


class LinkedAccounts:
    def __init__(self, db: sqlite3.Connection, *, clock=time.time) -> None:
        self._db = db
        self._clock = clock
        self._db.executescript(SCHEMA)

    def link(self, user_id: int, account: LinkedAccount) -> int | None:
        """
        This person's account on that platform. Returns the id of the person
        who had this account before (it moves to this one), else None.
        """
        account_member_id(account.platform, account.account_id)  # refuses a malformed id
        with self._db:
            row = self._db.execute(
                "SELECT user_id FROM web_linked_account WHERE platform = ? AND account_id = ?",
                (account.platform, account.account_id),
            ).fetchone()
            previous = int(row[0]) if row and int(row[0]) != user_id else None
            self._db.execute(
                "DELETE FROM web_linked_account WHERE platform = ? AND (account_id = ? OR user_id = ?)",
                (account.platform, account.account_id, user_id),
            )
            self._db.execute(
                "INSERT INTO web_linked_account (user_id, platform, account_id, name, avatar_url, linked_at) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (user_id, account.platform, account.account_id, account.name[:80], account.avatar_url[:500], self._clock()),
            )
        return previous

    def of(self, user_id: int) -> list[LinkedAccount]:
        rows = self._db.execute(
            "SELECT platform, account_id, name, avatar_url FROM web_linked_account WHERE user_id = ? ORDER BY platform",
            (user_id,),
        ).fetchall()
        return [LinkedAccount(r[0], r[1], r[2], r[3]) for r in rows]

    def remove(self, user_id: int, platform: str) -> LinkedAccount | None:
        found = [a for a in self.of(user_id) if a.platform == platform]
        if not found:
            return None
        with self._db:
            self._db.execute("DELETE FROM web_linked_account WHERE user_id = ? AND platform = ?", (user_id, platform))
        return found[0]


# -- the sign-in round trip ----------------------------------------------------


def _sign(secret: str, value: str) -> str:
    return hmac.new(secret.encode(), value.encode(), hashlib.sha256).hexdigest()[:32]


def make_state(secret: str, user_id: int, platform: str, now: float | None = None) -> str:
    """
    A signed, ten-minute state naming the person and the platform: the
    platform sends it back to the callback, which is opened by the browser
    without the account token, so the state is what says who started it.
    """
    value = f"{platform}.{user_id}.{int(now if now is not None else time.time())}.{secrets.token_urlsafe(8)}"
    return f"{value}.{_sign(secret, value)}"


def read_state(secret: str, state: str, platform: str, now: float | None = None) -> int | None:
    """The person's id if the state is ours, for this platform, and fresh; else None."""
    value, _, signature = (state or "").rpartition(".")
    if not value or not secret or not hmac.compare_digest(_sign(secret, value), signature):
        return None
    try:
        named, user, issued, _nonce = value.split(".", 3)
        user_id, issued_at = int(user), int(issued)
    except ValueError:
        return None
    if named != platform:
        return None
    age = (now if now is not None else time.time()) - issued_at
    return user_id if 0 <= age <= STATE_SECONDS else None


def authorize_url(platform: str, client_id: str, redirect_uri: str, state: str) -> str:
    if platform == "discord":
        return DISCORD_AUTHORIZE + "?" + urlencode(
            {"client_id": client_id, "response_type": "code", "scope": "identify",
             "redirect_uri": redirect_uri, "state": state}
        )
    if platform == "slack":
        return SLACK_AUTHORIZE + "?" + urlencode(
            {"client_id": client_id, "response_type": "code", "scope": "openid profile",
             "redirect_uri": redirect_uri, "state": state, "nonce": secrets.token_urlsafe(12)}
        )
    raise ValueError(f"Unknown platform {platform!r}.")


def discord_account(user: dict[str, Any]) -> LinkedAccount:
    """Discord's /users/@me answer -> the account (id, the name people see, picture)."""
    account_id = str(user.get("id") or "")
    name = str(user.get("global_name") or user.get("username") or "")
    avatar = user.get("avatar")
    picture = f"https://cdn.discordapp.com/avatars/{account_id}/{avatar}.png?size=128" if avatar else ""
    return LinkedAccount("discord", account_id, name, picture)


def slack_account(info: dict[str, Any]) -> LinkedAccount:
    """Slack's openid.connect.userInfo answer -> the account."""
    account_id = str(info.get("https://slack.com/user_id") or info.get("sub") or "")
    return LinkedAccount("slack", account_id, str(info.get("name") or ""), str(info.get("picture") or ""))


async def discord_exchange(client_id: str, client_secret: str, code: str, redirect_uri: str) -> LinkedAccount:
    """The real round trip with Discord (aiohttp comes with discord.py; tests pass their own)."""
    import aiohttp

    async with aiohttp.ClientSession() as http:
        async with http.post(
            DISCORD_TOKEN,
            data={"client_id": client_id, "client_secret": client_secret, "grant_type": "authorization_code",
                  "code": code, "redirect_uri": redirect_uri},
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        ) as answer:
            token = await answer.json()
        access = token.get("access_token")
        if not access:
            raise RuntimeError(f"Discord refused the code: {token.get('error', 'no token')}")
        async with http.get(DISCORD_ME, headers={"Authorization": f"Bearer {access}"}) as answer:
            return discord_account(await answer.json())


async def slack_exchange(client_id: str, client_secret: str, code: str, redirect_uri: str) -> LinkedAccount:
    """The real round trip with Slack's "Sign in with Slack" (OpenID Connect)."""
    import aiohttp

    async with aiohttp.ClientSession() as http:
        async with http.post(
            SLACK_TOKEN,
            data={"client_id": client_id, "client_secret": client_secret, "code": code, "redirect_uri": redirect_uri},
        ) as answer:
            token = await answer.json()
        if not token.get("ok") or not token.get("access_token"):
            raise RuntimeError(f"Slack refused the code: {token.get('error', 'no token')}")
        async with http.get(SLACK_USERINFO, headers={"Authorization": f"Bearer {token['access_token']}"}) as answer:
            info = await answer.json()
        if not info.get("ok", True):
            raise RuntimeError(f"Slack did not say who signed in: {info.get('error')}")
        return slack_account(info)
