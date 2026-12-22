"""
How each channel waits for the coordinator's answer (mulca_discord/answers.py).
The waiting, the late answers and the background answers are one shared piece;
what a member sees when something goes wrong is each channel's own, and these
tests keep it so. MUCA-Server is faked: they prove the delivery, not a model.
"""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from mulca_discord.slack.hub import UNAVAILABLE as SLACK_UNAVAILABLE
from mulca_discord.slack.hub import THINKING, SlackHub
from mulca_discord.web.hub import UNAVAILABLE as WEB_UNAVAILABLE
from mulca_discord.web.hub import WebHub
from mulca_discord.web.store import WebStore

from .test_cadence_chat_channels import ASK_SLOW, Channel, Slack, make_bridge, make_slack
from .test_coordinator_discord import a_bridge_whose_server

LIMIT = 50


@pytest.fixture
def web(tmp_path):
    hub = WebHub(WebStore(tmp_path / "w.db"), "ws://127.0.0.1:9/")
    group, member, _ = hub.create_group("Team", "Ada")
    return SimpleNamespace(hub=hub, group=group, member=member)


def said_on_web(web) -> list[str]:
    return [m.text for m in web.hub.store.history(web.group.id) if m.member_id is None]


# One late answer more than the limit: what happens to the oldest.


async def test_discord_forgets_the_oldest_late_answer_in_silence():
    bridge, asked = make_bridge([None] * (LIMIT + 1))
    channel = Channel()
    for _ in range(LIMIT + 1):
        await bridge.chat(channel, 1, "Cadence, sono al 30%.")
    assert len(bridge._late) == LIMIT and asked[0][1] not in bridge._late
    assert channel.sent == [ASK_SLOW] * (LIMIT + 1)


async def test_slack_forgets_the_oldest_late_answer_in_silence():
    hub, api, _ = make_slack([None] * (LIMIT + 1))
    for _ in range(LIMIT + 1):
        await hub.on_message({"type": "message", "channel": "C1", "user": "U1", "text": "Cadence, sono al 30%."})
    assert len(hub._late) == LIMIT and "req-0" not in hub._late
    assert api.posts == [THINKING] * (LIMIT + 1)


async def test_web_says_the_oldest_late_answer_failed_and_the_banner_counts_it(web):
    async def command(member, name, args, request_id=None):
        return {"type": "notice", "ok": False, "text": "still working", "late": True}

    web.hub.command = command
    for _ in range(LIMIT + 1):
        await web.hub._answer_in_chat(web.member, "sono al 30%")
    assert len(web.hub._late) == LIMIT and web.hub._thinking[web.group.id] == LIMIT
    assert said_on_web(web) == [WEB_UNAVAILABLE]


# The server cannot be reached, or stays silent.


async def lost(*_, **__):
    raise ConnectionError("down")


async def silent(*_, **__):
    pass


async def test_web_a_lost_connection_is_a_notice_and_nothing_stays_waiting(web):
    web.hub.registry.run = lost
    assert await web.hub.command(web.member, "state") == {"type": "notice", "ok": False, "text": WEB_UNAVAILABLE}
    assert web.hub._waiting == {}


async def test_web_an_unexpected_error_is_raised_to_the_caller(web):
    async def broken(*_, **__):
        raise ValueError("a bug")

    web.hub.registry.run = broken
    with pytest.raises(ValueError):
        await web.hub.command(web.member, "state")
    assert web.hub._waiting == {}


async def test_web_a_silent_server_is_said_to_be_late(web, monkeypatch):
    monkeypatch.setattr("mulca_discord.web.hub.ANSWER_TIMEOUT_SECONDS", 0.05)
    web.hub.registry.run = silent
    answer = await web.hub.command(web.member, "state")
    assert answer["late"] is True and answer["ok"] is False and web.hub._waiting == {}


async def test_slack_a_lost_connection_is_a_notice_and_a_silent_server_is_not(monkeypatch):
    monkeypatch.setattr("mulca_discord.slack.hub.ANSWER_TIMEOUT_SECONDS", 0.05)
    hub = SlackHub(Slack(), "ws://unused")
    hub.registry.run = lost
    assert await hub.on_command("C1", "U1", "plan") == SLACK_UNAVAILABLE
    hub.registry.run = silent
    assert "still working" in await hub.on_command("C1", "U1", "plan")
    assert hub._waiting == {}


async def test_discord_a_lost_connection_is_a_notice_only_for_a_chat_message():
    bridge = a_bridge_whose_server(lost)
    message = SimpleNamespace(event="coordinator_command")
    assert await bridge._send_to(42, "a", message) is None
    assert (await bridge._send_to(42, "b", message, errors_as_notice=True))["ok"] is False
    assert bridge._waiting == {}
