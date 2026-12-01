"""
Give the Discord bot Cadence's face, once (DECISIONS.md, 30/11):

    python -m mulca_discord.brand            # shows what it would change
    python -m mulca_discord.brand --apply    # changes it

With DISCORD_BOT_TOKEN from the environment (or prototype/.env), it sets:
  - the bot's name "Cadence" and its picture (webapp/public/brand/cadence-icon-512.png);
  - the application's description (shown in the bot's profile and on the
    "Add to server" page) and icon.
Nothing else: no permissions, no commands, no servers. Discord allows only a
few name changes per hour, so the name is changed only when it differs.

Slack has no API for an app's picture: upload the same PNG once in the Slack
app's settings (Basic Information -> Display Information), see SLACK_SETUP.md.
"""

from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

BOT_NAME = "Cadence"
DESCRIPTION = (
    "Cadence is your group's project coordinator. It reads only the channels linked to your space, "
    "steps in when a task has no owner, something is blocked or a decision is still open, "
    "and the group always decides. cadence-coordinator.onrender.com"
)
ICON = Path(__file__).resolve().parents[1] / "webapp" / "public" / "brand" / "cadence-icon-512.png"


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
    icon = ICON.read_bytes()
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
