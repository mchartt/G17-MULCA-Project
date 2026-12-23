"""
Documentation capture stack (NOT part of Cadence).

Reuses the team's offline test stack (prototype/webapp/e2e/fake_stack.py):
the real MUCA-Server coordinator code, the real web adapter and the real built
web app, with two things replaced, exactly as in the team's own e2e tests:
  - the language model (ScriptedModel) returns fixed drafts;
  - the intervention agent (FakePolicy) fires a strategy on a trigger phrase.
Only for the screenshots of the documentation, this file also:
  - replaces the scripted drafts with ones written for the book's scenario
    (a student group preparing an oral presentation);
  - shortens the R3/R4 gaps between cards (10 messages / 5 min) so that one
    space can show several cards in a few seconds.
  - writes each chat line to the group's log, as the real policy does, so that
    Catch up and Reflection count the messages.
Every server rule, validation and click path is the real code. Captions in
the book say that card text in these screenshots is scripted. The web answer
is scripted too: its facts were read on the linked pages on 2026-12-21.

The story takes place on Thursday 10 December 2026, so the clock of the stack
is moved there (package faketime) and capture.mjs moves the browser's clock:

    TZ=Europe/Rome FAKETIME_DONT_FAKE_MONOTONIC=1 \\
    PROTOTYPE=<path to prototype> faketime -f "@2026-12-10 09:41:00" python doc_stack.py
"""
import logging
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
import importlib.util, os, re, sys
from pathlib import Path

PROTOTYPE = Path(os.environ["PROTOTYPE"]).resolve()
spec = importlib.util.spec_from_file_location("fake_stack", PROTOTYPE / "webapp" / "e2e" / "fake_stack.py")
fs = importlib.util.module_from_spec(spec)
sys.modules["fake_stack"] = fs
spec.loader.exec_module(fs)

from muca_server.cognition.coordination import proactive as _proactive  # noqa: E402

_proactive.MIN_MESSAGES_BETWEEN = 2       # stack-only timing (real: 10)
_proactive.MIN_SECONDS_BETWEEN = 3        # stack-only timing (real: 300 s)
_proactive.STATED_MESSAGES_BETWEEN = 2    # stack-only timing (real: 4)
_proactive.STATED_SECONDS_BETWEEN = 3     # stack-only timing (real: 120 s)
_proactive.BLOCKER_SECONDS_BETWEEN = 3    # stack-only timing (real: 60 s)
from muca_server.cognition.coordination import opener as _opener  # noqa: E402
_opener.MIN_OPEN_SECONDS = 3.0           # stack-only: plan opener window (real: 60 s)
_opener.QUIET_SECONDS = 2.0              # stack-only (real: 5 s)
_opener.MAX_OPEN_SECONDS = 20.0          # stack-only (real: 10 min)

# The group's chat log (cognition/coordination/catchup.py), kept here to write to it.
from muca_server.cognition.coordination import catchup as _catchup  # noqa: E402
_logs: list = []
_catchup_init = _catchup.CatchUp.__init__


def _remember_log(self, *args, **kwargs) -> None:
    _catchup_init(self, *args, **kwargs)
    _logs.append(self)


_catchup.CatchUp.__init__ = _remember_log


async def _quiet_on_utterance(self, utterance) -> bool:
    """Documentation stack only: the lab's test policy answers every line with an
    "echo:" reply; here the agent stays quiet unless a trigger phrase fires a strategy."""
    self._history.append(utterance)
    await _logs[-1].remember(self._port.conversation_id, utterance.speaker_name, utterance.content, "")
    strategy = next((s for phrase, s in fs.TRIGGERS.items() if phrase in utterance.content.lower()), None)
    if strategy and self._bridge is not None:
        await self._bridge.offer(strategy, history=list(self._history),
                                 message_count=len(self._history), assistant_id=0)
    await self._port.no_reply()
    return False


fs.FakePolicy.on_utterance = _quiet_on_utterance

fs.TRIGGERS = {
    "nobody has taken": "cs5_owner_and_date",
    "rehearsal on": "cs7_blockers_dependencies",
    "keep coming back": "cs3_close_decision",
    "check the template": "cs2_delegate_simple_task",
    "no idea": "cs8_open_fact",
}

CHARTER = {
    "goal": "Give a 20-minute oral presentation on collaborative cognitive load theory, with a live demo, and answer the examiners' questions.",
    "deliverables": ["Slide deck (max 15 slides)", "One-page handout with references", "Live demo of the study app"],
    "milestones": [
        {"title": "Slides draft", "due_date": "2026-12-15"},
        {"title": "Full rehearsal", "due_date": "2026-12-16"},
        {"title": "Oral presentation", "due_date": "2026-12-18"},
    ],
    "rationale": "Stepping in because you pasted the assignment: here is a first charter to confirm.",
}

_orig = fs.scripted


def _members(user):
    return [(int(i), n.strip()) for i, n in re.findall(r"- id (\d+): ([^|\n]+)", user)]


