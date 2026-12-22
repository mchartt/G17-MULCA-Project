"""
Cadence's face on Discord.

The bot's picture looks after itself: when Cadence starts, `keep_picture` puts
the logo on the primary bot if it shows anything else (22/12). The name and the
description are changed by hand, once (DECISIONS.md, 30/11):

    python -m mulca_discord.brand            # shows what it would change
    python -m mulca_discord.brand --apply    # changes it

With DISCORD_BOT_TOKEN from the environment (or prototype/.env), it sets:
  - the bot's name "Cadence" and its picture (brand/cadence-bot.png, drawn from
    cadence-mark.svg: Discord and Slack do not take an SVG);
  - the application's description (shown in the bot's profile and on the
    "Add to server" page) and icon.
Nothing else: no permissions, no commands, no servers. Discord allows only a
few name changes per hour, so the name is changed only when it differs.

Slack has no API for an app's picture: upload the same PNG once in the Slack
app's settings (Basic Information -> Display Information), see SLACK_SETUP.md.
"""

from __future__ import annotations

import asyncio
import io
import logging
import os
import sys
from pathlib import Path

logger = logging.getLogger(__name__)

BOT_NAME = "Cadence"
DESCRIPTION = (
    "Cadence is your group's project coordinator. It reads only the channels linked to your space, "
    "steps in when a task has no owner, something is blocked or a decision is still open, "
    "and the group always decides. cadence-coordinator.onrender.com"
)
PICTURE = "cadence-bot.png"
SAME_PICTURE = 6  # mean difference per channel (0-255); Discord's re-encoding stays near 0


def picture_bytes() -> bytes | None:
    """The bot's picture: in the web app's sources, or in its build (all the Render image has)."""
    webapp = Path(__file__).resolve().parents[1] / "webapp"
    for folder in ("public", "dist"):
        try:
            return (webapp / folder / "brand" / PICTURE).read_bytes()
        except OSError:
            continue
    return None


def same_picture(one: bytes, other: bytes) -> bool:
    """Whether two pictures look the same: Discord re-encodes what it is given, so bytes never match."""
    from PIL import Image, ImageChops, ImageStat

    small = []
    for data in (one, other):
        with Image.open(io.BytesIO(data)) as image:
            small.append(image.convert("RGB").resize((64, 64)))
    return max(ImageStat.Stat(ImageChops.difference(*small)).mean) <= SAME_PICTURE


async def keep_picture(runtime) -> None:
    """
    After login: the bot shows Cadence's logo. Changed only when it differs,
    because Discord allows few changes per hour; a refusal is logged and the
    bot goes on as it is.
    """
    import discord

    wanted = picture_bytes()
    me = runtime.client.user
    if wanted is None or me is None:
        return
    try:
        if me.avatar is not None and same_picture(await me.avatar.replace(size=128, format="png").read(), wanted):
            return
        await me.edit(avatar=wanted)
        logger.info("The bot now shows Cadence's logo")
    except (discord.DiscordException, OSError):
        logger.warning("Could not set the bot's picture", exc_info=True)


def planned(current_name: str, has_avatar: bool, current_description: str) -> list[str]:
    """What --apply would change, in words (also what the dry run prints)."""
    steps = []
    if current_name != BOT_NAME:
        steps.append(f'bot name "{current_name}" -> "{BOT_NAME}"')
    steps.append("bot picture -> Cadence icon" + ("" if has_avatar else " (it has none now)"))
    if current_description.strip() != DESCRIPTION:
        steps.append("application description and icon -> Cadence's")
    return steps


async def run(apply: bool) -> int:
    import discord

    token = os.environ.get("DISCORD_BOT_TOKEN", "").strip()
    if not token:
        print("Set DISCORD_BOT_TOKEN first (prototype/.env).")
        return 2
    icon = picture_bytes()
    if icon is None:
        print(f"{PICTURE} is missing from the web app's files.")
        return 2
    client = discord.Client(intents=discord.Intents.none())
    result = {"code": 0}

    @client.event
    async def on_ready() -> None:
        try:
            me = client.user
            app = await client.application_info()
            steps = planned(me.name, me.avatar is not None, app.description or "")
            for step in steps:
                print(("Changing: " if apply else "Would change: ") + step)
            if apply:
                if me.name != BOT_NAME:
                    await me.edit(username=BOT_NAME, avatar=icon)
                else:
                    await me.edit(avatar=icon)
                if hasattr(app, "edit"):
                    await app.edit(description=DESCRIPTION, icon=icon)
                else:
                    print("This discord.py cannot edit the application: set its description in the Developer Portal.")
                print("Done.")
            else:
                print("Nothing changed. Run again with --apply.")
        except discord.HTTPException as error:
            print(f"Discord refused: {error}")
            result["code"] = 1
        finally:
            await client.close()

    await client.start(token)
    return result["code"]


def main() -> None:
    try:
        from dotenv import load_dotenv

        load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    except ImportError:
        pass
    sys.exit(asyncio.run(run("--apply" in sys.argv[1:])))


if __name__ == "__main__":
    main()
