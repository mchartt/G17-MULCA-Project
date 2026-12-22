"""
The originals behind the Library (mulca_discord/files.py): kept only once they
are documents, given back only to the members of their group, deleted with the
document or the space. MUCA-Server's part is played by the states it would send.
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import io
import os
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from types import SimpleNamespace
from urllib.parse import quote

import httpx
import pytest
from PIL import Image

from mulca_discord import files as files_module
from mulca_discord.attachments import extract_pictures, files_for_cadence, read_attachments, to_keep
from mulca_discord.files import Bucket, FileStore, file_ids, within_limit
from mulca_discord.s3 import S3Key
from mulca_discord.web import WebHub, WebStore, create_web_app
from mulca_discord.web.app import own_file


def state(*files: str, **more) -> dict:
    return {"documents": [{"document_id": f"d{n}", "name": f"file{n}.pdf", "file": f} for n, f in enumerate(files)], **more}


class Space:
    """One space, one member, and the state MUCA-Server sends."""

    def __init__(self, hub: WebHub, api: httpx.AsyncClient, created: dict) -> None:
        self.hub, self.api, self.created = hub, api, created
        self.auth = {"Authorization": f"Bearer {created['token']}"}
        self.member = hub.store.member_by_token(created["token"])
        self.group = hub.store.group(self.member.group_id)

    async def upload(self, name: str, data: bytes) -> str:
        answer = await self.api.post("/api/extract?pictures=true", content=data, headers={**self.auth, "X-File-Name": quote(name)})
        assert answer.status_code == 200, answer.text
        return answer.json()["file"]

    async def documents(self, *documents: tuple[str, str, str]) -> None:
        """MUCA-Server's state: (id, name, file) of each document."""
        listed = [{"document_id": i, "name": n, "file": f} for i, n, f in documents]
        session = SimpleNamespace(scope=SimpleNamespace(conversation_id=self.group.conversation_id))
        await self.hub._on_coordinator_event(session, {"event": "coordinator_state", "state": {"documents": listed}})
        await self.hub._filing[self.group.id]

    async def get(self, document_id: str) -> httpx.Response:
        return await self.api.get(f"/api/documents/{document_id}/file", headers=self.auth)


@pytest.fixture
async def spaces(tmp_path):
    hub = WebHub(WebStore(tmp_path / "w.db"), "ws://127.0.0.1:9/", files=FileStore(tmp_path / "waiting", folder=tmp_path / "kept"))
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=create_web_app(hub)), base_url="http://t") as api:
        made = [(await api.post("/api/groups", json={"groupName": n, "displayName": "Ada"})).json() for n in ("One", "Two")]
        yield [Space(hub, api, m) for m in made]
    await hub.close()


def names(folder) -> list[str]:
    return sorted(p.name for p in folder.iterdir()) if folder.exists() else []


async def test_a_file_is_stored_once_it_is_a_document_and_comes_back_whole(spaces, tmp_path):
    one, _ = spaces
    file = await one.upload("Verbale è.txt", "Riunione\nciao".encode())
    assert names(tmp_path / "kept") == [] and names(tmp_path / "waiting") == [file]
    await one.documents(("d1", "Verbale è.txt", file))
    assert names(tmp_path / "kept") == [file] and names(tmp_path / "waiting") == []
    got = await one.get("d1")
    assert got.content == "Riunione\nciao".encode()
    assert got.headers["content-type"] == "text/plain; charset=utf-8"
    assert got.headers["content-disposition"] == "attachment; filename*=UTF-8''Verbale%20%C3%A8.txt"
    assert got.headers["x-content-type-options"] == "nosniff"


