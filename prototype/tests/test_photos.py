"""A photo on Discord or Slack without Cadence's name: who decides, and what is opened."""

import io
from types import SimpleNamespace

from PIL import Image

from mulca_discord.addressing import FollowUps, call
from mulca_discord.attachments import AttachmentText
from mulca_discord.photos import PHOTO_SECONDS, RecentPhotos, asked_to_look

from .test_cadence_chat_channels import Channel, SlackWithFiles, make_bridge, slack_hub, slack_message

PHOTO = SimpleNamespace(filename="board.png")
NOTES = SimpleNamespace(filename="notes.pdf")
NAMES = ["Ada Rossi", "Bruno Neri"]


class Room:
    """One channel with a clock, as the two adapters use it."""

    def __init__(self) -> None:
        self.now = 1000.0
        self.photos = RecentPhotos(clock=lambda: self.now)
        self.follow_ups = FollowUps(clock=lambda: self.now)

    def says(self, text, *files, member=1, tagged=False):
        return self.photos.candidate("c", text, list(files), follow_ups=self.follow_ups, member=member, member_names=NAMES, tagged=tagged)

    def cadence_answers(self, member=1) -> None:
        self.follow_ups.asked("c", member)
        self.follow_ups.answered("c")


def test_a_photo_with_words_for_nobody_in_particular_is_put_to_the_server():
    found = Room().says("cosa c'è scritto qui?", PHOTO)
    assert found.files == [PHOTO] and found.args == {"said": "cosa c'è scritto qui?", "photos": ["board.png"]}


def test_a_photo_for_the_others_is_never_put_to_the_server():
    room = Room()
    for text in ("Bruno, ti piace?", "@Bruno che ne pensi?", "raga guardate qui", "che ne dite?", ""):
        assert room.says(text, PHOTO) is None, text
    assert room.says("Cadence, cosa vedi?", PHOTO) is None  # already read as before: no question needed
    assert room.says("ecco gli appunti", NOTES) is None


def test_after_cadence_answered_a_photo_needs_no_words():
    room = Room()
    room.cadence_answers(member=1)
    assert room.says("", PHOTO).args["after_cadence"] is True
    assert room.says("", PHOTO, member=2) is None  # it was talking with someone else


def test_a_later_message_can_be_about_the_photo_above():
    room = Room()
    assert room.says("", PHOTO) is None
    room.now += 60
    assert room.says("puoi leggere la foto sopra?", member=2).args["earlier"] is True
    assert room.says("Cadence, guarda questa", member=2).files == [PHOTO]
    assert room.says("domani ci sono", member=2) is None  # nothing about a photo: no call
    room.now += PHOTO_SECONDS
    assert room.says("puoi leggere la foto sopra?") is None


async def test_only_a_clear_yes_opens_the_photo():
    candidate = Room().says("che errore è?", PHOTO)
    for answer, opened in (({"look": True}, True), ({"look": False}, False), ({"ok": False, "text": "down"}, False), (None, False)):

        async def ask(_args, answer=answer):
            return answer

        assert await asked_to_look(candidate, ask) is opened


def test_what_is_said_to_the_group_is_not_offered_to_cadence():
    assert call("che ne dite di migliorare Cadence") is None  # was lost: two lists shared one name
    assert call("qualcuno ha provato Cadence") is None
    assert call("Cadence, che ne dite?") is not None  # a clear call stays one


async def test_on_discord_a_yes_shows_the_photo_and_a_no_leaves_the_message_alone():
    bridge, asked = make_bridge([{"ok": True, "text": "", "look": False}, {"ok": True, "text": "", "look": True}, {"ok": True, "text": "It says 20/11."}])
    channel = Channel()
    assert await bridge.photo_asked(channel, 1, "noi in lab", [PHOTO]) is None
    assert await bridge.photo_asked(channel, 1, "che data c'è?", [PHOTO]) == [PHOTO]
    assert asked[1][0]["photos"] == ["board.png"]
    read = AttachmentText("board.png", "", 0, readable=False, pictures=("data:image/jpeg;base64,AA==",))
    assert await bridge.chat(channel, 1, "che data c'è?", tagged=True, files=[read]) is True
    assert "unasked" not in asked[2][0] and channel.sent == ["It says 20/11."]


class SlackWithPhoto(SlackWithFiles):
    async def download(self, channel, url) -> bytes:
        await super().download(channel, url)
        data = io.BytesIO()
        Image.new("RGB", (20, 20), "white").save(data, "PNG")
        return data.getvalue()


async def test_on_slack_the_photo_is_downloaded_only_after_a_yes():
    slack = SlackWithPhoto()
    hub, asked = slack_hub(slack, {"ok": True, "look": False}, None, {"ok": True, "look": True}, {"ok": True, "text": "It says 20/11."})
    await hub.on_message(slack_message("noi in lab", name="us.png"))
    assert slack.downloads == [] and asked[1] == "chat"  # an ordinary message
    await hub.on_message({"type": "message", "channel": "C1", "user": "U9", "text": "che data c'è scritto nella foto?"})
    assert asked[2]["earlier"] is True and len(slack.downloads) == 1
    assert asked[3]["files"][0]["pictures"] and "unasked" not in asked[3]
