"""
What MULCA tells users about itself, rather than about the conversation:
limits, being offline or paused, and the like -- all the text in one place.

Each problem is announced exactly once, when it is raised, in the channel
where it showed up (Notices). After that MULCA stays quiet about it, unless
someone @mentions it while the problem holds: then it says it again.
"""

from __future__ import annotations

import logging

from .usage import Budget

logger = logging.getLogger(__name__)

# The answer to a DM the bot doesn't take.
DMS_OFF = (
    "I don't take direct messages here. Talk to me in a server channel I'm "
    "in -- or ask a server admin to turn DMs on for that channel (/mulca dms)."
)

OFFLINE = "I'm offline right now and can't answer. Please try again in a few minutes."
BACK_ONLINE = "I'm back online."
AVAILABLE_AGAIN = "I'm available again."
PAUSED = "I'm paused by a server admin and won't answer until I'm started again."
TURN_FAILED = "Sorry, something went wrong and I couldn't answer that. Please try again."
ATTACHMENTS = "I can read text, Word, PDF, PowerPoint and Excel files, but not images, scans or stickers."

# The diary every participant fills in after a session -- same link for
# everyone, not per-deployment config, so it's a plain constant here rather
# than something an admin sets.
DIARY_FORM_URL = "https://forms.gle/ZSXMM9oFDFUUyU9HA"
DIARY_MESSAGE = (
    # Angle brackets: Discord's own link-preview syntax for suppressing the
    # embed card a bare URL would otherwise generate.
    f"Please fill in your diary after this session: <{DIARY_FORM_URL}>\n\n"
    "Tip: react \N{THUMBS UP SIGN} to a MULCA text reply that was useful, "
    "or \N{THUMBS DOWN SIGN} to one that wasn't -- it helps us see what's "
    "working."
)


REGISTRATION_FORM_URL = "https://forms.gle/jhRZmGmtEvRNVpEUA"

# Posted to a channel's text channel when an admin links it (/mulca link,
# a brand-new link) or explicitly re-announces it (/mulca announce) --
# not per-message or per-day like DAILY_GREETING, since it's the same
# static explanation every time, not something worth repeating often.
INTRO_MESSAGE = (
    "**Welcome to your group's Discord channels!**\n\n"
    "Thank you for taking part in this study -- we really appreciate it.\n\n"
    "We believe Multi-User LLM-based Conversational Assistants (MULCAs) "
    "can be genuinely useful during group project work -- we're giving "
    "your team one, and using your experience to help us improve it. To "
    "make that work, please follow these guidelines:\n\n"
    "1. **Text channel** -- use it for anything you'd normally type to "
    "each other.\n"
    "2. **Voice channel** -- do all spoken discussion here, even if "
    "you're sitting together in person. Keeping the channel open gives "
    "MULCA the context it needs to respond more relevantly.\n"
    "3. **No other LLMs during collaborative tasks** -- please use only "
    "MULCA when working together as a group.\n"
    "4. **Individual tasks** -- try MULCA first. If it isn't enough and "
    "you need another LLM, note why in your diary.\n\n"
    f"If you haven't already, please complete the registration form: "
    f"<{REGISTRATION_FORM_URL}>. At the end of each session, fill in the "
    "short diary. At the end of the study, we'll send a post-study "
    "questionnaire.\n\n"
    "Type `/help` any time for a reminder of what MULCA is and how to "
    "talk to it.\n\n"
    "For any problems with MULCA, or feedback on it, please contact Admin."
)


# Shared by FIRST_SESSION_MESSAGE and DAILY_GREETING below -- the actual
# capability reminder and usefulness-signal instructions, without any
# "welcome"/"welcome back" framing, since which framing applies differs
# between the two. The diary moved to CALL_ENDED_REMINDER.
SESSION_REMINDER = (
    "I'm ready to help with planning, performing, and reporting your "
    "tasks -- just tell me what you need.\n\n"
    "During this session, please react to messages that were particularly "
    f"helpful or unhelpful with a \N{THUMBS UP SIGN} or \N{THUMBS DOWN SIGN}.\n\n"
    "Let's get to it"
)

# Posted once by an admin (/mulca voiceupdate) when how voice works
# changed -- separate from INTRO_MESSAGE (/mulca announce), which stays the
# same.
VOICE_UPDATE_MESSAGE = (
    "**Minor update:** MULCA was a bit too eager to help before, so we "
    "changed its wake-up command to **\"MULCA start\"**. You can switch it "
    "off with **\"MULCA stop\"**, or by interrupting it.\n\n"
    "It will also listen to \"Assistant start\" and \"Chatbot start\"."
)

