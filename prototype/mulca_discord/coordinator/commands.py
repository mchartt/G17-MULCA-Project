"""
/coordinator slash commands, and install_coordinator() which adds them.

  /coordinator profile discipline skills weekly_hours   your own profile
  /coordinator kickoff text                             assignment -> charter card
  /coordinator plan                                     the project state, only for you
  /coordinator link code                                share the project with a web space
  /coordinator me code                                  be the same member here as on the web
  /coordinator unlink                                   back to this channel's own plan
  /coordinator catchup                                  what you missed in the other channels

Switched off by default: install_coordinator() does nothing unless
MULCA_COORDINATOR_ENABLED is on, so without it MULCA is exactly as before.
MUCA-Server must run with MUCA_COORDINATOR_ENABLED too.
"""

from __future__ import annotations

import os
from collections.abc import Mapping
from typing import TYPE_CHECKING

import discord
from discord import app_commands

from ..files import FileStore
from ..slack.commands import Usage, waits_on as parse_waits_on
from .bridge import CoordinatorBridge, answer_text
from .cards import CardButton
from .texts import catchup_text, owner_text

if TYPE_CHECKING:
    from ..runtime import BotManager

ENABLED_ENV_VAR = "MULCA_COORDINATOR_ENABLED"
VOICE_WHERE = "Join the group's voice channel first, then run `/coordinator voice` again (or pick the channel in the command)."
HELP_TEXT = (
    "**Cadence in three steps**\n"
    "1. **Link this channel** to your project: paste the web space's invite link here (or `/coordinator link <code>`).\n"
    "2. **Talk as usual.** When something has no owner, no date or no decision, I post a card: one click to confirm.\n"
    "3. **In a call**, join the voice channel and run `/coordinator voice`: I listen, keep the transcript "
    "(`/coordinator transcript`) and turn what you decide into cards.\n"
    "Ask me anything about the project by writing **Cadence** or @-mentioning me. Everything is saved in the web space too.\n\n"
    "More: `/coordinator plan` · `newtask` · `task` · `checkin` · `why` · `catchup` · `me` (same person here and on the web)"
)
TRUE_WORDS = frozenset({"1", "true", "yes", "on"})


def coordinator_enabled(env: Mapping[str, str] = os.environ) -> bool:
    return env.get(ENABLED_ENV_VAR, "").strip().lower() in TRUE_WORDS


def install_coordinator(
    manager: "BotManager",
    tree: app_commands.CommandTree,
    env: Mapping[str, str] = os.environ,
) -> CoordinatorBridge | None:
    """Add /coordinator and the card buttons, if switched on. Returns the bridge."""
    if not coordinator_enabled(env):
        return None
    bridge = CoordinatorBridge(manager)
    bridge.files = FileStore.from_env()
    bridge.attach()
    CardButton.bridge = bridge
    # Messages for Cadence in linked channels are answered by the coordinator
    # (bots added later get it from the manager, runtime.py).
    manager.coordinator_chat = bridge
    for bot in manager.bots:
        bot.coordinator_chat = bridge
        # Every linked channel listens from the start (bridge.warm_up), so a
        # card made on the web or on Slack also shows on Discord.
        bot.after_ready.append(bridge.warm_up)
    # Like the lab's add_view: no API call, just the custom_id -> class mapping,
    # so cards posted before a restart answer again at once.
    manager.primary.client.add_dynamic_items(CardButton)
    bridge._buttons_on.add(id(manager.primary.client))
    tree.add_command(CoordinatorGroup(bridge))
    _replace_lab_commands(tree)
    return bridge


# The lab's commands for every member (commands.py) that belong to its MULCA
# study, not to Cadence: /diary (the study's diary form), /listen ("toggle"
# mode, which Cadence's voice never uses) and /help (MULCA's own help, with
# "MULCA start"). With the coordinator on they would sit next to /coordinator
# and confuse the group: /diary and /listen go, /help answers with Cadence's
# help. Admins keep /mulca; /restart stays (it restarts the channel's session).
LAB_MEMBER_COMMANDS = ("diary", "listen", "help")


async def _cadence_help(interaction: discord.Interaction) -> None:
    await interaction.response.send_message(HELP_TEXT, ephemeral=True)


def _replace_lab_commands(tree: app_commands.CommandTree) -> None:
    remove = getattr(tree, "remove_command", None)
    if remove is None:
        return
    for name in LAB_MEMBER_COMMANDS:
        remove(name)
    tree.add_command(
        app_commands.Command(name="help", description="How to use Cadence here, in three steps.", callback=_cadence_help)
    )


