"""
SlackHub: the Slack side of the Group Coordinator, between Slack and
MUCA-Server. The Slack twin of web/hub.py and coordinator/bridge.py.

A Slack channel the bot was invited to is one MUCA conversation,
"slack:<channel id>". It can be linked to a web space with
/coordinator link <invite code>, like a Discord channel.

Going out (a member acts):
    on_message   a message in the channel -> user_text (the agent may answer);
                 with files -> coordinator_command "ask" with their text
    on_command   /coordinator ...         -> coordinator_command
    on_action    a card button            -> proposal_response
Coming back (MUCA-Server answers), _on_coordinator_event:
    coordinator_proposal -> the card is posted in the channel, or updated
    coordinator_mirror   -> a message written in a linked channel, as one line
    notice / state with a request id -> the private answer to a command or click

How Slack delivers events (Socket Mode) is in __main__.py; here there is no
Slack SDK at all, only the small SlackApi interface (api.py).
"""

from __future__ import annotations

import asyncio
import logging
import os
import re
import uuid
from collections.abc import Iterable

from muca_server.protocol import CoordinatorCommandMessage, ProposalResponseMessage

from ..addressing import FollowUps, for_cadence
from ..attachments import calls_cadence, files_for_cadence, read_attachments
from ..files import FileStore
from ..invites import invite_in
from ..coordinator.card_content import why_text
from ..coordinator.cards import split_action
from ..coordinator.mirror_look import author_name, avatar_url
from ..coordinator.place import place_command
from ..coordinator.texts import catchup_text, mirror_text
from ..courses import DEFAULT_COURSE
from ..muca_client import MucaConnectionLost
from ..photos import LOOK_WAIT_SECONDS, RecentPhotos, asked_to_look
from ..sessions import Scope, ScopeSession, SessionRegistry
from . import ids
from .api import FileRefused, SlackApi
from .cards import ACTION_ID, card_blocks, card_text, to_mrkdwn
from .commands import Usage, parse, state_text

logger = logging.getLogger(__name__)

AGENT_NAME = "Cadence"
PREFIX = "slack:"
ANSWER_TIMEOUT_SECONDS = 60
MENTION = "@coordinator"
USER_MENTION = re.compile(r"<@([A-Z0-9]+)>")
CHANNEL_ONLY = "The coordinator works in a channel, not in a direct message. Invite it to your group's channel."
UNAVAILABLE = "The coordinator is not available right now. Try again in a minute."
NO_ANSWER = "The coordinator is still working. If it succeeds, the card appears in this channel: no need to try again."
WELCOME = (
    "*Hi, I'm Cadence, your group's project coordinator.*\n"
    "1. Paste your web space's invite link here (or `/coordinator link <code>`): plan, tasks and cards become shared.\n"
    "2. Talk as usual: when something has no owner, no date or no decision, I post a card to confirm with one click.\n"
    "Ask me anything about the project by writing *Cadence* or @-mentioning me. `/coordinator help` lists the rest."
)
NO_FILE_ACCESS = (
    "I can't open the files shared here yet: this workspace added me before I could read files. Add me again with "
    "*Add Cadence to Slack* in the web app (Connect Slack or Discord), or attach the file in the web chat."
)
# Slack has no "typing" for bots: this line stands for it, then becomes the answer.
THINKING = "_Cadence is thinking…_"
SEARCHING = "_Cadence is searching the web…_"
# A late answer that has not come after this long: the thinking line says so.
LATE_ANSWER_SECONDS = 180


class SlackReply:
    """One agent reply as ReplyDispatcher sees a Discord message: .content and edit()."""

    def __init__(self, channel: "SlackChannel", ts: str, content: str) -> None:
        self._channel = channel
        self.ts = ts
        self.content = content

    async def edit(self, *, content: str) -> None:
        self.content = content
        await self._channel.api.update(self._channel.id, self.ts, to_mrkdwn(content))


