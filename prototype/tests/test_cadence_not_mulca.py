"""With the Group Coordinator on, the Discord bot is Cadence: nothing the members see names MULCA or its study."""

from __future__ import annotations

from datetime import datetime, timezone
from types import SimpleNamespace

from discord import app_commands

from mulca_discord import messages
from mulca_discord.commands import install_commands
from mulca_discord.coordinator.bridge import NOT_LINKED
from mulca_discord.coordinator.cards import CardButton
from mulca_discord.coordinator.commands import HELP_TEXT, install_coordinator
from mulca_discord.discord_client import build_discord_client
from mulca_discord.links import LinkStore
from mulca_discord.runtime import BotManager
from mulca_discord.sessions import SessionRegistry

ON = {"MULCA_COORDINATOR_ENABLED": "1"}


def manager_and_tree():
    client = build_discord_client(muca_server_url="ws://unused/", store=LinkStore(":memory:"))
    manager = BotManager([client.mulca_runtime])
    return manager, install_commands(manager)


def teardown_function() -> None:
    CardButton.bridge = None
    SessionRegistry.on_coordinator_event = None


def test_without_cadence_the_lab_commands_stay():
    manager, tree = manager_and_tree()
    assert install_coordinator(manager, tree, env={}) is None
    assert {command.name for command in tree.get_commands()} == {"restart", "listen", "help", "diary", "mulca"}


async def test_with_cadence_the_study_commands_give_way_and_help_is_cadences():
    manager, tree = manager_and_tree()
    install_coordinator(manager, tree, env=ON)

    assert {command.name for command in tree.get_commands()} == {"restart", "help", "mulca", "coordinator"}
    sent = []

    async def send_message(text, ephemeral=False):
        sent.append((text, ephemeral))

    interaction = SimpleNamespace(response=SimpleNamespace(send_message=send_message))
    await tree.get_command("help").callback(interaction)
    assert sent == [(HELP_TEXT, True)]
    assert "MULCA" not in HELP_TEXT


async def failed_command_says(manager, tree) -> str:
    sent = []

    async def send_message(text, ephemeral=False):
        sent.append(text)

    interaction = SimpleNamespace(command=None, response=SimpleNamespace(is_done=lambda: False, send_message=send_message))
    await tree.on_error(interaction, app_commands.AppCommandError("boom"))
    (text,) = sent
    return text


async def test_a_failed_command_names_cadence_when_it_is_on():
    manager, tree = manager_and_tree()
    assert await failed_command_says(manager, tree) == "That didn't work; the error is in MULCA's logs."
    install_coordinator(manager, tree, env=ON)
    assert await failed_command_says(manager, tree) == "That didn't work; the error is in Cadence's logs."


def test_no_bot_name_in_the_shared_limit_notices():
    budget = SimpleNamespace(kind="daily", scope="pool", used=1.0, limit=1.0, resets_at=datetime.now(timezone.utc))
    for text in (
        messages.limit_warning(budget),
        messages.listening_only(budget),
        messages.text_only(budget),
        messages.limit_reached(budget),
    ):
        assert "MULCA" not in text and "the shared usage limit" in text


def test_the_unlinked_answer_names_cadence():
    assert "MULCA" not in NOT_LINKED and NOT_LINKED.startswith("Cadence")
