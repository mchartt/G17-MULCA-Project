"""
"Connect Discord" / "Connect Slack" on the web profile (identity_routes.py):
the start gives the platform's sign-in address, the callback saves the
account and tells every space of the person. The platform round trip is
replaced by a fake `exchange`; everything else is the real code.
"""

from __future__ import annotations

import sqlite3
from unittest import mock
from urllib.parse import parse_qs, urlparse

from fastapi import FastAPI
from fastapi.testclient import TestClient

from mulca_discord.web.accounts import Accounts
from mulca_discord.web.identity_routes import add_identity_routes
from mulca_discord.web.linked_accounts import LinkedAccount, LinkedAccounts, make_state
from mulca_discord.web.store import WebStore

ENV = {
    "DISCORD_CLIENT_ID": "123456",
    "DISCORD_CLIENT_SECRET": "discord-secret",
    "SLACK_CLIENT_ID": "111.222",
    "SLACK_CLIENT_SECRET": "slack-secret",
    "CADENCE_PUBLIC_URL": "https://cadence.example",
    "CADENCE_APP_URL": "https://app.example",
}


class FakeHub:
    def __init__(self, path) -> None:
        # TestClient runs the app in its own thread, the test in this one: the
        # test's store may be used from both (the real server uses one thread).
        real_connect = sqlite3.connect
        with mock.patch.object(
            sqlite3, "connect", lambda *a, **k: real_connect(*a, **{**k, "check_same_thread": False})
        ):
            store = WebStore(path)
        self.accounts = Accounts(store.connection)
        self.linked = LinkedAccounts(store.connection)
        self.shared: list[tuple[int, object]] = []

    async def share_accounts(self, user, *, only_member=None, removed=None) -> None:
        self.shared.append((user.id, removed))


def setup(tmp_path, env=ENV, account=LinkedAccount("discord", "80351110224678912", "Luca", "https://cdn/x.png")):
    hub = FakeHub(tmp_path / "w.db")
    seen: list[tuple[str, str, str]] = []

    async def exchange(platform, code, redirect_uri):
        seen.append((platform, code, redirect_uri))
        if code == "bad":
            raise RuntimeError("refused")
        return account

    app = FastAPI()
    add_identity_routes(app, hub, env=env, exchange=exchange)
    user, token = hub.accounts.register("luca@example.com", "long enough", "Luca Bianchi")
    return TestClient(app), hub, user, {"Authorization": f"Bearer {token}"}, seen


def test_the_profile_shows_what_this_server_can_connect(tmp_path):
    client, hub, user, auth, _ = setup(tmp_path, env={"DISCORD_CLIENT_ID": "1", "DISCORD_CLIENT_SECRET": "s"})
    answer = client.get("/api/me/accounts", headers=auth).json()
    assert answer == {"accounts": [], "available": {"discord": True, "slack": False}}
    assert client.get("/api/me/accounts").status_code == 401


def test_start_gives_the_sign_in_page_with_a_state_for_this_person(tmp_path):
    client, hub, user, auth, _ = setup(tmp_path)
    url = client.post("/api/me/accounts/discord/start", headers=auth).json()["url"]
    query = parse_qs(urlparse(url).query)
    assert url.startswith("https://discord.com/oauth2/authorize?")
    assert query["redirect_uri"] == ["https://cadence.example/api/me/accounts/discord/callback"]
    assert query["state"][0].startswith(f"discord.{user.id}.")
    assert client.post("/api/me/accounts/teams/start", headers=auth).status_code == 404


def test_the_callback_saves_the_account_and_tells_every_space(tmp_path):
    client, hub, user, auth, seen = setup(tmp_path)
    state = make_state("discord-secret", user.id, "discord")
    answer = client.get(f"/api/me/accounts/discord/callback?code=good&state={state}", follow_redirects=False)
    assert answer.status_code == 302 and answer.headers["location"] == "https://app.example/?connected=discord"
    assert seen == [("discord", "good", "https://cadence.example/api/me/accounts/discord/callback")]
    assert [a.account_id for a in hub.linked.of(user.id)] == ["80351110224678912"]
    assert hub.shared == [(user.id, None)]
    listed = client.get("/api/me/accounts", headers=auth).json()["accounts"]
    assert listed == [{"platform": "discord", "name": "Luca", "avatarUrl": "https://cdn/x.png"}]


def test_a_forged_expired_or_refused_sign_in_saves_nothing(tmp_path):
    client, hub, user, auth, _ = setup(tmp_path)
    good = make_state("discord-secret", user.id, "discord")
    for query, error in (
        (f"code=good&state={make_state('discord-secret', user.id, 'discord', now=0)}", "expired"),
        (f"code=good&state={make_state('wrong', user.id, 'discord')}", "expired"),
        (f"code=good&state={make_state('slack-secret', user.id, 'slack')}", "expired"),
        (f"error=access_denied&state={good}", "cancelled"),
        (f"code=bad&state={good}", "failed"),
    ):
        answer = client.get(f"/api/me/accounts/discord/callback?{query}", follow_redirects=False)
        assert answer.headers["location"] == f"https://app.example/?connect_error={error}", query
    assert hub.linked.of(user.id) == [] and hub.shared == []


def test_disconnect_tells_every_space(tmp_path):
    client, hub, user, auth, _ = setup(tmp_path)
    hub.linked.link(user.id, LinkedAccount("slack", "U0R7JM", "Luca"))
    assert client.post("/api/me/accounts/slack/remove", headers=auth).json() == {"removed": True}
    assert hub.linked.of(user.id) == []
    assert hub.shared[0][0] == user.id and hub.shared[0][1].account_id == "U0R7JM"
    assert client.post("/api/me/accounts/slack/remove", headers=auth).json() == {"removed": False}


def test_the_browser_goes_back_to_the_address_the_sign_in_started_from(tmp_path):
    # Logged in on the server's own address, not on CADENCE_APP_URL: going back
    # to the app address would show a logged-out landing page (1/12).
    client, hub, user, auth, _ = setup(tmp_path)
    url = client.post("/api/me/accounts/discord/start", headers={**auth, "Origin": "https://cadence.example"}).json()["url"]
    state = parse_qs(urlparse(url).query)["state"][0]
    answer = client.get(f"/api/me/accounts/discord/callback?code=good&state={state}", follow_redirects=False)
    assert answer.headers["location"] == "https://cadence.example/?connected=discord"
    # An unknown address is never a destination: back to the app address.
    url = client.post("/api/me/accounts/discord/start", headers={**auth, "Origin": "https://evil.example"}).json()["url"]
    state = parse_qs(urlparse(url).query)["state"][0]
    answer = client.get(f"/api/me/accounts/discord/callback?error=access_denied&state={state}", follow_redirects=False)
    assert answer.headers["location"] == "https://app.example/?connect_error=cancelled"
