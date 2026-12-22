"""
POST /api/handover: the next version of Cadence is about to start (../handover.py).

Off (404) when the data is not kept anywhere, and for anyone who does not know
the snapshot's secret. While the data is handed over, no socket is accepted
and nothing that writes is served; the health check still answers, or Render
would restart the container in the middle of it.
"""

from __future__ import annotations

import asyncio
import logging
import os
import sys
import time
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse

from .. import handover
from .hub import WebHub

logger = logging.getLogger(__name__)

SETTLE_SECONDS = 4.0  # what was just sent reaches the database; start.sh stops the chat channels
SAVE_SECONDS = 60
UPDATING = "Cadence is being updated. Try again in a minute."


async def save_data() -> bool:
    """One last snapshot, by the script that makes them (/app/snapshot.py on Render)."""
    script = os.environ.get("CADENCE_SNAPSHOT_SCRIPT") or str(Path(__file__).resolve().parents[2] / "snapshot.py")
    process = await asyncio.create_subprocess_exec(sys.executable, script, "save")
    try:
        return await asyncio.wait_for(process.wait(), SAVE_SECONDS) == 0
    except TimeoutError:
        process.kill()
        return False


def add_handover(app: FastAPI, hub: WebHub) -> None:
    @app.middleware("http")
    async def hold_writes(request: Request, call_next):
        writes = request.method not in ("GET", "HEAD", "OPTIONS") and request.url.path != "/api/handover"
        if writes and handover.handed_over():
            return JSONResponse({"detail": UPDATING}, status_code=503, headers={"Retry-After": "30"})
        return await call_next(request)

    @app.post("/api/handover")
    async def hand_over(signature: str = Header(default="", alias=handover.HEADER)) -> dict:
        if not handover.valid(handover.secret(), signature, time.time()):
            raise HTTPException(404)
        logger.info("A new version is starting: handing the data over")
        handover.begin()
        await hub.close_sockets()
        await asyncio.sleep(SETTLE_SECONDS)
        if not await save_data():
            handover.end()  # nothing was handed over: go on as before, and keep saving
            raise HTTPException(503, "The data could not be saved.")
        handover.begin()  # the wait for the new container counts from here
        return {"saved": True}
