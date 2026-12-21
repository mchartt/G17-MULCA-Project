"""
What a channel is called, told to MUCA-Server so the web app can list the
linked channels ("#general in Group 17"). A group could not tell whether it
had already linked its channel (21/12).

The name goes with "link", and again when the bot starts (command "place"):
that covers a renamed channel and the links made before names were kept.
"""

from __future__ import annotations

import uuid
from typing import Any

from muca_server.protocol import CoordinatorCommandMessage


def discord_place(channel: Any) -> dict[str, str]:
    """{"name": "#general", "server": "Group 17"}; {} for a channel without a name (a DM)."""
    name = getattr(channel, "name", None)
    if not isinstance(name, str) or not name:
        return {}
    server = getattr(getattr(channel, "guild", None), "name", None)
    return {"name": f"#{name}", "server": server if isinstance(server, str) else ""}


def place_command(channel: str, member_id: int, place: dict[str, str]) -> CoordinatorCommandMessage:
    """`member_id`: any member of the channel (the server takes commands only from members)."""
    return CoordinatorCommandMessage(
        event="coordinator_command", command="place", member_id=member_id,
        args=place, channel=channel, request_id=uuid.uuid4().hex,
    )