async def test_only_the_members_of_the_group_get_its_files(spaces):
    one, two = spaces
    file = await one.upload("secret.txt", b"ours")
    await one.documents(("d1", "secret.txt", file))
    assert (await two.get("d1")).status_code == 404
    assert (await one.api.get("/api/documents/d1/file")).status_code == 401
    # Naming another group's file in a message or a command does not give it to you.
    assert own_file(two.member, file) == "" and own_file(one.member, file) == file
    for bad in (None, 3, "", "../w.db", file + "/..", file.upper()):
        assert own_file(one.member, bad) == ""


async def test_removing_replacing_and_deleting_the_space_delete_the_files(spaces, tmp_path, monkeypatch):
    one, _ = spaces
    old, new, other = [await one.upload(n, n.encode()) for n in ("a.txt", "a.txt", "b.txt")]
    await one.documents(("d1", "a.txt", old), ("d2", "b.txt", other))
    await one.documents(("d3", "a.txt", new), ("d2", "b.txt", other))  # a new version
    assert names(tmp_path / "kept") == sorted([new, other])
    await one.documents(("d3", "a.txt", new))
    assert names(tmp_path / "kept") == [new]

    async def deleted(*_):
        return True

    monkeypatch.setattr("mulca_discord.web.hub.delete_conversation", deleted)
    assert await one.hub.delete_group(one.member)
    assert names(tmp_path / "kept") == []


async def test_a_document_without_a_file_or_whose_file_is_lost_says_so(spaces, tmp_path):
    one, _ = spaces
    file = await one.upload("a.txt", b"a")
    await one.documents(("d1", "Project description", ""), ("d2", "a.txt", file))
    (tmp_path / "kept" / file).unlink()
    for document in ("d1", "d2", "unknown"):
        answer = await one.get(document)
        assert answer.status_code == 404 and "still has its text" in answer.json()["detail"]


def photo() -> bytes:
    exif = Image.Exif()
    exif[0x010F] = "PhoneMaker"
    data = io.BytesIO()
    Image.new("RGB", (40, 30), "red").save(data, "JPEG", exif=exif)
    return data.getvalue()


async def test_a_photo_is_kept_without_what_the_phone_wrote_in_it(spaces):
    one, _ = spaces
    assert b"PhoneMaker" in photo()
    file = await one.upload("board.png", photo())
    await one.documents(("d1", "board.png", file))
    got = await one.get("d1")
    assert got.headers["content-type"] == "image/jpeg" and got.headers["content-disposition"].endswith("board.jpg")
    assert b"PhoneMaker" not in got.content and Image.open(io.BytesIO(got.content)).size == (40, 30)


async def test_a_page_never_runs_as_a_page(spaces):
    one, _ = spaces
    file = await one.upload("notes.txt", b"<script>alert(1)</script>")
    await one.documents(("d1", "page.html", file))
    assert (await one.get("d1")).headers["content-type"] == "application/octet-stream"


async def test_files_nobody_sent_leave_by_themselves(tmp_path):
    store = FileStore(tmp_path / "waiting", folder=tmp_path / "kept")
    old = await store.hold("g1", b"old")
    long_ago = time.time() - files_module.WAIT_SECONDS - 1
    os.utime(tmp_path / "waiting" / old, (long_ago, long_ago))
    new = await store.hold("g1", b"new")
    assert names(tmp_path / "waiting") == [new]


def test_a_project_keeps_the_files_that_fit_oldest_first(monkeypatch):
    monkeypatch.setattr(files_module, "MAX_PROJECT_BYTES", 100)
    ids = [f"g1-{n * 32}-{size}" for n, size in (("a", 60), ("b", 40), ("c", 1))]
    assert file_ids(state(*ids, "", "../x")) == ids
    assert within_limit(ids) == ids[:2]


