"""
Waiting for the coordinator's answers, the same way on the web, Discord and Slack.

    WaitingRequests    a command or a click sent to MUCA-Server, and the event
                       with its request id that answers it
    LateAnswers        messages to Cadence whose answer did not come in time:
                       posted when it comes, given up after LATE_ANSWER_SECONDS
    BackgroundAnswers  answers written while the chat goes on
    ask_args           what the server's "ask" command receives

Only the mechanics are here. What a member sees (a notice, a "thinking" line,
silence) stays in each adapter, because the channels differ there:
web/hub.py, coordinator/bridge.py, slack/hub.py.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable, Coroutine
from typing import Any, TypeVar

# The kickoff waits for the model: give it time, then say so.
ANSWER_TIMEOUT_SECONDS = 60
# A late answer that has not come after this long: Cadence says it could not
# answer (every message to Cadence ends in an answer or an error).
LATE_ANSWER_SECONDS = 180
LATE_ANSWER_LIMIT = 50

Entry = TypeVar("Entry")


class WaitingRequests(dict[str, asyncio.Future]):
    """Request id -> the future woken by the server's answer."""

    async def ask(self, request_id: str, send: Callable[[], Awaitable[Any]], timeout: float) -> dict:
        """Send, then wait for the answer. TimeoutError when it is late; a failure to send is raised as it is."""
        future = asyncio.get_running_loop().create_future()
        self[request_id] = future
        try:
            await send()
            return await asyncio.wait_for(future, timeout)
        finally:
            self.pop(request_id, None)

    def answer(self, request_id: str, answer: dict) -> bool:
        """Wake the request this answers; False when nobody waits for it (any more)."""
        future = self.get(request_id)
        if future is None or future.done():
            return False
        future.set_result(answer)
        return True


class LateAnswers(dict[str, Entry]):
    """Request id -> what the adapter needs to post the answer when it comes."""

    def keep(self, request_id: str, entry: Entry, give_up: Callable[[str], Awaitable[None]]) -> None:
        """Remember a late request; give_up(request_id) is called after LATE_ANSWER_SECONDS, answered or not."""
        self[request_id] = entry
        asyncio.get_running_loop().call_later(
            LATE_ANSWER_SECONDS, lambda: asyncio.ensure_future(give_up(request_id))
        )

    def over_limit(self) -> str | None:
        """The oldest request when more than LATE_ANSWER_LIMIT are kept: the adapter lets it go."""
        return next(iter(self)) if len(self) > LATE_ANSWER_LIMIT else None

    def take(self, data: dict) -> Entry | None:
        """The late request this server event answers, once; None for any other event."""
        if data.get("event") != "coordinator_notice":
            return None
        return self.pop(data.get("requestId", ""), None)


class BackgroundAnswers(set[asyncio.Task]):
    """The answers being written while the chat goes on."""

    def start(self, answer: Coroutine[Any, Any, None]) -> None:
        task = asyncio.create_task(answer)
        self.add(task)
        task.add_done_callback(self.discard)

    async def wait(self) -> None:
        """Wait until every answer started so far is posted (tests, shutdown)."""
        # Only the unfinished ones: awaiting finished tasks never yields, so the
        # done-callbacks that empty the set would never run (a busy loop).
        while pending := [t for t in self if not t.done()]:
            await asyncio.gather(*pending, return_exceptions=True)


def ask_args(question: str, said: str, *, maybe: bool = False, chat: bool = False) -> dict[str, Any]:
    """
    The "ask" command for a chat message: `said` is the message as written,
    `maybe` lets Cadence stay silent, `chat` says it is also sent as user_text
    (addressing.for_cadence decides both). The flags are sent only when true.
    """
    return {"question": question, "said": said, **({"maybe": True} if maybe else {}), **({"chat": True} if chat else {})}
