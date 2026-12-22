"""
The original files behind the Library, so a member can open again what was shared.

MUCA-Server keeps a document's text and only the id of its file. The bytes stay
here, in two steps:

    hold   when a file is read (/api/extract, Discord, Slack) it waits in a
           temporary folder of this machine;
    keep   when the project's state lists its id among the documents, it moves
           to the store. A file nobody sent, or that Cadence did not take as a
           document, is never stored and leaves the folder by itself.

The store is a folder, or, where the disk does not last (Render), one object
per file next to the snapshot of /data in the same bucket: never inside the
snapshot, which is one archive sent whole at every save. Every process of the
container shares the waiting folder, so a file shared on Discord is kept by
whichever process sees the state first.

A photo is kept as the small JPEG Cadence reads: without the place and the
device its phone wrote in it.
"""

from __future__ import annotations

import asyncio
import logging
import os
import re
import tempfile
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import NamedTuple

from .s3 import S3Key, s3_headers

logger = logging.getLogger(__name__)

HERE = Path(__file__).resolve().parents[1]  # prototype/

FILE_ID = re.compile(r"([a-z0-9]{1,20})-[0-9a-f]{32}-(\d{1,9})")
WAIT_SECONDS = 6 * 3600  # a brief can stay open in a form for a while before it is sent
MAX_WAITING_BYTES = 200 * 1024 * 1024
# The originals of one project, together. The free plan of the store holds 1 GB
# for everything, the snapshot included.
MAX_PROJECT_BYTES = 50 * 1024 * 1024
TIMEOUT_SECONDS = 60

# What a browser opens by itself; anything else is downloaded. Text is always
# text/plain and nosniff: a file can never run as a page.
TYPES = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    **dict.fromkeys((".txt", ".md", ".csv", ".json", ".log", ".tsv"), "text/plain; charset=utf-8"),
}


class Bucket(NamedTuple):
    """Where the objects go: `<address>/<id>`."""

    address: str
    key: S3Key


def as_served(name: str, data: bytes) -> tuple[str, str]:
    """(file name, media type) of a stored file; a photo is a JPEG whatever it was."""
    path = Path(name)
    if data.startswith(b"\xff\xd8\xff"):
        return f"{path.stem or 'photo'}.jpg", "image/jpeg"
    return name, TYPES.get(path.suffix.lower(), "application/octet-stream")


def file_ids(state: dict) -> list[str]:
    """The files of a project's documents, oldest first."""
    ids = [str(d.get("file") or "") for d in state.get("documents") or [] if isinstance(d, dict)]
    return [i for i in dict.fromkeys(ids) if FILE_ID.fullmatch(i)]


def within_limit(ids: list[str]) -> list[str]:
    """The ones that fit in MAX_PROJECT_BYTES, oldest first: what is already kept never makes room for a new one."""
    kept, size = [], 0
    for file_id in ids:
        size += int(FILE_ID.fullmatch(file_id)[2])
        if size > MAX_PROJECT_BYTES:
            break
        kept.append(file_id)
    return kept