class CoordinatorGroup(app_commands.Group):
    """/coordinator: for every member of a linked channel."""

    def __init__(self, bridge: CoordinatorBridge) -> None:
        super().__init__(name="coordinator", description="The group's project coordinator.")
        self._bridge = bridge

    @app_commands.command(name="profile", description="Save your profile for this project.")
    @app_commands.describe(
        discipline="What you study, e.g. Computer Engineering",
        skills="Comma separated, e.g. React, testing, writing",
        weekly_hours="Hours per week you can give the project",
    )
    async def profile(
        self,
        interaction: discord.Interaction,
        discipline: str = "",
        skills: str = "",
        weekly_hours: app_commands.Range[int, 0, 80] | None = None,
    ) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        answer = await self._bridge.send_command(
            interaction,
            "profile",
            {"discipline": discipline, "skills": skills, "weekly_hours": weekly_hours},
        )
        await interaction.followup.send(answer_text(answer), ephemeral=True)

    @app_commands.command(name="kickoff", description="Paste the assignment: the coordinator proposes the project charter.")
    @app_commands.describe(text="The text of the assignment (deliverables, deadlines)")
    async def kickoff(self, interaction: discord.Interaction, text: str) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        answer = await self._bridge.send_command(interaction, "kickoff", {"text": text})
        await interaction.followup.send(answer_text(answer), ephemeral=True)

    @app_commands.command(name="planning", description="Write the tasks: the coordinator suggests who takes each one.")
    @app_commands.describe(tasks="The tasks, separated by ';' (e.g. Server API; UI screens; Slides)")
    async def planning(self, interaction: discord.Interaction, tasks: str) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        # Discord has no multi-line option: ';' separates the tasks.
        text = "\n".join(part.strip() for part in tasks.split(";") if part.strip())
        answer = await self._bridge.send_command(interaction, "planning", {"text": text})
        await interaction.followup.send(answer_text(answer), ephemeral=True)

    @app_commands.command(name="checkin", description="Compare the plan with reality: what is late or at risk.")
    async def checkin(self, interaction: discord.Interaction) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        answer = await self._bridge.send_command(interaction, "checkin")
        await interaction.followup.send(answer_text(answer), ephemeral=True)

    @app_commands.command(name="task", description="Update a task: its number in /coordinator plan, then what changes.")
    @app_commands.describe(
        task="The task's number in /coordinator plan",
        status="The new status",
        waits_on="Numbers of the tasks it waits on, e.g. 1, 2 (or: nothing)",
        due="The new date, YYYY-MM-DD",
    )
    @app_commands.choices(
        status=[app_commands.Choice(name=s, value=s) for s in ("todo", "doing", "done", "blocked")]
    )
    async def task(
        self,
        interaction: discord.Interaction,
        task: app_commands.Range[int, 1, 99],
        status: str | None = None,
        waits_on: str | None = None,
        due: str | None = None,
    ) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        args, problem = task_args(task, status, waits_on, due)
        if problem:
            await interaction.followup.send(problem, ephemeral=True)
            return
        answer = await self._bridge.send_command(interaction, "task", args)
        await interaction.followup.send(answer_text(answer), ephemeral=True)

    @app_commands.command(name="newtask", description="Add a task to the plan (shared with the web app and Slack).")
    @app_commands.describe(
        title="The task in a few words, e.g. Print the survey results",
        waits_on="Numbers of the tasks it waits on, e.g. 1, 2",
        due="Its date, YYYY-MM-DD",
    )
    async def newtask(
        self,
        interaction: discord.Interaction,
        title: str,
        waits_on: str | None = None,
        due: str | None = None,
    ) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        args, problem = task_args(None, None, waits_on, due)
        if problem:
            await interaction.followup.send(problem, ephemeral=True)
            return
        answer = await self._bridge.send_command(interaction, "task", {"add": title, **args})
        await interaction.followup.send(answer_text(answer), ephemeral=True)

    @app_commands.command(name="voice", description="Let Cadence listen to the group's voice call: transcript and cards.")
    @app_commands.describe(channel="The voice channel (default: the one you are in now)")
    async def voice(self, interaction: discord.Interaction, channel: discord.VoiceChannel | None = None) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        channel = channel or getattr(getattr(interaction.user, "voice", None), "channel", None)
        if channel is None:
            await interaction.followup.send(VOICE_WHERE, ephemeral=True)
            return
        await interaction.followup.send(await self._bridge.serve_voice(interaction, channel), ephemeral=True)

    @app_commands.command(name="help", description="How to use Cadence here, in three steps.")
    async def help(self, interaction: discord.Interaction) -> None:
        await interaction.response.send_message(HELP_TEXT, ephemeral=True)

    @app_commands.command(name="transcript", description="What was said in the voice call lately (transcribed), only for you.")
    @app_commands.describe(minutes="How far back, in minutes (default 60)")
    async def transcript(self, interaction: discord.Interaction, minutes: app_commands.Range[int, 1, 1440] = 60) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        answer = await self._bridge.send_command(interaction, "transcript", {"minutes": minutes})
        await interaction.followup.send(answer_text(answer)[:1900], ephemeral=True)

    @app_commands.command(name="why", description="Ask why the group decided something: the answer cites the decision log.")
    @app_commands.describe(question="e.g. Why did we drop the notifications?")
    async def why(self, interaction: discord.Interaction, question: str) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        answer = await self._bridge.send_command(interaction, "why", {"question": question})
        await interaction.followup.send(answer_text(answer), ephemeral=True)

    @app_commands.command(name="ask", description="Ask about the plan, the dates or the decisions: the answer cites what is saved.")
    @app_commands.describe(question="e.g. Who does the slides, and by when?")
    async def ask(self, interaction: discord.Interaction, question: str) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        answer = await self._bridge.send_command(interaction, "ask", {"question": question})
        await interaction.followup.send(answer_text(answer), ephemeral=True)

    @app_commands.command(name="link", description="Share this channel's project with a web space (plan, decisions, cards).")
    @app_commands.describe(code="The invite code of the web space (shown in the web app)")
    async def link(self, interaction: discord.Interaction, code: str) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        answer = await self._bridge.send_command(interaction, "link", {"code": code})
        await interaction.followup.send(answer_text(answer), ephemeral=True)

    @app_commands.command(name="me", description="Be the same member here as on the web or Slack (your tasks and profile follow you).")
    @app_commands.describe(code="Your personal code from the web app or from Slack. Leave it empty to get a code here.")
    async def me(self, interaction: discord.Interaction, code: str = "") -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        answer = await self._bridge.send_command(interaction, "me", {"code": code})
        await interaction.followup.send(answer_text(answer), ephemeral=True)

    @app_commands.command(name="unlink", description="Stop sharing the project with the web space.")
    async def unlink(self, interaction: discord.Interaction) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        answer = await self._bridge.send_command(interaction, "unlink")
        await interaction.followup.send(answer_text(answer), ephemeral=True)

    @app_commands.command(name="catchup", description="What you missed in the group's other channels (only you see it).")
    async def catchup(self, interaction: discord.Interaction) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        answer = await self._bridge.send_command(interaction, "catchup")
        await interaction.followup.send(catchup_text(answer), ephemeral=True)

    @app_commands.command(name="plan", description="Show the project state (only you see it).")
    async def plan(self, interaction: discord.Interaction) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        answer = await self._bridge.send_command(interaction, "state")
        if answer is None or answer.get("event") != "coordinator_state":
            await interaction.followup.send(answer_text(answer), ephemeral=True)
            return
        await interaction.followup.send(embed=state_embed(answer.get("state", {})), ephemeral=True)