class SlackChannel:
    """A Slack channel as a reply target (what a Discord channel is for dispatch.py)."""

    def __init__(self, api: SlackApi, channel_id: str, on_sent=None) -> None:
        self.api = api
        self.id = channel_id
        # Called after a line Cadence wrote unasked (the plan opener, a progress
        # question): the hub notes the follow-up window (addressing.FollowUps).
        self._on_sent = on_sent

    async def send(self, content: str | None = None, **_) -> SlackReply:
        text = content or ""
        reply = SlackReply(self, await self.api.post(self.id, to_mrkdwn(text)), text)
        if self._on_sent is not None and text.strip():
            self._on_sent(self.id)
        return reply


class SlackFile:
    """A file of a Slack message, as attachments.read_attachments reads one (a discord.Attachment)."""

    def __init__(self, api: SlackApi, channel: str, file: dict) -> None:
        self._api, self._channel = api, channel
        self._url = str(file.get("url_private_download") or file.get("url_private") or "")
        self.filename = str(file.get("name") or file.get("title") or "file")
        self.size = file.get("size") if isinstance(file.get("size"), int) else 0
        # A link to Google Drive and the like is not a file Slack holds: named, never read.
        self.content_type = str(file.get("mimetype") or "")
        self.external = file.get("mode") == "external" or file.get("is_external") is True
        self.refused = False  # Slack did not give it to the bot

    async def read(self) -> bytes:
        if self.external:
            raise ValueError("kept outside Slack")
        try:
            return await self._api.download(self._channel, self._url)
        except FileRefused:
            self.refused = True
            raise


