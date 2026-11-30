"""
A message from the group's other channels shows under its author's name and
picture (mirror_look.py, DECISIONS.md 30/11): on Discord through the
channel's Cadence webhook, on Slack with chat:write.customize; without the
permission, the old one-line copy. Fake Discord and Slack objects.
"""

from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

import discord

from mulca_discord.coordinator.bridge import CoordinatorBridge
from mulca_discord.coordinator.mirror_look import (
    AVATAR_COLOURS,
    OWN_WEBHOOK_IDS,
    WEBHOOK_NAME,
    author_name,
    avatar_url,
    colour_index,
    initial,
)
from mulca_discord.slack.hub import SlackHub

FROM_WEB = {"event": "coordinator_mirror", "channel": "web", "speaker": 100_000_001, "speakerName": "Ada Rossi", "text": "ci sono", "at": 0}
FROM_SLACK = {**FROM_WEB, "channel": "slack", "speaker": (1 << 62) + 5, "speakerName": "Luca"}
CADENCE = {**FROM_WEB, "channel": "discord", "speaker": 0, "speakerName": "Cadence"}
PUBLIC = Path(__file__).resolve().parents[1] / "webapp" / "public"


def test_the_copy_names_its_author_and_where_it_was_written():
    assert author_name(FROM_WEB, for_discord=True) == "Ada Rossi · web"
    assert author_name(FROM_SLACK, for_discord=False) == "Luca · Slack"
    assert author_name(CADENCE, for_discord=True) == "Cadence"
    # Discord refuses webhook names with "discord" in them: a copy from another
    # Discord channel of the group, or a member called so, still posts.
    other = {**FROM_WEB, "channel": "discord", "speakerName": "discord_fan"}
    assert "discord" not in author_name(other, for_discord=True).lower()
    assert author_name(other, for_discord=False) == "discord_fan · Discord"
    assert len(author_name({**FROM_WEB, "speakerName": "x" * 200}, for_discord=True)) == 80
    assert author_name({**FROM_WEB, "speakerName": ""}, for_discord=True) == "A member · web"


def test_the_picture_is_an_initial_in_a_stable_colour_that_exists():
    assert initial("élodie") == "E" and initial("  ") == "#" and initial("123") == "#"
    assert colour_index("Ada Rossi") == colour_index("Ada Rossi")
    assert {colour_index(n) for n in ("Ada", "Bruno", "Chiara", "Dario", "Eva", "Fabio", "Gaia")} != {0}
    url = avatar_url(FROM_WEB, "https://cadence.example/")
    assert url == f"https://cadence.example/brand/avatars/A-{colour_index('Ada Rossi')}.png"
    assert avatar_url(CADENCE, "https://c.example") == "https://c.example/brand/cadence-icon-512.png"
    assert avatar_url(FROM_WEB, None) is None
    # Every picture a copy can point to is in the web app's public files.
    for letter in [chr(c) for c in range(65, 91)] + ["hash"]:
        for colour in range(AVATAR_COLOURS):
            assert (PUBLIC / "brand" / "avatars" / f"{letter}-{colour}.png").is_file()
    assert (PUBLIC / "brand" / "cadence-icon-512.png").is_file()


# -- Discord: the channel's Cadence webhook ------------------------------------


class FakeHook:
    def __init__(self, hook_id=77, name=WEBHOOK_NAME, token="t") -> None:
        self.id, self.name, self.token, self.sent = hook_id, name, token, []

    async def send(self, **kwargs):
        self.sent.append(kwargs)


class FakeChannel:
    def __init__(self, hooks=(), may_manage=True) -> None:
        self.id, self._hooks, self.may_manage, self.made, self.plain = 42, list(hooks), may_manage, [], []

    async def webhooks(self):
        if not self.may_manage:
            raise discord.Forbidden(SimpleNamespace(status=403, reason="Forbidden"), "Missing Permissions")
        return self._hooks

    async def create_webhook(self, *, name, avatar=None, reason=None):
        hook = FakeHook(hook_id=99, name=name)
        self.made.append((name, avatar is not None))
        return hook

    async def send(self, text, **kwargs):
        self.plain.append(text)


def session_for(channel):
    return SimpleNamespace(replies=SimpleNamespace(channel=channel), scope=SimpleNamespace(conversation_id="channel:42"))


async def test_discord_shows_the_copy_as_its_author_through_one_cadence_webhook(monkeypatch):
    monkeypatch.setenv("CADENCE_APP_URL", "https://app.example")
    bridge, channel = CoordinatorBridge(SimpleNamespace()), FakeChannel()
    await bridge.on_event(session_for(channel), FROM_WEB)
    await bridge.on_event(session_for(channel), FROM_SLACK)
    assert channel.made == [(WEBHOOK_NAME, True)]  # made once, with Cadence's picture
    hook = bridge._hooks[42]
    assert [m["username"] for m in hook.sent] == ["Ada Rossi · web", "Luca · Slack"]
    assert hook.sent[0]["content"] == "ci sono"
    assert hook.sent[0]["avatar_url"].startswith("https://app.example/brand/avatars/A-")
    assert channel.plain == []
    # Its messages are Cadence's copies: runtime.py never copies them back.
    assert 99 in OWN_WEBHOOK_IDS


async def test_discord_reuses_the_webhook_made_before_a_restart():
    old = FakeHook(hook_id=55)
    bridge, channel = CoordinatorBridge(SimpleNamespace()), FakeChannel(hooks=[FakeHook(hook_id=1, name="Other bot"), old])
    await bridge.on_event(session_for(channel), FROM_WEB)
    assert channel.made == [] and len(old.sent) == 1 and 55 in OWN_WEBHOOK_IDS


async def test_without_manage_webhooks_the_copy_is_the_old_line():
    bridge, channel = CoordinatorBridge(SimpleNamespace()), FakeChannel(may_manage=False)
    await bridge.on_event(session_for(channel), FROM_WEB)
    await bridge.on_event(session_for(channel), FROM_WEB)
    assert len(channel.plain) == 2 and "Ada Rossi" in channel.plain[0]
    assert 42 in bridge._no_hooks  # asked once, not at every message


# -- Slack: chat:write.customize -----------------------------------------------


class FakeSlack:
    bot_user = "UBOT"

    def __init__(self, customize=True) -> None:
        self.customize, self.posts, self.custom = customize, [], []

    async def post(self, channel, text, blocks=None):
        self.posts.append((channel, text))
        return "1.0"

    async def post_as(self, channel, text, username, icon_url=None):
        if not self.customize:
            raise RuntimeError("missing_scope")
        self.custom.append((channel, text, username, icon_url))
        return "1.1"


async def test_slack_shows_the_copy_as_its_author_or_falls_back_once(monkeypatch):
    monkeypatch.setenv("CADENCE_APP_URL", "https://app.example")
    api = FakeSlack()
    hub = SlackHub(api, "ws://unused")
    await hub._show_mirror("C1", FROM_WEB)
    assert api.custom == [("C1", "ci sono", "Ada Rossi · web", f"https://app.example/brand/avatars/A-{colour_index('Ada Rossi')}.png")]
    assert api.posts == []
    # No chat:write.customize in this workspace: the old line, and no retry.
    plain = FakeSlack(customize=False)
    hub = SlackHub(plain, "ws://unused")
    await hub._show_mirror("C2", FROM_WEB)
    await hub._show_mirror("C2", FROM_WEB)
    assert len(plain.posts) == 2 and "Ada Rossi" in plain.posts[0][1]
