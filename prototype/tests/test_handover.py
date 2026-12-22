"""
A new version takes the data over from the one online (mulca_discord/handover.py):
until 22/12 the last two minutes of chat were lost at every deploy.
"""

from __future__ import annotations

import asyncio
import threading
import time

import httpx
import pytest
import uvicorn
import websockets

from mulca_discord import handover
from mulca_discord.web import WebHub, WebStore, create_web_app
from mulca_discord.web import handover_routes
from tests.test_muca_client import free_port
from tests.test_render_snapshot import blob, make_data, snapshot  # noqa: F401  (blob: pytest fixture)


@pytest.fixture(autouse=True)
def container(tmp_path, monkeypatch):
    monkeypatch.setenv("CADENCE_HANDOVER_FLAG", str(tmp_path / "handover"))
    monkeypatch.setenv("CADENCE_SNAPSHOT_URL", "https://x.example/bucket/data.tar.gz")
    monkeypatch.setenv("CADENCE_SNAPSHOT_SECRET", "shared-secret")


def header(at: float | None = None, key: str = "shared-secret") -> dict:
    return {handover.HEADER: handover.sign(key, time.time() if at is None else at)}


def test_only_a_fresh_signature_made_with_the_secret_is_good():
    now = 1_800_000_000
    assert handover.valid("k", handover.sign("k", now), now + 30)
    assert not handover.valid("k", handover.sign("k", now), now + 300)
    assert not handover.valid("k", handover.sign("other", now), now)
    assert not handover.valid("", handover.sign("", now), now)
    for broken in ("", ".", "abc.def", "²." + "0" * 64, f"{now}", f"{now}.é"):
        assert not handover.valid("k", broken, now)


async def online(tmp_path, monkeypatch, *, saved=True):
    """The version online: a real web adapter, with a save that only counts."""
    saves = []

    async def save() -> bool:
        saves.append(handover.handed_over())
        return saved

    monkeypatch.setattr(handover_routes, "save_data", save)
    monkeypatch.setattr(handover_routes, "SETTLE_SECONDS", 0)
    hub = WebHub(WebStore(tmp_path / "w.db"), "ws://127.0.0.1:1/")
    port = free_port()
    server = uvicorn.Server(uvicorn.Config(create_web_app(hub), host="127.0.0.1", port=port, log_level="error"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.01)
    return f"127.0.0.1:{port}", hub, saves, server, task


async def test_the_version_online_stops_writing_saves_and_can_go_back_to_work(tmp_path, monkeypatch):
    address, hub, saves, server, task = await online(tmp_path, monkeypatch)
    group = hub.store.create_group("Team")
    _, token = hub.store.add_member(group.id, "Ada")
    auth = f'{{"type": "auth", "token": "{token}"}}'
    async with httpx.AsyncClient(base_url=f"http://{address}") as http:
        assert (await http.post("/api/handover")).status_code == 404
        assert (await http.post("/api/handover", headers=header(key="guess"))).status_code == 404
        assert saves == [] and not handover.handed_over()

        async with websockets.connect(f"ws://{address}/ws") as ws:
            await ws.send(auth)
            assert '"hello"' in await ws.recv()
            assert (await http.post("/api/handover", headers=header())).json() == {"saved": True}
            assert saves == [True]
            with pytest.raises(websockets.ConnectionClosed) as closed:
                while True:
                    await ws.recv()
            assert closed.value.rcvd.code == 1012  # not 4401: the browser tries again by itself

        # Nothing is taken any more, and the health check still answers.
        async with websockets.connect(f"ws://{address}/ws") as ws:
            with pytest.raises(websockets.ConnectionClosed):
                await ws.recv()
        assert (await http.post("/api/groups", json={"groupName": "New", "displayName": "Bruno"})).status_code == 503
        assert (await http.get("/api/health")).json() == {"ok": True}

        # The new version never came: the time passes, and this one works again.
        monkeypatch.setattr(handover, "HOLD_SECONDS", 0)
        async with websockets.connect(f"ws://{address}/ws") as ws:
            await ws.send(auth)
            assert '"hello"' in await ws.recv()
    server.should_exit = True
    await task


async def test_when_the_save_fails_nothing_is_handed_over(tmp_path, monkeypatch):
    address, _, saves, server, task = await online(tmp_path, monkeypatch, saved=False)
    async with httpx.AsyncClient(base_url=f"http://{address}") as http:
        assert (await http.post("/api/handover", headers=header())).status_code == 503
    assert saves == [True] and not handover.handed_over()
    server.should_exit = True
    await task


async def test_the_new_container_asks_and_a_start_after_a_sleep_does_not_wait(tmp_path, monkeypatch):
    assert await asyncio.to_thread(snapshot.ask_handover, "") is False
    assert await asyncio.to_thread(snapshot.ask_handover, f"http://127.0.0.1:{free_port()}") is False
    address, _, saves, server, task = await online(tmp_path, monkeypatch)
    assert await asyncio.to_thread(snapshot.ask_handover, f"http://{address}/") is True
    assert saves == [True]
    server.should_exit = True
    await task


def test_after_the_handover_the_old_container_never_saves_again(tmp_path, blob):  # noqa: F811
    data, db = make_data(tmp_path)
    db.close()
    stop = threading.Event()
    watcher = threading.Thread(target=snapshot.watch, args=(blob.url, data, 0.05, stop))
    watcher.start()
    threading.Event().wait(0.2)
    handover.begin()
    (data / "late.json").write_text("{}")
    threading.Event().wait(0.3)
    stop.set()  # Render stops the old container: the usual last save is skipped too
    watcher.join(timeout=5)
    assert blob.puts == []
    assert snapshot.save(blob.url, data) and len(blob.puts) == 1  # the handover's own save goes through
