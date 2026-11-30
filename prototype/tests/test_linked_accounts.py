"""
Connected accounts (linked_accounts.py, DECISIONS.md 30/11): a person links
their Discord or Slack account from the web profile with the platform's own
sign-in, so Luca on Discord is Luca on the web without a typed code.
No network: the sign-in answers are the platforms' documented shapes.
"""

from __future__ import annotations

from urllib.parse import parse_qs, urlparse

import pytest

from mulca_discord.coordinator.texts import SLACK_ID_BASE
from mulca_discord.slack.ids import member_id as slack_member_id
from mulca_discord.web.accounts import Accounts
from mulca_discord.web.linked_accounts import (
    LinkedAccount,
    LinkedAccounts,
    account_member_id,
    authorize_url,
    discord_account,
    make_state,
    read_state,
    slack_account,
)
from mulca_discord.web.store import WebStore

SECRET = "test-secret"


def people(tmp_path):
    store = WebStore(tmp_path / "w.db")
    accounts = Accounts(store.connection)
    luca, _ = accounts.register("luca@example.com", "long enough", "Luca Bianchi")
    sara, _ = accounts.register("sara@example.com", "long enough", "Sara Neri")
    return store, LinkedAccounts(store.connection), luca, sara


def test_the_member_id_is_the_one_every_channel_already_uses():
    assert account_member_id("discord", "112233445566778899") == 112233445566778899
    # Slack: exactly what the Slack channel uses for this person (slack/ids.py).
    assert account_member_id("slack", "U07ABC12DEF") == slack_member_id("U07ABC12DEF")
    assert account_member_id("slack", "U07ABC12DEF") > SLACK_ID_BASE
    for platform, bad in (("discord", "12ab"), ("slack", "U07-ABC"), ("teams", "1")):
        with pytest.raises(ValueError):
            account_member_id(platform, bad)


def test_an_account_belongs_to_one_person_and_one_per_platform(tmp_path):
    store, linked, luca, sara = people(tmp_path)
    assert linked.link(luca.id, LinkedAccount("discord", "111", "luca_b")) is None
    assert [a.account_id for a in linked.of(luca.id)] == ["111"]
    # Linking another Discord account replaces the first one.
    assert linked.link(luca.id, LinkedAccount("discord", "222", "luca_alt")) is None
    assert [a.account_id for a in linked.of(luca.id)] == ["222"]
    # The same Discord account signed in from Sara's profile moves to Sara.
    assert linked.link(sara.id, LinkedAccount("discord", "222", "luca_alt")) == luca.id
    assert linked.of(luca.id) == []
    assert [a.account_id for a in linked.of(sara.id)] == ["222"]
    # Slack is a separate link.
    linked.link(sara.id, LinkedAccount("slack", "U1ABC", "Sara"))
    assert [a.platform for a in linked.of(sara.id)] == ["discord", "slack"]


def test_disconnect_removes_only_that_platform(tmp_path):
    store, linked, luca, _ = people(tmp_path)
    linked.link(luca.id, LinkedAccount("discord", "111", "luca_b"))
    linked.link(luca.id, LinkedAccount("slack", "U9", "Luca"))
    gone = linked.remove(luca.id, "discord")
    assert gone is not None and gone.member_id == 111
    assert [a.platform for a in linked.of(luca.id)] == ["slack"]
    assert linked.remove(luca.id, "discord") is None


def test_a_malformed_account_id_is_not_saved(tmp_path):
    store, linked, luca, _ = people(tmp_path)
    with pytest.raises(ValueError):
        linked.link(luca.id, LinkedAccount("discord", "not-a-number"))
    assert linked.of(luca.id) == []


def test_the_state_names_the_person_and_the_platform_and_expires():
    state = make_state(SECRET, 42, "discord", now=1000)
    assert read_state(SECRET, state, "discord", now=1100) == 42
    assert read_state(SECRET, state, "slack", now=1100) is None  # another platform's callback
    assert read_state(SECRET, state, "discord", now=1000 + 601) is None  # older than ten minutes
    assert read_state("other-secret", state, "discord", now=1100) is None
    forged = state.replace(".42.", ".43.")
    assert read_state(SECRET, forged, "discord", now=1100) is None
    assert read_state(SECRET, "", "discord") is None


def test_the_sign_in_asks_only_for_who_you_are():
    query = parse_qs(urlparse(authorize_url("discord", "123", "https://c.example/cb", "s")).query)
    assert query["scope"] == ["identify"] and query["response_type"] == ["code"]
    assert query["redirect_uri"] == ["https://c.example/cb"] and query["state"] == ["s"]
    query = parse_qs(urlparse(authorize_url("slack", "1.2", "https://c.example/cb", "s")).query)
    assert query["scope"] == ["openid profile"] and query["client_id"] == ["1.2"]


def test_the_platform_answers_become_an_account():
    account = discord_account({"id": "80351110224678912", "username": "nelly", "global_name": "Nelly", "avatar": "8342729096ea3675442027381ff50dfe"})
    assert (account.platform, account.account_id, account.name) == ("discord", "80351110224678912", "Nelly")
    assert account.avatar_url == "https://cdn.discordapp.com/avatars/80351110224678912/8342729096ea3675442027381ff50dfe.png?size=128"
    assert discord_account({"id": "1", "username": "x", "avatar": None}).avatar_url == ""
    account = slack_account({"ok": True, "sub": "U0R7JM", "https://slack.com/user_id": "U0R7JM", "name": "Sara Neri", "picture": "https://p/s.png"})
    assert (account.account_id, account.name, account.avatar_url) == ("U0R7JM", "Sara Neri", "https://p/s.png")
    assert account.to_json() == {"platform": "slack", "name": "Sara Neri", "avatarUrl": "https://p/s.png"}
