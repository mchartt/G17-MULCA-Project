"""
Matteo, 20/11: Discord and Slack answer messages for Cadence like the web app
(addressing.for_cadence, command "ask"), show that Cadence is working, and
never lose a late answer. The server's model is faked here: these tests prove
the routing and delivery, not what a real model answers.
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from types import SimpleNamespace

import pytest

from mulca_discord.attachments import AttachmentText
from mulca_discord.coordinator.bridge import ASK_SLOW, CoordinatorBridge
from mulca_discord.slack.api import FileRefused, SdkSlackApi, is_slack_file
from mulca_discord.slack.hub import NO_FILE_ACCESS, SlackHub

from .test_slack import CHIARA, FakeSlack


class Channel:
    def __init__(self) -> None:
        self.id = 42
        self.sent: list[str] = []
        self.typing_used = 0

    async def send(self, text, **_):
        self.sent.append(text)

    @asynccontextmanager
    async def typing(self):
        self.typing_used += 1
        yield


def make_bridge(answers):
    link = SimpleNamespace(text_channel_id=42)
    bot = SimpleNamespace(roster_text=lambda link: {1: "Ada", 2: "Bruno"})
    bridge = CoordinatorBridge(SimpleNamespace(bots=[bot], link_for_channel=lambda cid: (bot, link) if cid == 42 else None))
    asked = []

    async def send_to(channel_id, request_id, message, **_):
        asked.append((message.args, request_id, message.member_id))
        return answers.pop(0)

    bridge._send_to = send_to
    return bridge, asked


async def test_a_call_to_cadence_is_answered_in_the_channel_while_typing_shows():
    bridge, asked = make_bridge([{"event": "coordinator_notice", "ok": True, "text": "Hai una task: **Frontend Application**."}])
    channel = Channel()
    assert await bridge.chat(channel, 1, "Oii Cadence, controlla le mie task.") is True
    assert asked[0][0]["question"] == "controlla le mie task." and asked[0][2] == 1  # the author's id: who asks
    assert channel.sent == ["Hai una task: **Frontend Application**."] and channel.typing_used == 1


async def test_talk_about_cadence_is_offered_as_maybe_and_silence_posts_nothing():
    bridge, asked = make_bridge([{"event": "coordinator_notice", "ok": True, "text": ""}])
    channel = Channel()
    assert await bridge.chat(channel, 1, "Secondo me Cadence è inutile") is True
    assert asked[0][0]["question"] == "Secondo me Cadence è inutile" and asked[0][0]["maybe"] is True
    assert channel.sent == [] and channel.typing_used == 0


async def test_a_message_not_for_cadence_goes_on_as_before():
    bridge, asked = make_bridge([])
    assert await bridge.chat(Channel(), 1, "ci vediamo domani alle 10") is False and asked == []
    other = Channel()
    other.id = 7  # not a linked channel
    assert await bridge.chat(other, 1, "Cadence, ciao") is False


async def test_an_at_mention_of_the_bot_is_a_call():
    bridge, asked = make_bridge([{"event": "coordinator_notice", "ok": True, "text": "Eccomi."}])
    channel = Channel()
    assert await bridge.chat(channel, 1, "@MULCA mi senti?", tagged=True) is True
    assert "maybe" not in asked[0][0] and channel.sent == ["Eccomi."]


async def test_a_late_answer_is_posted_when_it_comes():
    bridge, asked = make_bridge([None])
    channel = Channel()
    await bridge.chat(channel, 1, "Cadence, sono al 30%.")
    assert channel.sent == [ASK_SLOW]
    request_id = asked[0][1]
    await bridge.on_event(SimpleNamespace(), {"event": "coordinator_notice", "ok": True, "text": "Card pronta.", "requestId": request_id})
    await bridge.on_event(SimpleNamespace(), {"event": "coordinator_notice", "ok": True, "text": "Card pronta.", "requestId": request_id})
    assert channel.sent == [ASK_SLOW, "Card pronta."]


async def test_a_follow_up_right_after_an_answer_is_offered_as_maybe():
    bridge, asked = make_bridge([
        {"event": "coordinator_notice", "ok": True, "text": "Frontend Application è al 0%."},
        {"event": "coordinator_notice", "ok": True, "text": "Card pronta: confermala."},
    ])
    channel = Channel()
    await bridge.chat(channel, 1, "Cadence, com'è la mia task?")
    # A follow-up is asked in the background AND sent on as user_text (False):
    # the proactive judge still reads it; R10 on the server stops a second reply.
    assert await bridge.chat(channel, 1, "sono al 30%") is False
    await bridge.wait_for_answers()
    assert asked[1][0]["question"] == "sono al 30%" and asked[1][0]["maybe"] is True


class Slack:
    bot_user = "U0BOT"

    def __init__(self) -> None:
        self.posts: list[str] = []

    async def post(self, channel, text, blocks=None):
        self.posts.append(text)
        return str(len(self.posts))

    async def update(self, channel, ts, text, blocks=None):
        self.posts[int(ts) - 1] = text

    async def roster(self, channel):
        return {"U1": "Ada", "U2": "Bruno"}


def make_slack(answers):
    from mulca_discord.slack import SlackHub

    api = Slack()
    hub = SlackHub(api, "ws://unused")
    asked = []

    async def fake_ask(channel, user, build):
        message = build("req-%d" % len(asked))
        asked.append(message)
        return answers.pop(0)

    hub._ask = fake_ask
    return hub, api, asked


async def test_slack_shows_thinking_then_the_answer_in_its_place():
    from mulca_discord.slack.hub import THINKING

    hub, api, asked = make_slack([None])
    await hub.on_message({"type": "message", "channel": "C1", "user": "U1", "text": "Oii Cadence, sono al 30%."})
    assert api.posts == [THINKING] and asked[0].args["question"] == "sono al 30%."
    await hub._on_coordinator_event(
        SimpleNamespace(scope=SimpleNamespace(conversation_id="slack:C1")),
        {"event": "coordinator_notice", "ok": True, "text": "Card pronta: **30%**.", "requestId": "req-0"},
    )
    assert api.posts == ["Card pronta: *30%*."]  # Slack's bold


async def test_slack_talk_about_cadence_stays_silent():
    hub, api, asked = make_slack([{"event": "coordinator_notice", "ok": True, "text": ""}])
    await hub.on_message({"type": "message", "channel": "C1", "user": "U1", "text": "Mannaggia mi sa che cadence non basta"})
    assert asked[0].args["maybe"] is True and api.posts == []


async def test_discord_says_unavailable_when_the_server_fails_not_that_an_answer_will_come():
    bridge, _ = make_bridge([{"event": "coordinator_notice", "ok": False, "text": "The coordinator is not available right now."}])
    channel = Channel()
    await bridge.chat(channel, 1, "Cadence, mi senti?")
    assert channel.sent == ["The coordinator is not available right now."] and bridge._late == {}


async def test_discord_gives_up_on_a_late_answer_that_never_comes():
    from mulca_discord.coordinator.bridge import UNAVAILABLE

    bridge, asked = make_bridge([None])
    channel = Channel()
    await bridge.chat(channel, 1, "Cadence, sono al 30%.")
    await bridge.give_up(asked[0][1])
    assert channel.sent == [ASK_SLOW, UNAVAILABLE]


async def test_slack_thinking_line_becomes_unavailable_if_no_answer_comes():
    from mulca_discord.slack.hub import UNAVAILABLE

    hub, api, asked = make_slack([None])
    await hub.on_message({"type": "message", "channel": "C1", "user": "U1", "text": "Cadence, sono al 30%."})
    await hub.give_up("req-0")
    assert api.posts == [UNAVAILABLE]


# ----------------------------------------------------------------------
# Files shared in a channel (21/12)
# ----------------------------------------------------------------------

MINUTES = AttachmentText("minutes.pdf", "Budget due 20 November.", 23)
PHOTO = AttachmentText("photo.png", "", 0, readable=False)


async def test_a_file_shared_on_discord_goes_to_cadence_which_may_stay_silent():
    bridge, asked = make_bridge([{"ok": True, "text": "The budget is due on the 20th."}, {"ok": True, "text": ""}])
    channel = Channel()
    assert await bridge.chat(channel, 1, "here are the minutes", files=[MINUTES]) is True
    args = asked[0][0]
    assert args["files"][0]["text"] == "Budget due 20 November." and args["unasked"] is True and "maybe" not in args
    assert channel.sent == ["The budget is due on the 20th."] and channel.typing_used == 1
    assert await bridge.chat(channel, 1, "", files=[MINUTES]) is True  # not about the project: silence
    assert len(channel.sent) == 1


async def test_a_photo_between_members_is_an_ordinary_message_on_discord():
    bridge, asked = make_bridge([])
    assert await bridge.chat(Channel(), 1, "us at the lab", files=[PHOTO]) is False and asked == []


class SlackWithFiles(FakeSlack):
    def __init__(self, refuse=False) -> None:
        super().__init__()
        self.refuse, self.downloads = refuse, []

    async def download(self, channel, url) -> bytes:
        self.downloads.append((channel, url))
        if self.refuse:
            raise FileRefused("302")
        return b"Budget due 20 November."


def slack_message(text="", name="minutes.txt", **file):
    return {"type": "message", "subtype": "file_share", "channel": "C1", "user": CHIARA, "text": text,
            "files": [{"name": name, "size": 23, "url_private": "https://files.slack.com/f/1", **file}]}


def slack_hub(slack, *answers):
    hub, asked = SlackHub(slack, "ws://unused"), []

    async def ask(channel, user, build, **_):
        asked.append(build("r1").args)
        return answers[len(asked) - 1]

    async def run(channel, action):
        asked.append("chat")

    hub._ask, hub._run = ask, run
    return hub, asked


async def test_a_file_shared_on_slack_is_downloaded_and_goes_to_cadence():
    slack = SlackWithFiles()
    hub, asked = slack_hub(slack, {"ok": True, "text": "Read."}, {"ok": True, "text": "Read again."})
    await hub.on_message(slack_message())
    assert slack.downloads == [("C1", "https://files.slack.com/f/1")]
    assert asked[0]["files"][0] == {"name": "minutes.txt", "text": "Budget due 20 November.", "chars": 23, "readable": True}
    assert [p["text"] for p in slack.posts] == ["Read."]  # no "thinking" line: it could have stayed silent
    await hub.on_message(slack_message("Cadence, what changes?"))
    assert asked[1]["question"] == "what changes?" and "unasked" not in asked[1]


async def test_without_the_slack_permission_cadence_says_so_once_and_still_answers_words():
    slack = SlackWithFiles(refuse=True)
    hub, asked = slack_hub(slack)
    await hub.on_message(slack_message())
    await hub.on_message(slack_message("the minutes are here"))
    assert [p["text"] for p in slack.posts] == [NO_FILE_ACCESS]
    assert asked == ["chat"]  # the second message's words go on as an ordinary message


async def test_slack_pictures_and_files_kept_elsewhere_are_not_downloaded():
    slack = SlackWithFiles()
    hub, asked = slack_hub(slack)
    await hub.on_message(slack_message(name="photo.png"))
    await hub.on_message(slack_message(name="plan.docx", mode="external", url_private="https://docs.google.com/d/1"))
    assert slack.downloads == [] and slack.posts == [] and asked == []


async def test_the_bot_token_is_only_ever_sent_to_slack():
    api = SdkSlackApi(SimpleNamespace(token="unused"))
    for url in ("https://evil.example/f", "http://files.slack.com/f", "https://files.slack.com.evil.example/f", ""):
        with pytest.raises(FileRefused):
            await api.download("C1", url)
    assert is_slack_file("https://files.slack.com/files-pri/T1-F1/minutes.pdf")


async def test_a_slack_download_reads_the_file_and_takes_the_sign_in_redirect_as_a_refusal(monkeypatch):
    from aiohttp import web

    from mulca_discord.slack import api as slack_api

    seen = []

    async def give(request):
        seen.append(request.headers.get("Authorization"))
        if request.path == "/signin":
            raise web.HTTPFound("/page")
        return web.Response(body=b"x" * (30 if request.path == "/big" else 10))

    app = web.Application()
    app.router.add_get("/{name}", give)
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    base = f"http://127.0.0.1:{runner.addresses[0][1]}"
    monkeypatch.setattr(slack_api, "is_slack_file", lambda url: True)  # a local stand-in for files.slack.com
    monkeypatch.setattr(slack_api, "MAX_BYTES", 20)
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    api = SdkSlackApi(SimpleNamespace(token="unused"))
    try:
        assert await api.download("C1", f"{base}/file") == b"x" * 10
        with pytest.raises(FileRefused):
            await api.download("C1", f"{base}/signin")
        with pytest.raises(ValueError):
            await api.download("C1", f"{base}/big")
    finally:
        await runner.cleanup()
    assert seen == ["Bearer unused"] * 3  # the redirect was not followed


async def test_a_photo_sent_to_cadence_on_slack_is_shown_to_it():
    import io

    from PIL import Image

    data = io.BytesIO()
    Image.new("RGB", (30, 30), "white").save(data, "PNG")
    slack = SlackWithFiles()

    async def download(channel, url):
        return data.getvalue()

    slack.download = download
    hub, asked = slack_hub(slack, {"ok": True, "text": "Read."})
    await hub.on_message(slack_message("Cadence, what is on the board?", name="board.png"))
    assert asked[0]["files"][0]["pictures"][0].startswith("data:image/jpeg;base64,")
