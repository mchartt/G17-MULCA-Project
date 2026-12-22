"""
Photos shared on Discord or Slack without calling Cadence.

A photo between the members is theirs: it is not opened. But "cosa c'è scritto
qui?" under a screenshot, "e questa?" right after Cadence answered, or "la vedi
la foto sopra?" a minute later are said to Cadence without its name. candidate()
drops what is clearly for someone else; the server's model decides on the rest
from the words alone (command "look", MUCA-Server's photo_request.py), and only
after its yes is the photo downloaded and shown to Cadence.

Only routing: nothing here changes any state.
"""

from __future__ import annotations

import re
import time
from collections.abc import Awaitable, Callable, Iterable
from dataclasses import dataclass
from typing import Any

from .addressing import FollowUps, calls_someone_else, speaks_to_the_group
from .attachments import calls_cadence, is_picture

PHOTO_SECONDS = 600  # how long a photo can still be "that photo"
MAX_PHOTOS = 4
LOOK_WAIT_SECONDS = 10  # then the message goes on as an ordinary one
# A later message is about the photo only if it says so.
ABOUT_A_PHOTO = re.compile(
    r"\b(foto\w*|immagin[ei]|screen\w*|schermat[ae]|figur[ae]|lavagna|guard\w*|ved[ie]|vedere|vedi\w*|legg\w*|scritt[oaie]|"
    r"quest[oaie]|sopra|photos?|pics?|pictures?|images?|look|see|read|says?|this|above|whiteboard)\b",
    re.IGNORECASE,
)


@dataclass(frozen=True, slots=True)
class Candidate:
    """A message that may ask Cadence to look: the files to open after a yes, and the "look" command's args."""

    files: list[Any]
    args: dict


def name_of(file: Any) -> str:
    return getattr(file, "filename", None) or getattr(file, "name", "photo")


class RecentPhotos:
    """The last photos of each channel, as links: none is downloaded here."""

    def __init__(self, *, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        self._shared: dict[str, tuple[float, list[Any]]] = {}

    def candidate(
        self, place: str, text: str, files: list[Any], *, follow_ups: FollowUps, member: object,
        member_names: Iterable[str] = (), tagged: bool = False,
    ) -> Candidate | None:
        """The message as a question about a photo, or None when it is not one (or already calls Cadence with it)."""
        photos = [f for f in files if is_picture(name_of(f))][:MAX_PHOTOS]
        if photos:
            self._shared[place] = (self._clock(), photos)
        called = calls_cadence(text, tagged=tagged)
        if (photos and called) or (files and not photos):
            return None
        earlier = not photos
        if earlier:
            at, photos = self._shared.get(place, (0.0, []))
            if not photos or self._clock() - at > PHOTO_SECONDS or not ABOUT_A_PHOTO.search(text):
                return None
        after = follow_ups.just_answered(place, member)
        if not called and (calls_someone_else(text, member_names) or speaks_to_the_group(text)):
            return None
        if not text.strip() and not after:
            return None
        args = {"said": text, "photos": [name_of(p) for p in photos]}
        if earlier:
            args["earlier"] = True
        if after:
            args["after_cadence"] = True
        return Candidate(photos if earlier else files, args)


async def asked_to_look(candidate: Candidate | None, ask: Callable[[dict], Awaitable[dict | None]]) -> bool:
    """The server's decision on a candidate; anything but a clear yes is a no."""
    return candidate is not None and ((await ask(candidate.args)) or {}).get("look") is True