def _by_name(user, name):
    for i, n in _members(user):
        if n.lower().startswith(name.lower()):
            return i
    m = _members(user)
    return m[0][0] if m else None


def _evidence(user, last=3):
    n = user.split("<chat>")[1].count("\n[")
    return list(range(max(1, n - last + 1), n + 1))


def _task(user, word):
    for tid, title in re.findall(r"- task_id (\w+): ([^|\n]+)", user):
        if word.lower() in title.lower():
            return tid, title.strip()
    return None, None


def scripted(name, user):
    if name == "charter_draft":
        return dict(CHARTER)
    if name == "plan_draft":
        titles = [t.strip() for t in user.split("<tasks>")[1].split("</tasks>")[0].splitlines() if t.strip()]
        plan = {
            "literature": ("Sara", "Sara listed literature reviews and 8 free hours.", "2026-12-14"),
            "slides": ("Luca", "Luca listed slide design and Figma in his profile.", "2026-12-15"),
            "demo": ("Giulia", "Giulia listed React and has built the study app.", "2026-12-15"),
            "handout": ("Sara", "Sara has the sources already from the literature part.", "2026-12-16"),
        }
        items = []
        for t in titles:
            key = next((k for k in plan if k in t.lower()), None)
            who, why, due = plan.get(key, ("Luca", "Free hours this week.", None))
            items.append({"title": t, "owner_id": _by_name(user, who), "reason": why, "due_date": due})
        return {"items": items, "rationale": "Stepping in because you listed the tasks: here is a first split from your profiles."}
    if name == "owner_and_date":
        return {"task_id": None, "title": "Collect the sources for the theory slide", "owner_id": _by_name(user, "Sara"),
                "due_date": "2026-12-14", "topic": "Sources for theory slide", "evidence": _evidence(user, 2),
                "rationale": "Stepping in because the group agreed the theory slide needs sources, but nobody has taken it and there is no date."}
    if name == "blocker":
        tid, _ = _task(user, "rehearsal")
        dep, _ = _task(user, "slides")
        return {"task_id": tid, "title": "Full rehearsal", "depends_on_task_id": dep, "depends_on_title": "",
                "depends_on_owner_id": None, "helper_id": _by_name(user, "Luca"),
                "question": "Does the rehearsal need the final slides, or could you rehearse on Monday's draft?",
                "certainty": "possible",
                "ways_forward": ["Rehearse on the draft deck, swap in final slides later", "Luca shares the draft by Monday noon"],
                "topic": "Rehearsal waits on slides", "evidence": _evidence(user, 2),
                "rationale": "Stepping in because the rehearsal is planned for Wednesday, the day after the slides are due, and it uses them."}
    if name == "close_decision":
        return {"question": "Which tool do we use for the slides?",
                "options": [{"label": "Google Slides", "argument": "Everyone can edit at the same time."},
                            {"label": "Keynote", "argument": "Smoother animations for the demo, but only Luca has a Mac."}],
                "topic": "Slide tool", "evidence": _evidence(user, 3),
                "rationale": "Stepping in because the slide tool has come up three times and both options have reasons."}
    if name == "delegate_simple_task":
        return {"title": "Set fonts and caption size in the template", "due_date": None,
                "return_to": "Structure of the theory part", "topic": "Template fonts",
                "evidence": _evidence(user, 3),
                "rationale": "Stepping in because one person can fix the template while you go back to the structure."}
    if name == "checkin_options":
        tid = re.findall(r"task_id (\w+):", user)[0]
        return {"options": [
            {"label": "Rehearse on the draft deck", "task_id": tid, "new_due_date": None, "new_owner_id": None, "drop": False},
            {"label": "Give the handout to Giulia", "task_id": tid, "new_due_date": None, "new_owner_id": _by_name(user, "Giulia"), "drop": False}],
            "rationale": "Stepping in because a task is blocked two days before the rehearsal."}
    if name == "open_fact":
        wanted, language = fs.web_question(user.split("<chat>")[1])
        return {"look_up": bool(wanted), "question": wanted, "complex": False, "language": language,
                "reason": "Stepping in because the mockups wait on this limit and nobody in the group knows it."}
    if name == "catch_up_recap":
        return {"overview": "The group shared out the plan, chose Google Slides and set the rehearsal for Wednesday.",
                "topics": [
                    {"title": "Sources for the theory slide", "summary": "Two or three solid sources are needed; Sara has the task."},
                    {"title": "Figma plan", "summary": "The free plan is enough for three people on the same file."}],
                "open": ["Who sets the fonts and the caption size in the template?"]}
    if name == "week_topics":
        return {"topics": [
            {"title": "Sources for the theory slide", "summary": "The slide needs two or three solid sources."},
            {"title": "Slide tool", "summary": "Google Slides was compared with Keynote."},
            {"title": "Full rehearsal", "summary": "Room B4 on Wednesday, with the draft deck."}]}
    return _orig(name, user)


fs.scripted = scripted

if __name__ == "__main__":
    import asyncio
    asyncio.run(fs.main())
