"""
A new version takes over from the one online without losing the last minutes.

Render starts the new container while the old one is still answering. Until
22/12 the new one brought back the last copy of the data (up to two minutes
old) and what was written meanwhile was gone. Now, before it restores, the new
container (deploy/render/snapshot.py) asks the old one, at the public address:

    POST /api/handover      X-Cadence-Handover: <unix time>.<signature>

The old one stops taking messages (the browsers show "Reconnecting…" and keep
what is being typed), start.sh stops its Discord and Slack channels, the data
is saved once more, and only then it answers. From there on the old container
never saves again: the data is the new one's.

If the new container never takes over (it does not start), the old one goes
back to work after HOLD_SECONDS. The state is one file in the temporary folder,
because three processes read it: the web adapter, snapshot.py and start.sh.

The signature uses the snapshot's secret, which both containers have in their
environment. Only the standard library: snapshot.py imports this file.
"""

from __future__ import annotations

import hashlib
import hmac
import os
import tempfile
import time
from pathlib import Path

HEADER = "X-Cadence-Handover"
VALID_SECONDS = 60  # a signed request is good for this long
HOLD_SECONDS = 180  # then the old container assumes nobody took over


def secret() -> str:
    """What both containers know: the snapshot's key, or its address with the token inside (Azure). "" = off."""
    if not os.environ.get("CADENCE_SNAPSHOT_URL", "").strip():
        return ""
    return (os.environ.get("CADENCE_SNAPSHOT_SECRET") or os.environ["CADENCE_SNAPSHOT_URL"]).strip()


def sign(key: str, at: float) -> str:
    moment = str(int(at))
    return f"{moment}.{hmac.new(key.encode(), f'cadence-handover:{moment}'.encode(), hashlib.sha256).hexdigest()}"


def valid(key: str, header: str, now: float) -> bool:
    moment, _, _ = header.partition(".")
    if not key or not moment.isascii() or not moment.isdigit() or len(moment) > 12 or abs(now - int(moment)) > VALID_SECONDS:
        return False
    return hmac.compare_digest(sign(key, int(moment)).encode(), header.encode())


def flag() -> Path:
    return Path(os.environ.get("CADENCE_HANDOVER_FLAG") or Path(tempfile.gettempdir()) / "cadence-handover")


def begin() -> None:
    flag().write_text(str(int(time.time())))


def end() -> None:
    flag().unlink(missing_ok=True)


def handed_over() -> bool:
    """Whether another container has the data now. The file ends by itself after HOLD_SECONDS."""
    try:
        return time.time() - flag().stat().st_mtime < HOLD_SECONDS
    except OSError:
        return False