async def test_on_discord_the_file_waits_and_is_kept_only_for_a_web_space(tmp_path):
    async def read():
        return b"the plan"

    store = FileStore(tmp_path / "waiting", folder=tmp_path / "kept")
    attachment = SimpleNamespace(filename="plan.txt", content_type="text/plain", size=8, read=read)
    (read_,) = await read_attachments([attachment], store=store, owner="discord")
    assert files_for_cadence("", [read_])["files"][0]["file"] == read_.file
    store.keep_linked(state(read_.file, channels=[]))
    await asyncio.sleep(0.05)
    assert names(tmp_path / "kept") == []
    store.keep_linked(state(read_.file, channels=[{"channel": "discord"}]))
    await asyncio.gather(*store._keeping)
    assert names(tmp_path / "kept") == [read_.file]
    # Without a store (the lab's own bot) nothing is held.
    (plain,) = await read_attachments([attachment])
    assert plain.file == "" and "file" not in files_for_cadence("", [plain])["files"][0]


def test_the_pictures_of_a_scan_do_not_replace_the_pdf():
    shown, _ = extract_pictures("photo.jpg", photo())
    assert to_keep("photo.jpg", photo(), shown) == base64.b64decode(shown[0].partition(",")[2])
    assert to_keep("scan.pdf", b"%PDF", shown) == b"%PDF"


# ----------------------------------------------------------------------
# The bucket (Supabase Storage), played by a small local server
# ----------------------------------------------------------------------


@pytest.fixture
def bucket():
    objects: dict[str, bytes] = {}
    down: list[int] = []

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def _do(self):
            body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
            signed = "Credential=KEY/" in self.headers.get("Authorization", "")
            if down:
                status, answer = down[0], b""
            elif not signed or self.headers["x-amz-content-sha256"] != hashlib.sha256(body).hexdigest():
                status, answer = 403, b""
            elif self.command == "PUT":
                objects[self.path], status, answer = body, 200, b""
            elif self.path not in objects:
                status, answer = 404, b""
            elif self.command == "DELETE":
                del objects[self.path]
                status, answer = 204, b""
            else:
                status, answer = 200, objects[self.path]
            self.send_response(status)
            self.send_header("Content-Length", str(len(answer)))
            self.end_headers()
            self.wfile.write(answer)

        do_GET = do_PUT = do_DELETE = _do

    server = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{server.server_port}/s3/cadence", objects, down
    server.shutdown()
    server.server_close()


async def test_in_the_bucket_files_stay_beside_the_snapshot(bucket, tmp_path, monkeypatch):
    address, objects, down = bucket
    for name, value in {"URL": f"{address}/data.tar.gz", "KEY_ID": "KEY", "SECRET": "s", "REGION": "eu"}.items():
        monkeypatch.setenv(f"CADENCE_SNAPSHOT_{name}", value)
    monkeypatch.setenv("CADENCE_FILES_WAITING", str(tmp_path / "waiting"))
    store = FileStore.from_env()
    file = await store.hold("g1", b"bytes")
    down.append(500)
    await store.keep(state(file))  # the store is away: the file waits for the next state
    assert await store.read(file) == b"bytes" and objects == {}
    down.clear()
    await store.keep(state(file))
    assert objects == {f"/s3/cadence/files/{file}": b"bytes"} and names(tmp_path / "waiting") == []
    assert await store.read(file) == b"bytes"
    down.append(503)
    with pytest.raises(OSError):
        await store.read(file)
    down.clear()
    await store.remove([file])
    assert objects == {} and await store.read(file) is None


async def test_a_store_that_is_away_is_said_plainly(bucket, tmp_path):
    address, _, down = bucket
    store = FileStore(tmp_path / "waiting", bucket=Bucket(f"{address}/files", S3Key("KEY", "s", "eu")))
    hub = WebHub(WebStore(tmp_path / "w.db"), "ws://127.0.0.1:9/", files=store)
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=create_web_app(hub)), base_url="http://t") as api:
        space = Space(hub, api, (await api.post("/api/groups", json={"groupName": "One", "displayName": "Ada"})).json())
        file = await space.upload("a.txt", b"a")
        await space.documents(("d1", "a.txt", file))
        down.append(500)
        assert (await space.get("d1")).status_code == 503
    await hub.close()
