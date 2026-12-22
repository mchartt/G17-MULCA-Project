"""
The few Slack calls the hub needs, behind one small interface.

SlackApi is what hub.py talks to (a Protocol: any object with these methods).
SdkSlackApi is the real one, a thin wrapper over slack_sdk's AsyncWebClient.
The tests use a fake with the same methods, so the hub is tested without
Slack and without the network (the Adapter pattern: the hub never sees the
shape of Slack's own responses).
"""

from __future__ import annotations

import time
from typing import Any, Protocol
from urllib.parse import urlsplit

from ..attachments import MAX_BYTES
from ..names import unique_in_channel

DOWNLOAD_SECONDS = 30
ROSTER_SECONDS = 300  # how long a channel's member list is reused


class FileRefused(Exception):
    """Slack did not give the file to the bot (most likely the app has no files:read scope)."""


def is_slack_file(url: str) -> bool:
    """The bot's token is sent with the request: only ever to Slack itself, over https."""
    parts = urlsplit(url)
    return parts.scheme == "https" and (parts.hostname or "").endswith(".slack.com")


class SlackApi(Protocol):
    bot_user: str  # the bot's own Slack user id, e.g. "U0BOT"
    # Optional: is_me(user) -> bool, when the bot has one user id per workspace
    # (workspaces.py). Without it the hub compares with bot_user.

    async def post(self, channel: str, text: str, blocks: list[dict] | None = None) -> str:
        """Post in the channel; returns the message's timestamp (its id on Slack)."""
        ...

    async def update(self, channel: str, ts: str, text: str, blocks: list[dict] | None = None) -> None: ...

    async def ephemeral(self, channel: str, user: str, text: str) -> None:
        """A message only this user sees."""
        ...

    async def roster(self, channel: str) -> dict[str, str]:
        """The people in the channel (no bots): Slack user id -> name."""
        ...

    async def channels(self) -> list[str]:
        """The channels the bot is a member of (public and private), by id."""
        ...

    async def place(self, channel: str) -> dict[str, str]:
        """What the channel and its workspace are called ({} when Slack does not say)."""
        ...

    async def download(self, channel: str, url: str) -> bytes:
        """A file shared in the channel (its url_private). Raises FileRefused if Slack does not give it."""
        ...


class SdkSlackApi:
    def __init__(self, client: Any) -> None:
        self._client = client  # slack_sdk.web.async_client.AsyncWebClient
        self.bot_user = ""
        self.team_id = ""  # the workspace this token belongs to (workspaces.py)
        self.team_name = ""
        self._rosters: dict[str, tuple[float, dict[str, str]]] = {}
        self._names: dict[str, str | None] = {}  # user id -> name, None for a bot

    async def start(self) -> None:
        """Ask Slack who the bot is and in which workspace (also checks the token)."""
        me = await self._client.auth_test()
        self.bot_user = me["user_id"]
        self.team_id = me.get("team_id", "") or ""
        self.team_name = me.get("team", "") or ""

    async def post(self, channel: str, text: str, blocks: list[dict] | None = None) -> str:
        response = await self._client.chat_postMessage(channel=channel, text=text, blocks=blocks, unfurl_links=False)
        return response["ts"]

    async def update(self, channel: str, ts: str, text: str, blocks: list[dict] | None = None) -> None:
        await self._client.chat_update(channel=channel, ts=ts, text=text, blocks=blocks)

    async def post_as(self, channel: str, text: str, username: str, icon_url: str | None = None) -> str:
        """
        Post under another name and picture (a message written on the web or
        on Discord, shown as its author). Needs chat:write.customize; Slack
        still marks it as an app message. Raises if Slack refuses.
        """
        extra = {"icon_url": icon_url} if icon_url else {}
        response = await self._client.chat_postMessage(
            channel=channel, text=text, username=username, unfurl_links=False, **extra
        )
        return response["ts"]

    async def ephemeral(self, channel: str, user: str, text: str) -> None:
        await self._client.chat_postEphemeral(channel=channel, user=user, text=text)

    async def download(self, channel: str, url: str) -> bytes:
        """
        The bytes of a file. Without the files:read scope Slack does not say
        no: it redirects to its sign-in page, so a redirect is a refusal.
        """
        import aiohttp

        if not is_slack_file(url):
            raise FileRefused("not a file kept by Slack")
        timeout = aiohttp.ClientTimeout(total=DOWNLOAD_SECONDS)
        # trust_env: the same proxy settings as every other call.
        async with aiohttp.ClientSession(timeout=timeout, trust_env=True) as session:
            headers = {"Authorization": f"Bearer {self._client.token}"}
            async with session.get(url, headers=headers, allow_redirects=False) as response:
                if response.status != 200:
                    raise FileRefused(f"Slack answered {response.status}")
                data = await response.content.read(MAX_BYTES + 1)
                while len(data) <= MAX_BYTES and (more := await response.content.read(MAX_BYTES + 1 - len(data))):
                    data += more
        if len(data) > MAX_BYTES:
            raise ValueError("the file is larger than what is read")
        return data

    async def roster(self, channel: str) -> dict[str, str]:
        cached = self._rosters.get(channel)
        if cached and time.monotonic() - cached[0] < ROSTER_SECONDS:
            return cached[1]
        members = (await self._client.conversations_members(channel=channel, limit=200))["members"]
        roster = {}
        for user in members:
            name = await self._name(user)
            if name is not None:
                roster[user] = name
        # Two people with the same name are two names for the model (names.py).
        roster = unique_in_channel(roster)
        self._rosters[channel] = (time.monotonic(), roster)
        return roster

    async def channels(self) -> list[str]:
        found: list[str] = []
        cursor = None
        while True:
            response = await self._client.users_conversations(
                types="public_channel,private_channel", exclude_archived=True, limit=200, cursor=cursor
            )
            found += [channel["id"] for channel in response.get("channels", [])]
            cursor = (response.get("response_metadata") or {}).get("next_cursor")
            if not cursor:
                return found

    async def place(self, channel: str) -> dict[str, str]:
        """What the members see this channel called: {"name": "#general", "server": the workspace}."""
        info = (await self._client.conversations_info(channel=channel)).get("channel") or {}
        return {"name": f"#{info['name']}", "server": self.team_name} if info.get("name") else {}

    async def _name(self, user: str) -> str | None:
        if user not in self._names:
            info = (await self._client.users_info(user=user))["user"]
            profile = info.get("profile", {})
            name = profile.get("display_name") or info.get("real_name") or info.get("name") or "member"
            self._names[user] = None if info.get("is_bot") or info.get("deleted") else name
        return self._names[user]