class FileStore:
    def __init__(self, waiting: Path, *, folder: Path | None = None, bucket: Bucket | None = None) -> None:
        self._waiting = waiting
        self._folder = folder
        self._bucket = bucket
        self._keeping: set[asyncio.Task] = set()

    @classmethod
    def from_env(cls) -> "FileStore":
        """
        The bucket of the snapshot when it is set (CADENCE_SNAPSHOT_URL and its
        S3 key, deploy/render/snapshot.py), else CADENCE_FILES_DIR.
        """
        env = {name: os.environ.get(f"CADENCE_{name}", "").strip() for name in (
            "SNAPSHOT_URL", "SNAPSHOT_KEY_ID", "SNAPSHOT_SECRET", "SNAPSHOT_REGION", "FILES_DIR", "FILES_WAITING",
        )}
        waiting = Path(env["FILES_WAITING"] or Path(tempfile.gettempdir()) / "cadence-files")
        if all(env[f"SNAPSHOT_{part}"] for part in ("URL", "KEY_ID", "SECRET", "REGION")):
            key = S3Key(env["SNAPSHOT_KEY_ID"], env["SNAPSHOT_SECRET"], env["SNAPSHOT_REGION"])
            return cls(waiting, bucket=Bucket(env["SNAPSHOT_URL"].rsplit("/", 1)[0] + "/files", key))
        return cls(waiting, folder=Path(env["FILES_DIR"] or HERE / "data" / "files"))

    async def hold(self, owner: str, data: bytes) -> str:
        """Put a file just read in the waiting folder; its id, or "" when it could not be written."""
        file_id = f"{owner}-{uuid.uuid4().hex}-{len(data)}"
        try:
            await asyncio.to_thread(self._hold, file_id, data)
        except OSError:
            logger.warning("Could not hold a file: only its text goes on", exc_info=True)
            return ""
        return file_id

    async def keep(self, state: dict) -> None:
        """Store the files this state lists that are still waiting. A failure leaves them for the next state."""
        for file_id in within_limit(file_ids(state)):
            try:
                await asyncio.to_thread(self._keep, file_id)
            except OSError as exc:  # urllib's errors are OSErrors too
                logger.warning("Could not store file %s yet: %s", file_id, exc)

    def keep_linked(self, state: dict) -> None:
        """
        keep() in the background, for a Discord or Slack channel: only when it belongs to a web
        space. Without one there is no Library to open the file from, nor to
        delete it from.
        """
        if state.get("channels"):
            task = asyncio.create_task(self.keep(state))
            self._keeping.add(task)
            task.add_done_callback(self._keeping.discard)

    async def read(self, file_id: str) -> bytes | None:
        """The bytes of a file; None when it is not there. Raises OSError when the store does not answer."""
        return await asyncio.to_thread(self._read, file_id) if FILE_ID.fullmatch(file_id) else None

    async def remove(self, ids: list[str]) -> None:
        for file_id in ids:
            try:
                await asyncio.to_thread(self._remove, file_id)
            except OSError as exc:
                logger.warning("Could not remove file %s: %s", file_id, exc)

    # ------------------------------------------------------------------

    def _hold(self, file_id: str, data: bytes) -> None:
        self._waiting.mkdir(parents=True, exist_ok=True, mode=0o700)
        self._sweep(MAX_WAITING_BYTES - len(data))
        _write(self._waiting / file_id, data)

    def _sweep(self, room: int) -> None:
        """Drop the files that waited too long, then the oldest ones past `room` bytes."""
        found = []
        for path in self._waiting.iterdir():
            try:
                stat = path.stat()
            except FileNotFoundError:  # kept by another process meanwhile
                continue
            found.append((stat.st_mtime, stat.st_size, path))
        for changed, size, path in sorted(found, reverse=True):
            room -= size
            if room < 0 or time.time() - changed > WAIT_SECONDS:
                path.unlink(missing_ok=True)

    def _keep(self, file_id: str) -> None:
        path = self._waiting / file_id
        try:
            data = path.read_bytes()
        except FileNotFoundError:
            return  # stored already
        if self._bucket is not None:
            self._request("PUT", file_id, data)
        else:
            self._folder.mkdir(parents=True, exist_ok=True)
            _write(self._folder / file_id, data)
        path.unlink(missing_ok=True)

    def _read(self, file_id: str) -> bytes | None:
        for folder in (self._waiting, self._folder):
            if folder is not None and (folder / file_id).is_file():
                return (folder / file_id).read_bytes()
        return self._request("GET", file_id) if self._bucket is not None else None

    def _remove(self, file_id: str) -> None:
        (self._waiting / file_id).unlink(missing_ok=True)
        if self._bucket is not None:
            self._request("DELETE", file_id)
        else:
            (self._folder / file_id).unlink(missing_ok=True)

    def _request(self, method: str, file_id: str, body: bytes = b"") -> bytes | None:
        """One signed request; None when the object is not there."""
        url = f"{self._bucket.address}/{file_id}"
        headers = s3_headers(self._bucket.key, method, url, body)
        if method == "PUT":
            headers["Content-Type"] = "application/octet-stream"
        request = urllib.request.Request(url, data=body if method == "PUT" else None, method=method, headers=headers)
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
                return response.read()
        except urllib.error.HTTPError as exc:
            if exc.code == 404 and method != "PUT":
                return None
            raise


def _write(path: Path, data: bytes) -> None:
    """All of it or nothing: another process may look for the file at any moment."""
    part = path.with_name(f".{path.name}.{uuid.uuid4().hex[:8]}")
    part.write_bytes(data)
    part.replace(path)