def state_embed(state: dict) -> discord.Embed:
    """The project state as one private embed."""
    embed = discord.Embed(title="Cadence · Project plan", colour=discord.Colour(0x6C5CE7))
    charter = state.get("charter")
    embed.add_field(
        name="Goal",
        value=charter["goal"][:1000] if charter else "No charter yet: create the project in the web app, then link this channel with /coordinator link.",
        inline=False,
    )
    names = state.get("names", {})  # id -> name, also for members of a linked channel
    sections = {
        "Milestones": [f"{m['title']} — {m.get('due_date') or 'no date'}" for m in state.get("milestones", [])],
        "Members": [
            f"{m['display_name']}" + (f" · {m['discipline']}" if m.get("discipline") else "")
            for m in state.get("members", [])
        ],
        # Numbered: /coordinator task takes this number.
        "Tasks": [
            f"{n}. {t['title']} · {t['status']}" + (f" · {owner_text(t['owner_id'], names)}" if t.get("owner_id") else "")
            + (f" · {t['due_date']}" if t.get("due_date") else "")
            for n, t in enumerate(state.get("tasks", []), start=1)
        ],
        "Decisions": [f"{d['question']} → {d['choice']}" for d in state.get("decisions", [])],
    }
    for name, lines in sections.items():
        value = "\n".join(f"• {line}" for line in lines)[:1000] or "—"
        embed.add_field(name=name, value=value, inline=False)
    return embed


def task_args(task: int | None, status: str | None, waits_on: str | None, due: str | None) -> tuple[dict, str]:
    """
    The options of /coordinator task and newtask as the server's "task"
    arguments (the same as Slack's `task ...`, slack/commands.py), or the
    sentence that says what is wrong.
    """
    args: dict = {} if task is None else {"task": str(task)}
    if status:
        args["status"] = status
    if waits_on is not None:
        try:
            args["depends_on"] = parse_waits_on(waits_on)
        except Usage:
            return {}, "Write the numbers of the tasks it waits on, e.g. `1, 2`, or `nothing`."
    if due:
        args["due"] = due.strip()
    if task is not None and len(args) == 1:
        return {}, "Say what changes: a status, what it waits on, or a date."
    return args, ""
