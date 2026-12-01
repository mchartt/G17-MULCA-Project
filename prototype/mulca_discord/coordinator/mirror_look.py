"""
How a message written in another channel of the group looks here (30/11).

Before: Cadence's bot posted "**Ada** · Web: text", so on Discord and Slack it
looked as if Cadence said everything. Now the copy shows under its author's
name and picture, with where it was written: "Ada Rossi · web". On Discord
through one webhook per channel (coordinator/bridge.py), on Slack with
chat:write.customize (slack/hub.py). If the permission is missing, the old
line is the fallback, so nothing is ever lost.

The picture: an initial on a brand colour (webapp/public/brand/avatars/, one
PNG per letter and colour), the same for a person everywhere, chosen from the
name so two people next to each other rarely share it. Cadence's own copied
answers use Cadence's icon.
"""

from __future__ import annotations

import re
import unicodedata

from .texts import channel_name

# Discord refuses a webhook name that contains these words (its own rule for
# webhook usernames), and caps the name at 80 characters.
_RESERVED = re.compile(r"discord|clyde", re.IGNORECASE)
MAX_NAME = 80
AVATAR_COLOURS = 6  # webapp/public/brand/avatars/<letter>-<0..5>.png
CADENCE_NAME = "Cadence"
WEBHOOK_NAME = "Cadence"
# The ids of the webhooks Cadence posts copies through (filled by the bridge):
# runtime.py ignores their messages, so a copy is never copied back.
OWN_WEBHOOK_IDS: set[int] = set()


def where_label(channel: str) -> str:
    """'web' -> 'web', 'slack' -> 'Slack', 'discord_voice' -> 'Discord voice' (shown after the name)."""
    if channel == "web":
        return "web"
    return channel_name(channel)


def author_name(data: dict, *, for_discord: bool) -> str:
    """
    The name a copied message is posted under: "Ada Rossi · web". Cadence's
    own copied answers keep the name Cadence. On Discord the words Discord
    refuses in a webhook name are replaced, so the post never fails on it.
    """
    name = (data.get("speakerName") or "A member").strip() or "A member"
    if data.get("speaker") == 0 and name == CADENCE_NAME:
        label = CADENCE_NAME
    else:
        label = f"{name} · {where_label(str(data.get('channel', '')))}"
    if for_discord:
        label = _RESERVED.sub(lambda m: "Dscrd" if m.group(0).lower() == "discord" else "Cl*de", label)
    return label[:MAX_NAME]


def initial(name: str) -> str:
    """The letter on the picture: the first letter of the name without accents, A-Z, else '#'."""
    for char in unicodedata.normalize("NFKD", name or ""):
        if char.isascii() and char.isalpha():
            return char.upper()
    return "#"


def colour_index(name: str) -> int:
    """A stable colour for a name (not Python's hash, which changes between runs)."""
    total = 0
    for char in (name or "").casefold():
        total = (total * 31 + ord(char)) % 1_000_003
    return total % AVATAR_COLOURS


def avatar_url(data: dict, base_url: str | None) -> str | None:
    """
    The picture of a copied message, or None when this server has no public
    address (then Discord shows the webhook's own picture, Cadence's icon).
    """
    if not base_url:
        return None
    base = base_url.rstrip("/")
    name = (data.get("speakerName") or "").strip()
    if data.get("speaker") == 0 and name == CADENCE_NAME:
        return f"{base}/brand/cadence-icon-512.png"
    letter = initial(name)
    letter = "hash" if letter == "#" else letter
    return f"{base}/brand/avatars/{letter}-{colour_index(name)}.png"
