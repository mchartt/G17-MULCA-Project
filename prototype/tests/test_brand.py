"""The bot's picture: Cadence's logo, set at start-up only when it shows something else."""

import io
from types import SimpleNamespace

import discord
from PIL import Image

from mulca_discord import brand


class Avatar:
    def __init__(self, data: bytes) -> None:
        self.data = data

    def replace(self, **_kwargs):
        return self

    async def read(self) -> bytes:
        return self.data


class Me:
    def __init__(self, avatar: Avatar | None, refuses: bool = False) -> None:
        self.avatar, self.refuses, self.edits = avatar, refuses, []

    async def edit(self, **changes) -> None:
        if self.refuses:
            raise discord.DiscordException("too many avatar changes")
        self.edits.append(changes)


def as_discord_gives_it_back(data: bytes) -> bytes:
    out = io.BytesIO()
    Image.open(io.BytesIO(data)).convert("RGB").resize((128, 128)).save(out, "PNG")
    return out.getvalue()


def plain(colour: str) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (128, 128), colour).save(out, "PNG")
    return out.getvalue()


LOGO = brand.picture_bytes()


def test_the_picture_fits_what_discord_and_slack_take():
    with Image.open(io.BytesIO(LOGO)) as image:
        assert image.format == "PNG" and image.size == (1024, 1024)  # Slack: 512 to 2000 px, square


async def test_a_bot_without_the_logo_gets_it():
    # The old icon too: the same mark on a dark tile is not the same picture.
    old = (brand.Path(brand.__file__).parents[1] / "webapp/public/brand/cadence-icon-512.png").read_bytes()
    for avatar in (None, Avatar(plain("#F3F0FF")), Avatar(as_discord_gives_it_back(old))):
        me = Me(avatar)
        await brand.keep_picture(SimpleNamespace(client=SimpleNamespace(user=me)))
        assert me.edits == [{"avatar": LOGO}]


async def test_a_bot_with_the_logo_is_left_alone():
    me = Me(Avatar(as_discord_gives_it_back(LOGO)))
    await brand.keep_picture(SimpleNamespace(client=SimpleNamespace(user=me)))
    assert me.edits == []


async def test_a_refusal_does_not_stop_the_bot():
    await brand.keep_picture(SimpleNamespace(client=SimpleNamespace(user=Me(None, refuses=True))))


def test_on_render_the_picture_comes_from_the_built_web_app(tmp_path, monkeypatch):
    built = tmp_path / "webapp" / "dist" / "brand"
    built.mkdir(parents=True)
    (built / brand.PICTURE).write_bytes(b"logo")
    monkeypatch.setattr(brand, "__file__", str(tmp_path / "mulca_discord" / "brand.py"))
    assert brand.picture_bytes() == b"logo"
