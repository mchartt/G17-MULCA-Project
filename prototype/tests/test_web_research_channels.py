"""
Cadence's web research as the three channels show it: the "searching" line on
the web and on Slack, "typing" on Discord, and links that open no previews.
The search itself lives in MUCA-Server (tests/coordinator/test_coordinator_web_research.py).
"""

from __future__ import annotations

from types import SimpleNamespace

import discord
import pytest

from mulca_discord.coordinator.bridge import CoordinatorBridge
from mulca_discord.dispatch import ReplyDispatcher, quiet_links
from mulca_discord.muca_client import COORDINATOR_EVENTS
from mulca_discord.slack.hub import SEARCHING, THINKING, SlackHub
from mulca_discord.web import WebHub, WebStore

ANSWER = "Si spegne dopo 15 minuti [1].\nFonti web:\n[1] Render FAQ — https://render.com/docs/faq"
QUIET = ANSWER.replace("https://render.com/docs/faq", "<https://render.com/docs/faq>")


def event(state, request_id=""):
    return {"event": "coordinator_activity", "state": state, "requestId": request_id}


def session(conversation_id, channel=None):
    return SimpleNamespace(scope=SimpleNamespace(conversation_id=conversation_id), replies=SimpleNamespace(channel=channel))


def test_the_client_forwards_the_event():
    assert "coordinator_activity" in COORDINATOR_EVENTS


@pytest.fixture
def web(tmp_path):
    hub = WebHub(WebStore(tmp_path / "w.db"), "ws://127.0.0.1:9/")
    group, member, _ = hub.create_group("Team", "Ada")
    frames = []

    async def record(group_id, data):
        frames.append(data)

    hub.broadcast = record
    return SimpleNamespace(hub=hub, group=group, member=member, frames=frames, session=session(group.conversation_id))


async def test_web_the_line_stays_until_the_last_search_ends(web):
    for data in (event("searching", "a"), event("searching"), event("idle", "a"), event("idle")):
        await web.hub._on_coordinator_event(web.session, data)
    assert web.frames == [{"type": "searching", "on": True}, {"type": "searching", "on": False}]


async def test_web_an_activity_is_not_the_answer_a_request_waits_for(web):
    import asyncio

    future = asyncio.get_running_loop().create_future()
    web.hub._waiting["a"] = future
    await web.hub._on_coordinator_event(web.session, event("searching", "a"))
    assert not future.done()


async def test_web_a_tab_opened_during_a_search_shows_it(web):
    await web.hub._on_coordinator_event(web.session, event("searching"))
    sent = []
    await web.hub._hello(SimpleNamespace(send_json=lambda data: _record(sent, data)), web.member)
    assert sent[0]["searching"] is True


async def _record(into, data):
    into.append(data)


async def test_slack_the_thinking_line_says_it_is_searching(monkeypatch):
    lines = {}

    class Api:
        async def post(self, channel, text, blocks=None):
            lines["1"] = text
            return "1"

        async def update(self, channel, ts, text, blocks=None):
            lines[ts] = text

    hub = SlackHub(Api(), "ws://127.0.0.1:9/")
    seen = []

    async def ask(channel, user, build):
        request_id = "r1"
        build(request_id)
        seen.append(lines["1"])
        await hub._on_coordinator_event(session("slack:C1"), event("searching", request_id))
        seen.append(lines["1"])
        await hub._on_coordinator_event(session("slack:C1"), event("idle", request_id))
        await hub._on_coordinator_event(session("slack:C1"), event("searching"))  # Cadence's own: no line here
        return {"ok": True, "text": ANSWER}

    monkeypatch.setattr(hub, "_ask", ask)
    await hub._answer_in_channel("C1", "U1", "Render?", False)
    assert seen == [THINKING, SEARCHING] and lines == {"1": ANSWER}


def test_discord_links_open_no_previews():
    assert quiet_links(ANSWER) == QUIET
    assert quiet_links("vedi https://example.org") == "vedi https://example.org"  # only Cadence's source lines


class Channel(discord.abc.Messageable):
    def __init__(self):
        self.sent, self.typed = [], 0

    async def _get_channel(self):
        return self

    async def send(self, content, **_):
        self.sent.append(content)
        return SimpleNamespace(content=content)

    async def typing(self):
        self.typed += 1


async def test_discord_an_unasked_answer_is_quiet_too():
    channel = Channel()
    await ReplyDispatcher(channel).on_delta(ANSWER, True)
    assert channel.sent == [QUIET]


async def test_discord_shows_typing_while_searching():
    channel = Channel()
    bridge = CoordinatorBridge.__new__(CoordinatorBridge)
    await bridge.on_event(session("channel:1", channel), event("searching"))
    await bridge.on_event(session("channel:1", channel), event("idle"))
    await bridge.on_event(session("channel:1", None), event("searching"))
    assert channel.typed == 1