# Posted in the text channel when a voice call ends because everyone left
# (BotRuntime.sync_voice): the diary belongs at the end of a session, which
# a call ending marks far better than a day's first message does. Replaces
# its own previous copy, like the greetings do.
CALL_ENDED_REMINDER = (
    "Thanks for the session! Don't forget to fill in the diary: "
    f"<{DIARY_FORM_URL}>\n\n"
    f"And if you haven't yet, give a \N{THUMBS UP SIGN} or \N{THUMBS DOWN SIGN} "
    "to MULCA messages that were particularly helpful or unhelpful."
)

# Posted once, manually (/mulca greet) -- a channel's first-ever session,
# right after it's linked and announced, has no earlier visit to "welcome
# back" from, so this skips that framing entirely rather than saying
# something that isn't true yet.
FIRST_SESSION_MESSAGE = SESSION_REMINDER

# Posted automatically on the first text message of each day after that
# (BotRuntime.on_message, keyed on the local day -- see _greet_if_first_
# today) -- replaces whichever greeting (this, or FIRST_SESSION_MESSAGE)
# was posted last in the same conversation, so old ones don't pile up as
# channel noise (BotRuntime._replace_greeting).
DAILY_GREETING = f"Welcome back! If you get any work done today, a quick reminder:\n\n{SESSION_REMINDER}"


def _period(budget: Budget) -> tuple[str, str]:
    """("for today", "midnight"), ("for this week", "Monday") or the month's."""

    if budget.kind == "daily":
        return "for today", "midnight"
    if budget.kind == "weekly":
        return "for this week", "Monday"
    return "for this month", "the 1st of next month"


def _whose(budget: Budget) -> str:
    # No name: with the Group Coordinator on, the same bot is Cadence.
    return "my usage limit" if budget.scope == "bot" else "the shared usage limit"


# The stage notices (usage.STAGES) never say what anything costs.


def limit_warning(budget: Budget) -> str:
    period, _ = _period(budget)
    return (
        f"Heads-up: I'm getting close to {_whose(budget)} {period}. If it "
        "keeps up, I'll first answer voice here in text, then take typed "
        "messages only."
    )


def listening_only(budget: Budget) -> str:
    period, until = _period(budget)
    return (
        f"To stay within {_whose(budget)} {period}, I'll keep listening in "
        f"voice but answer here in text until {until}."
    )


def text_only(budget: Budget) -> str:
    period, until = _period(budget)
    return (
        f"To stay within {_whose(budget)} {period}, I've left the voice "
        f"channel until {until}. Type here and I'll answer."
    )


def stage_lifted(level: int) -> str:
    """What a bot says when a limit resets or is raised, by the stage it's at now."""

    if level >= 3:
        return "I'm available again, in text only for now: type here and I'll answer."
    if level == 2:
        return "I'm back in voice: I'll listen there and answer here in text for now."
    return "I'm fully available again, voice included."


def limit_reached(budget: Budget) -> str:
    period, until = _period(budget)
    who = (
        "I've reached my usage limit"
        if budget.scope == "bot"
        else "I've reached the shared usage limit"
    )
    return (
        f"{who} {period}, so I'm taking a break until {until}. "
        "A server admin can change this with `/mulca limit`."
    )


def voice_join_failed(voice_channel_id: int, permissions: list[str]) -> str:
    missing = ", ".join(f"*{name}*" for name in permissions)
    return (
        f"I couldn't join <#{voice_channel_id}>: I'm missing the {missing} "
        "permission. A server admin can fix that."
    )


async def post(channel, text: str) -> bool:
    if channel is None:
        return False

    try:
        await channel.send(text)
        return True
    except Exception:
        logger.warning("Could not post a notice in %s", channel, exc_info=True)
        return False


class Notices:
    """One bot's problems that hold right now, each announced once."""

    def __init__(self) -> None:
        # problem -> (channel it was announced in, text)
        self._active: dict[str, tuple[object, str]] = {}

    def is_active(self, problem: str) -> bool:
        return problem in self._active

    def text(self, problem: str) -> str | None:
        entry = self._active.get(problem)
        return entry[1] if entry else None

    async def raise_(self, problem: str, channel, text: str) -> bool:
        """Announce the problem, unless it already holds. True if it's new."""

        if problem in self._active:
            return False

        self._active[problem] = (channel, text)
        await post(channel, text)
        return True

    def hold(self, problem: str, channel) -> None:
        """The problem holds too, but a later one already says it all."""

        self._active.setdefault(problem, (channel, ""))

    async def resolve(self, problem: str, text: str | None = None) -> None:
        """The problem is over; say `text` where it was announced, if given."""

        entry = self._active.pop(problem, None)
        if entry is not None and text:
            await post(entry[0], text)

    def forget(self, problem: str) -> None:
        """The problem is over, and there's nothing to say about it."""

        self._active.pop(problem, None)

    async def remind(self, channel, *, skip: tuple[str, ...] = ()) -> None:
        """For an @mention: every problem that still holds, again."""

        for problem, (_, text) in list(self._active.items()):
            if problem not in skip and text:
                await post(channel, text)