class SlackHub:
    def __init__(
        self,
        api: SlackApi,
        muca_url: str,
        *,
        registry: SessionRegistry | None = None,
        course: str = DEFAULT_COURSE,
        files: FileStore | None = None,
    ) -> None:
        self._api = api
        # Channels where Slack refused a custom name (no chat:write.customize): one-line copies there.
        self._plain_copies: set[str] = set()
        self.registry = registry or SessionRegistry(muca_url)
        # Instance attribute: this registry's events come here, not to Discord's bridge.
        self.registry.on_coordinator_event = self._on_coordinator_event
        self._course = course
        # The originals of the files shared here, for the web space's Library (files.py).
        self.files = files
        self._channels: dict[str, SlackChannel] = {}
        self._waiting: dict[str, asyncio.Future] = {}
        # (channel, proposal id) -> timestamp of the Slack message showing the
        # card there. Per channel: two Slack channels linked to the same web
        # space each show their own copy of a group's card.
        self._cards: dict[tuple[str, str], str] = {}
        # proposal id -> the last proposal seen, for "Why?" (this run only)
        self._proposals: dict[str, dict] = {}
        # Messages for Cadence (addressing.for_cadence, as on the web app):
        # follow-ups per channel, and late answers: request id ->
        # (channel, the "thinking" message's timestamp or "", maybe).
        self._follow_ups = FollowUps()
        self._photos = RecentPhotos()
        self._late: dict[str, tuple[str, str, bool]] = {}
        # The "thinking" line of each request being answered: (channel, timestamp).
        self._lines: dict[str, tuple[str, str]] = {}
        self._answers: set[asyncio.Task] = set()
        # Channels already told that Cadence has no access to files there (once per run).
        self._told_no_files: set[str] = set()

    async def wait_for_answers(self) -> None:
        """Wait for the follow-ups being answered in the background (tests, shutdown)."""
        # Only the unfinished ones: awaiting finished tasks never yields, so the
        # done-callbacks that empty the set would never run (a busy loop).
        while pending := [t for t in self._answers if not t.done()]:
            await asyncio.gather(*pending, return_exceptions=True)

    # ------------------------------------------------------------------
    # Going out
    # ------------------------------------------------------------------

    def _is_me(self, user: str) -> bool:
        """Cadence's own Slack user (one per workspace when it is in several, workspaces.py)."""
        is_me = getattr(self._api, "is_me", None)
        return is_me(user) if is_me is not None else user == self._api.bot_user

    async def on_message(self, event: dict) -> None:
        """A Slack "message" event. Only plain messages written by people in a channel."""
        if event.get("subtype") not in (None, "file_share") or event.get("bot_id") or event.get("channel_type") == "im":
            return  # edits, joins, bots (also our own posts), direct messages
        channel, user = event.get("channel", ""), event.get("user", "")
        text = (event.get("text") or "").strip()
        shared = [f for f in event.get("files") or [] if isinstance(f, dict)]
        if not channel or not user or self._is_me(user) or not (text or shared):
            return
        code = invite_in(text)
        if code is not None:
            # A web space's invite link pasted here links the channel (one step, invites.py).
            await self._api.post(channel, await self.on_command(channel, user, f"link {code}"))
            return
        roster = await self._api.roster(channel)
        mentions_bot = any(self._is_me(m[1]) for m in USER_MENTION.finditer(text)) or MENTION in text.lower()
        # "<@U123>" means nothing to the model: write the person's name.
        readable = USER_MENTION.sub(
            lambda m: MENTION if self._is_me(m[1]) else f"@{roster.get(m[1], 'someone')}", text
        )

        files = [SlackFile(self._api, channel, f) for f in shared]
        opened = await self._photo_asked(channel, user, readable, files, roster.values(), tagged=mentions_bot)
        if opened is not None:
            if await self._files(channel, user, readable, opened, tagged=True):
                return
        elif files and await self._files(channel, user, readable, files, tagged=mentions_bot):
            return
        if not text:
            return  # only a picture, between members

        routed = for_cadence(readable, follow_ups=self._follow_ups, place=channel,
                             member_names=roster.values(), tagged=mentions_bot, member=user)
        offered = routed is not None and routed[2]  # a follow-up: asked AND sent on as chat
        if routed is not None:
            question, maybe, also_chat = routed
            if not also_chat:
                await self._answer_in_channel(channel, user, question, maybe, said=readable)
                return
            # A follow-up: asked in the background; the user_text below says so
            # (offered_to_ask), so the server's R10 holds whichever arrives first.
            task = asyncio.create_task(self._answer_in_channel(channel, user, question, maybe, said=readable, chat=True))
            self._answers.add(task)
            task.add_done_callback(self._answers.discard)
            await asyncio.sleep(0)

        async def action(client) -> None:
            await client.send_participants(_participants(roster), modality="text")
            await client.send_user_text(
                speaker=ids.member_id(user),
                speaker_name=roster.get(user, "member"),
                text=readable,
                mentions_assistant=mentions_bot,
                offered_to_ask=offered,
            )

        try:
            await self._run(channel, action)
        except (ConnectionError, OSError, MucaConnectionLost):
            logger.exception("MUCA-Server unreachable; Slack message not delivered")

    async def _photo_asked(
        self, channel: str, user: str, text: str, files: list[SlackFile], names: Iterable[str], *, tagged: bool
    ) -> list[SlackFile] | None:
        """The files to open when a member asks Cadence to look at a photo without calling it (photos.py)."""
        candidate = self._photos.candidate(
            channel, text, [f for f in files if not f.external], follow_ups=self._follow_ups, member=user, member_names=names, tagged=tagged
        )

        async def ask(args: dict) -> dict | None:
            return await self._ask(channel, user, lambda request_id: CoordinatorCommandMessage(
                event="coordinator_command", command="look", member_id=ids.member_id(user), args=args,
                channel="slack", request_id=request_id,
            ), timeout=LOOK_WAIT_SECONDS)

        return candidate.files if await asked_to_look(candidate, ask) else None

    async def _files(self, channel: str, user: str, text: str, files: list[SlackFile], *, tagged: bool) -> bool:
        """
        Files shared with a message: Cadence reads them against the plan
        (attachments.files_for_cadence says when). False = an ordinary message.
        """
        attached = await read_attachments(files, pictures=calls_cadence(text, tagged=tagged), store=self.files, owner="slack")
        if any(f.refused for f in files):
            # Said in words: without the scope every file looks unreadable, and nobody would know why.
            logger.warning("Slack channel %s: a file could not be downloaded (is the files:read scope there?)", channel)
            if not any(a.readable or a.pictures for a in attached):
                if channel not in self._told_no_files:
                    self._told_no_files.add(channel)
                    await self._api.post(channel, NO_FILE_ACCESS)
                return False  # its words, if any, are still answered
        args = files_for_cadence(text, attached, tagged=tagged)
        if args is None:
            return False
        await self._answer_in_channel(channel, user, args["question"], False, args=args)
        return True

    async def on_joined(self, event: dict) -> None:
        """
        Slack "member_joined_channel": when Cadence itself is added to a
        channel, it says in two lines how to start (and opens the channel's
        session, so cards of a linked project reach it).
        """
        if not self._is_me(event.get("user", "")) or not event.get("channel"):
            return
        channel = event["channel"]
        await self._api.post(channel, WELCOME)
        try:
            roster = await self._api.roster(channel)

            async def action(client) -> None:
                await client.send_participants(_participants(roster), modality="text")

            await self._run(channel, action)
        except Exception:
            logger.exception("Could not open the session of Slack channel %s", channel)

    async def _answer_in_channel(
        self, channel: str, user: str, question: str, maybe: bool, said: str = "", *, chat: bool = False,
        args: dict | None = None,
    ) -> None:
        """
        Cadence answers in the channel from everything the project holds
        (command "ask": who asks, their tasks, the task they talk about). A
        sure call shows "Cadence is thinking…" at once, then that line becomes
        the answer; a "maybe" may end in silence, so it shows nothing first.
        """
        self._follow_ups.asked(channel, user)  # only this member's next messages are follow-ups
        # So may a file shared without calling Cadence (attachments.files_for_cadence).
        unasked = (args or {}).get("unasked") is True
        thinking = "" if maybe or unasked else await self._api.post(channel, THINKING)
        sent: list[str] = []

        def build(request_id: str) -> CoordinatorCommandMessage:
            sent.append(request_id)
            if thinking:
                self._lines[request_id] = (channel, thinking)
                while len(self._lines) > 50:
                    self._lines.pop(next(iter(self._lines)))
            return CoordinatorCommandMessage(
                event="coordinator_command", command="ask", member_id=ids.member_id(user),
                args=args or {"question": question, "said": said or question, **({"maybe": True} if maybe else {}), **({"chat": True} if chat else {})},
                channel="slack", request_id=request_id,
            )

        answer = await self._ask(channel, user, build)
        if answer is None:  # late: the "thinking" line stays until it comes
            self._late[sent[0]] = (channel, thinking, maybe or unasked)
            while len(self._late) > 50:
                self._late.pop(next(iter(self._late)))
            asyncio.get_running_loop().call_later(
                LATE_ANSWER_SECONDS, lambda: asyncio.ensure_future(self.give_up(sent[0]))
            )
            return
        await self._say(channel, thinking, answer, maybe or unasked)

    async def give_up(self, request_id: str) -> None:
        """A late answer that never came: the thinking line becomes "unavailable"."""
        found = self._late.pop(request_id, None)
        if found is None or found[2]:
            return
        try:
            await self._say(found[0], found[1], {"ok": False, "text": UNAVAILABLE}, False)
        except Exception:
            logger.exception("Could not say a late answer failed in Slack channel %s", found[0])

    async def _say(self, channel: str, thinking: str, answer: dict, maybe: bool) -> None:
        text = str(answer.get("text") or "")
        if maybe and (not answer.get("ok") or not text):
            return
        text = text or UNAVAILABLE
        if thinking:
            await self._api.update(channel, thinking, to_mrkdwn(text))
        else:
            await self._api.post(channel, to_mrkdwn(text))
        self._follow_ups.answered(channel)

    async def on_command(self, channel: str, user: str, text: str, *, is_dm: bool = False) -> str:
        """/coordinator <text>: runs it and returns the private answer for the member."""
        if is_dm:
            return CHANNEL_ONLY
        try:
            command, args = parse(text)
        except Usage as usage:
            return str(usage)
        if command == "link":  # the web app lists the channel by its name
            args = {**args, **await self._place(channel)}
        answer = await self._ask(channel, user, lambda request_id: CoordinatorCommandMessage(
            event="coordinator_command",
            command=command,
            member_id=ids.member_id(user),
            args=args,
            channel="slack",
            request_id=request_id,
        ))
        if command == "catchup":
            return to_mrkdwn(catchup_text(answer))
        if answer and answer.get("event") == "coordinator_state":
            return state_text(answer.get("state", {}))
        return _answer_text(answer)

    async def on_action(self, channel: str, user: str, action_id: str, message_ts: str = "") -> str:
        """A card button: returns the private answer for the member who clicked."""
        match = ACTION_ID.match(action_id)
        if match is None:
            return "This button is not known to the coordinator."
        proposal_id = match["proposal_id"]
        if message_ts:
            # Also after a restart: now we know which message shows this card.
            self._cards.setdefault((channel, proposal_id), message_ts)
        if match["action"] == "why":
            return await self._why(channel, user, proposal_id)
        action, option = split_action(match["action"])
        answer = await self._ask(channel, user, lambda request_id: ProposalResponseMessage(
            event="proposal_response",
            proposal_id=proposal_id,
            action=action,
            option=option,
            member_id=ids.member_id(user),
            channel="slack",
            request_id=request_id,
        ))
        return _answer_text(answer)

    async def _why(self, channel: str, user: str, proposal_id: str) -> str:
        """The strategy and the messages behind the card; asked to the server after a restart."""
        proposal = self._proposals.get(proposal_id)
        if proposal is None:
            answer = await self._ask(channel, user, lambda request_id: CoordinatorCommandMessage(
                event="coordinator_command",
                command="card",
                member_id=ids.member_id(user),
                args={"proposal_id": proposal_id},
                channel="slack",
                request_id=request_id,
            ))
            proposal = (answer or {}).get("proposal")
            if proposal is None:
                return _answer_text(answer)
            self._proposals[proposal_id] = proposal
        return to_mrkdwn(why_text(proposal))

    async def _ask(self, channel: str, user: str, build, *, timeout: float | None = None) -> dict | None:
        """Send one coordinator message and wait for the answer with its request id."""
        request_id = uuid.uuid4().hex
        future = asyncio.get_running_loop().create_future()
        self._waiting[request_id] = future
        message = build(request_id)

        async def action(client) -> None:
            # The server checks members against this roster: send it first.
            await client.send_participants(_participants(await self._api.roster(channel)), modality="text")
            await client.send_coordinator(message)

        try:
            await self._run(channel, action)
            return await asyncio.wait_for(future, timeout or ANSWER_TIMEOUT_SECONDS)
        except asyncio.TimeoutError:
            return None
        except Exception:
            logger.exception("Coordinator %s failed for Slack channel %s", message.event, channel)
            return {"event": "coordinator_notice", "ok": False, "text": UNAVAILABLE}
        finally:
            self._waiting.pop(request_id, None)

    async def _run(self, channel: str, action) -> ScopeSession:
        target = self._channels.setdefault(channel, SlackChannel(self._api, channel, self._follow_ups.answered))
        return await self.registry.run(
            Scope(conversation_id=PREFIX + channel, bot_name=AGENT_NAME, channel_name=f"slack-{channel}", course=self._course),
            action,
            reply_channel=target,
            retry_once=False,  # a message or a command must never run twice
        )

    # ------------------------------------------------------------------
    # Coming back
    # ------------------------------------------------------------------

    async def _show_mirror(self, channel: str, data: dict) -> None:
        """
        A message from the group's other channels, under its author's name and
        picture ("Ada Rossi · web", mirror_look.py). Without chat:write.customize
        (or with a Slack client that cannot) it is the one-line copy, as before.
        """
        post_as = getattr(self._api, "post_as", None)
        text = to_mrkdwn(str(data.get("text") or ""))
        if post_as is not None and channel not in self._plain_copies and text.strip():
            try:
                picture = avatar_url(data, os.environ.get("CADENCE_APP_URL") or os.environ.get("CADENCE_PUBLIC_URL"))
                await post_as(channel, text, author_name(data, for_discord=False), picture)
                return
            except Exception:
                logger.info("Slack channel %s: no custom names (chat:write.customize?); one-line copies", channel)
                self._plain_copies.add(channel)
        await self._api.post(channel, to_mrkdwn(mirror_text(data)))

    async def _on_coordinator_event(self, session: ScopeSession, data: dict) -> None:
        channel = session.scope.conversation_id.removeprefix(PREFIX)
        event = data.get("event")
        try:
            if event == "coordinator_proposal":
                await self._show_card(channel, data.get("proposal", {}))
                return
            if event == "coordinator_mirror":
                await self._show_mirror(channel, data)
                return
            if event == "coordinator_activity":
                # Only the line a member is waiting on: a look of Cadence's own
                # may end in silence, and Slack cannot take a message back quietly.
                line = self._lines.pop(data.get("requestId", ""), None) if data.get("state") == "searching" else None
                if line is not None:
                    await self._api.update(*line, SEARCHING)
                return
        except Exception:  # Slack refused: the session must keep working
            logger.exception("Could not show %s in Slack channel %s", event, channel)
            return
        if event == "coordinator_state" and self.files is not None:
            self.files.keep_linked(data.get("state", {}))
        future = self._waiting.get(data.get("requestId", ""))
        if future is not None and not future.done():
            future.set_result(data)
        elif event == "coordinator_notice" and data.get("requestId", "") in self._late:
            where, thinking, maybe = self._late.pop(data["requestId"])
            try:
                await self._say(where, thinking, data, maybe)
            except Exception:
                logger.exception("Could not post a late answer in Slack channel %s", where)

    async def _show_card(self, channel: str, proposal: dict) -> None:
        """Update the card if we know its message; otherwise post it while it is pending."""
        proposal_id = proposal.get("proposal_id", "")
        self._proposals[proposal_id] = proposal
        ts = self._cards.get((channel, proposal_id))
        if ts is not None:
            await self._api.update(channel, ts, card_text(proposal), card_blocks(proposal))
        elif proposal.get("status") == "pending":
            self._cards[(channel, proposal_id)] = await self._api.post(channel, card_text(proposal), card_blocks(proposal))

    async def warm_up(self) -> list[str]:
        """
        Open the session of every channel the bot is in, at start.

        The server sends a card to the sessions of a linked group that are
        open *now* (LiveGroups). Without this, after a restart a Slack channel
        heard nothing until someone wrote in it: a card fired on Discord or on
        the web was confirmed there and never showed on Slack. Opening the
        session sends only the roster (no message, no model call of ours) and
        the channel's name, which the web app shows among the linked channels.
        Returns the channels opened; one that fails is logged and skipped.
        """
        try:
            channels = await self._api.channels()
        except Exception:
            logger.exception("Could not list the Slack channels the bot is in")
            return []
        opened = []
        for channel in channels:
            try:
                members = _participants(await self._api.roster(channel))
                place = await self._place(channel)

                async def action(client, members=members, place=place) -> None:
                    await client.send_participants(members, modality="text")
                    if members and place:  # a command needs a member to come from
                        await client.send_coordinator(place_command("slack", next(iter(members)), place))

                await self._run(channel, action)
                opened.append(channel)
            except Exception:
                logger.exception("Could not open the session of Slack channel %s", channel)
        return opened

    async def _place(self, channel: str) -> dict[str, str]:
        """The channel's and the workspace's names; {} if Slack does not say (only the web's list needs them)."""
        try:
            return await self._api.place(channel)
        except Exception:
            logger.info("Slack channel %s: its name could not be read", channel, exc_info=True)
            return {}

    async def close(self) -> None:
        await self.registry.close_all()


def _participants(roster: dict[str, str]) -> dict[int, str]:
    return {ids.member_id(user): name for user, name in roster.items()}


def _answer_text(answer: dict | None) -> str:
    """What to tell the member: the server's notice, or that it did not answer."""
    if answer is None:
        return NO_ANSWER
    if answer.get("event") == "coordinator_notice":
        return to_mrkdwn(answer.get("text") or ("Done." if answer.get("ok") else "Not done."))
    return "Done."
