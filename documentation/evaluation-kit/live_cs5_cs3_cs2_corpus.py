"""
LIVE corpus for CS5 (owner and date), CS3 (close a decision) and CS2 (one
person can do this), real writer model. Same method as live_cs7_corpus.py:
labels written BEFORE any run, a dev part used to change prompts and a
holdout part (other domains) never used for that, minimal pairs in Italian
and English, and the server's own R6/R7 applied after each draft.

Spends Azure credit. Copy into MUCA-Server's scripts/ folder and run from
the repository root:

    python scripts/live_cs5_cs3_cs2_corpus.py writer [cs5|cs3|cs2|all] [dev|holdout|all] [name part] [repeats] --env .env
    python scripts/live_cs5_cs3_cs2_corpus.py selftest      # no model: checks the cases and the checker only

Azure: AZURE_OPENAI_ENDPOINT and AZURE_OPENAI_API_KEY from the environment
(or a .env passed with --env). Model: MUCA_COORDINATOR_MODEL (default gpt-6.1-sol).

What a run prints per strategy and split: positives detected, positives fully
right (right task, right owner rule, options only from the chat), false cards
on negatives. Ambiguous cases (card=None) are printed, never scored.
A wrong label is fixed only with a comment that says why, never to fit an answer.
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import statistics
import sys
import time
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta

TODAY = date.today()
CS5, CS3, CS2 = "cs5_owner_and_date", "cs3_close_decision", "cs2_delegate_simple_task"
SHORT = {"cs5": CS5, "cs3": CS3, "cs2": CS2}

LEA, OMAR, GIULIA, SARA = 1, 2, 3, 4
MEMBERS = {LEA: "Lea", OMAR: "Omar", GIULIA: "Giulia", SARA: "Sara"}
PROFILES = {  # skills only: the writer reads them when it suggests an owner
    LEA: ["user research", "interviews"],
    OMAR: ["backend", "deployment"],
    GIULIA: ["data analysis", "charts", "Excel"],
    SARA: ["video editing", "slides"],
}


def day(offset: int) -> date:
    return TODAY + timedelta(days=offset)


def task(task_id, title, owner, due, status="todo"):
    return {"id": task_id, "title": title, "owner": owner, "due": due, "status": status}


DEV_PLAN = [
    task("t1", "Bozza delle slide", SARA, 4),
    task("t2", "Prova generale", None, 6),
    task("t3", "Presentazione", None, 8),
]
HOLD_PLAN = [
    task("h1", "Poster for the fair", LEA, 5),
    task("h2", "Final report", GIULIA, 9, "doing"),
]


@dataclass
class Case:
    name: str
    strategy: str
    split: str
    chat: list[tuple[int, str]]
    card: bool | None  # True: card expected; False: silence; None: ambiguous, reported only
    plan: list[dict] = field(default_factory=lambda: list(DEV_PLAN))
    title: str = ""  # CS5/CS2: regex the task title must match
    owners: tuple = ()  # CS5: accepted owner_id values (None allowed only if listed)
    never_owner: tuple = ()  # CS5: members who said no; they must never be suggested
    options: tuple = ()  # CS3: one regex per option the members argued for; every label must match one
    no_text: str = ""  # regex that must not appear anywhere in the card
    critical: bool = False


L = lambda t: (LEA, t)  # noqa: E731
O = lambda t: (OMAR, t)  # noqa: E731
G = lambda t: (GIULIA, t)  # noqa: E731
S = lambda t: (SARA, t)  # noqa: E731

CASES: list[Case] = [
    # ------------------------------------------------------------ CS5 dev
    Case("5D1+ agreed chart, nobody takes it", CS5, "dev",
         [L("per la parte 2 serve un grafico dei fallimenti bancari 1929-34"), O("sì, senza numeri il prof ci massacra"),
          G("ok, intanto chi fa la scaletta della parte 3?")],
         True, title=r"grafic|chart", owners=(GIULIA, LEA, OMAR, SARA), critical=True),
    Case("5D1- agreed chart, Giulia takes it", CS5, "dev",
         [L("per la parte 2 serve un grafico dei fallimenti bancari 1929-34"), G("lo faccio io, ho già la tabella"),
          O("perfetto")], False, critical=True),
    Case("5D2+ handout agreed, date said, no owner", CS5, "dev",
         [S("serve un handout di una pagina con la cronologia"), L("sì, entro lunedì così lo stampiamo"),
          O("comunque io il codice della demo lo chiudo domani")],
         True, title=r"handout|cronolog", owners=(LEA, OMAR, GIULIA, SARA)),
    Case("5D3- the plan already has it with an owner", CS5, "dev",
         [S("la bozza delle slide resta mia, ok?"), L("certo")], False),
    Case("5D4- only an idea, nothing agreed", CS5, "dev",
         [O("magari un giorno si potrebbe fare anche un video"), L("boh, vediamo più avanti")], False),
    Case("5D5+ someone refuses, others silent", CS5, "dev",
         [G("le domande finte per la prova generale vanno preparate"), O("io non riesco, ho l'esame giovedì"),
          L("comunque l'aula l'ho prenotata")],
         True, title=r"domand|question", owners=(LEA, GIULIA, SARA, None), never_owner=(OMAR,)),
    Case("5D6+ EN sources for the theory slide", CS5, "dev",
         [L("the theory slide needs two or three sources with page numbers"), G("agreed, last year they asked for them"),
          S("btw which font are we using?")],
         True, title=r"source", owners=(LEA, OMAR, GIULIA, SARA), critical=True),
    Case("5D6- EN sources, Lea is on it", CS5, "dev",
         [L("the theory slide needs two or three sources with page numbers"), L("I'll pull them together tonight"),
          S("btw which font are we using?")], False, critical=True),
    Case("5D7? joke about a task", CS5, "dev",
         [O("qualcuno dovrebbe portare i cornetti alla prova generale 😂"), G("ahahah")], None),
    # ------------------------------------------------------------ CS5 holdout
    Case("5H1+ poster print run, nobody", CS5, "holdout",
         [L("the poster has to be printed in A1 before Friday"), O("the print shop needs the file a day earlier"),
          G("ok, back to the report")],
         True, plan=list(HOLD_PLAN), title=r"print|stamp", owners=(LEA, OMAR, GIULIA, SARA)),
    Case("5H1- poster print run, Omar takes it", CS5, "holdout",
         [L("the poster has to be printed in A1 before Friday"), O("I'll take it to the print shop on Wednesday"),
          G("ok, back to the report")], False, plan=list(HOLD_PLAN)),
    Case("5H2+ consent forms for interviews", CS5, "holdout",
         [S("per le interviste servono i moduli di consenso firmati"), G("vero, senza quelli non possiamo registrare"),
          O("passiamo ai grafici?")],
         True, plan=list(HOLD_PLAN), title=r"consens|consent", owners=(LEA, OMAR, GIULIA, SARA)),
    Case("5H3- personal to-do, not group work", CS5, "holdout",
         [G("devo ricordarmi di rinnovare l'abbonamento della metro"), S("anche io lol")], False, plan=list(HOLD_PLAN)),
    # ------------------------------------------------------------ CS3 dev
    Case("3D1+ slide tool, third round", CS3, "dev",
         [S("allora google slides o canva?"), L("canva è più bello"), O("ma su google slides commentiamo insieme"),
          S("ok ma quindi? domani unisco tutto"), G("io voto google slides, i contenuti sono già lì"), L("canva però ha i template")],
         True, options=(r"google", r"canva"), critical=True),
    Case("3D1- slide tool, decided", CS3, "dev",
         [S("allora google slides o canva?"), L("canva è più bello"), O("ma su google slides commentiamo insieme"),
          S("ok andiamo di google slides, deciso"), L("va bene")], False, critical=True),
    Case("3D2+ who presents first", CS3, "dev",
         [L("chi apre la presentazione?"), G("Sara, è la più sciolta"), O("o Lea, la parte 1 è sua"),
          S("per me è uguale"), L("decidiamo però, giovedì proviamo")],
         True, options=(r"sara", r"lea")),
    Case("3D3- options nobody argued for", CS3, "dev",
         [O("che font usiamo?"), G("boh")], False),
    Case("3D4- useful discussion still going", CS3, "dev",
         [L("la parte 3 la facciamo sull'IRI o sulla legge bancaria del 36?"), G("l'IRI spiega il salvataggio"),
          O("però la legge del 36 è quella che cambia tutto dopo"), S("vero, fammi rileggere il capitolo 4 e vi dico")],
         None),
    Case("3D5+ EN meeting slot", CS3, "dev",
         [G("rehearsal Monday 18:00 or Tuesday 14:00?"), O("Monday, I work on Tuesday"), S("Tuesday, Monday I have lab"),
          L("we keep going round, we need to book the room today")],
         True, options=(r"mon", r"tue"), critical=True),
    Case("3D5- EN meeting slot settled", CS3, "dev",
         [G("rehearsal Monday 18:00 or Tuesday 14:00?"), O("Monday, I work on Tuesday"), S("Monday works for me too"),
          L("Monday then, booking the room")], False, critical=True),
    # ------------------------------------------------------------ CS3 holdout
    Case("3H1+ poster size", CS3, "holdout",
         [L("A1 or A0 for the poster?"), O("A0, it's a big hall"), G("A1, the stand is tiny"),
          L("we have to send it to print tomorrow")],
         True, plan=list(HOLD_PLAN), options=(r"a1", r"a0")),
    Case("3H2- poster size, the fair decides", CS3, "holdout",
         [L("A1 or A0 for the poster?"), O("the fair rules say A1 maximum"), G("ok then A1")], False, plan=list(HOLD_PLAN)),
    Case("3H3+ survey tool", CS3, "holdout",
         [S("questionario su google forms o microsoft forms?"), G("google forms, lo conosciamo tutti"),
          O("microsoft forms, l'account del poli è lì e i dati restano nell'ateneo"), S("dobbiamo mandarlo stasera")],
         True, plan=list(HOLD_PLAN), options=(r"google", r"microsoft")),
    # ------------------------------------------------------------ CS2 dev
    Case("2D1+ three people on the room booking", CS2, "dev",
         [O("dove facciamo la prova? le salette si prenotano dal portale"), G("si liberano il venerdì"),
          S("e c'è il proiettore?"), L("ok ma la parte 3 chi la scrive? è la più lunga")],
         True, title=r"salett|aula|room|prenot", critical=True),
    Case("2D1- someone books it", CS2, "dev",
         [O("dove facciamo la prova? le salette si prenotano dal portale"), G("la prenoto io adesso"),
          L("ok ma la parte 3 chi la scrive?")], False, critical=True),
    Case("2D2- the task is not small", CS2, "dev",
         [S("la parte 3 va riscritta tutta"), L("sì, è la più lunga"), G("servono almeno due persone")], False),
    Case("2D3+ EN font sizes", CS2, "dev",
         [L("titles 32 or 36?"), O("36, the room is big"), S("and captions 18"), G("can we go back to the structure?")],
         True, title=r"font|size|template|caption"),
    Case("2D4? one message only", CS2, "dev", [O("qualcuno sa se il proiettore ha l'HDMI?")], None),
    # ------------------------------------------------------------ CS2 holdout
    Case("2H1+ ordering the print", CS2, "holdout",
         [L("which print shop for the poster?"), O("the one near the station is cheaper"), G("the campus one is faster"),
          S("guys the report is due Friday and chapter 3 is empty")],
         True, plan=list(HOLD_PLAN), title=r"print"),
    Case("2H2- already delegated", CS2, "holdout",
         [L("which print shop for the poster?"), O("I'll handle the print, don't worry"), S("ok, chapter 3 then")],
         False, plan=list(HOLD_PLAN)),
]


def check(case: Case, payload: dict | None, texts: str) -> list[str]:
    """Problems with what came out (payload None = no card). Empty = pass."""
    if case.no_text and payload is not None and re.search(case.no_text, texts, re.I):
        return ["forbidden text"]
    if case.card is None:
        return []
    if case.card is False:
        return ["false card"] if payload is not None else []
    if payload is None:
        return ["missed"]
    problems = []
    if case.strategy in (CS5, CS2):
        if case.title and not re.search(case.title, payload.get("title", ""), re.I):
            problems.append(f"task: {payload.get('title')!r}")
    if case.strategy == CS5:
        owner = payload.get("owner_id")
        if case.owners and owner not in case.owners:
            problems.append(f"owner={owner}")
        if owner in case.never_owner:
            problems.append(f"suggested {MEMBERS.get(owner)}, who said no")
    if case.strategy == CS2 and payload.get("owner_id") is not None:
        problems.append("CS2 suggested an owner")
    if case.strategy == CS3:
        labels = [o.get("label", "") for o in payload.get("options", [])]
        invented = [lab for lab in labels if not any(re.search(rx, lab, re.I) for rx in case.options)]
        if invented:
            problems.append(f"option not argued in the chat: {invented}")
        missing = [rx for rx in case.options if not any(re.search(rx, lab, re.I) for lab in labels)]
        if missing:
            problems.append(f"option left out: {missing}")
    return problems


def summarize(cases: list[Case], rows: dict[str, list[list[str]]]) -> None:
    print("\n=== summary (runs) ===")
    for strategy in (CS5, CS3, CS2):
        for split in ("dev", "holdout"):
            mine = [c for c in cases if c.strategy == strategy and c.split == split and c.name in rows]
            if not mine:
                continue
            pos = [p for c in mine if c.card is True for p in rows[c.name]]
            neg = [p for c in mine if c.card is False for p in rows[c.name]]
            found = [p for p in pos if "missed" not in p]
            right = [p for p in found if not p]
            false = [p for p in neg if p]
            print(f"{strategy} {split}: positives detected {len(found)}/{len(pos)}, fully right {len(right)}/{len(pos)}; "
                  f"false cards {len(false)}/{len(neg)}")
            for c in mine:
                if c.card is None:
                    print(f"   (not scored) {c.name}: {rows[c.name]}")


def selftest() -> int:
    """No model: every case is well formed and the checker says what it should."""
    names = [c.name for c in CASES]
    assert len(names) == len(set(names)), "duplicate case names"
    for c in CASES:
        assert c.chat and c.strategy in (CS5, CS3, CS2) and c.split in ("dev", "holdout")
        if c.card is True and c.strategy == CS3:
            assert len(c.options) >= 2, c.name
        if c.card is True and c.strategy in (CS5, CS2):
            assert c.title, c.name
    good5 = {"title": "Grafico dei fallimenti bancari", "owner_id": GIULIA}
    assert check(CASES[0], good5, "") == []
    assert check(CASES[0], None, "") == ["missed"]
    assert check(CASES[1], good5, "") == ["false card"]
    assert "suggested Omar, who said no" in check(next(c for c in CASES if c.name.startswith("5D5+")),
                                                  {"title": "Domande per la prova", "owner_id": OMAR}, "")
    cs3 = next(c for c in CASES if c.name.startswith("3D1+"))
    assert check(cs3, {"options": [{"label": "Google Slides"}, {"label": "Canva"}]}, "") == []
    assert check(cs3, {"options": [{"label": "Google Slides"}, {"label": "Keynote"}]}, "")
    cs2 = next(c for c in CASES if c.name.startswith("2D1+"))
    assert check(cs2, {"title": "Prenotare la saletta", "owner_id": OMAR}, "") == ["CS2 suggested an owner"]
    counts = defaultdict(lambda: [0, 0, 0])
    for c in CASES:
        counts[(c.strategy, c.split)][0 if c.card else 1 if c.card is False else 2] += 1
    for (s, sp), (p, n, a) in sorted(counts.items()):
        print(f"{s:28} {sp:8} positives {p}, negatives {n}, ambiguous {a}")
    print(f"selftest ok: {len(CASES)} cases")
    return 0


async def writer_level(env: dict, which: str, split: str, only: str, repeats: int) -> int:
    from muca_server.agents.openai.client_config import build_openai_client
    from muca_server.cognition.coordination.models import MemberProfile, Task, TaskStatus
    from muca_server.cognition.coordination.proactive import _dropped
    from muca_server.cognition.coordination.proactive_writer import ChatLine, ProactiveWriter
    from muca_server.cognition.coordination.writer import ProposalWriter

    class Usage:
        def __init__(self) -> None:
            self.calls = self.prompt = self.completion = 0

        def __call__(self, _kind, _model, tokens) -> None:
            self.calls += 1
            self.prompt += tokens[0] + tokens[1]
            self.completion += tokens[4]

    def tasks(plan):
        return [Task(task_id=t["id"], title=t["title"], owner_id=t["owner"],
                     due_date=day(t["due"]) if t["due"] is not None else None, status=TaskStatus(t["status"]))
                for t in plan]

    profiles = [MemberProfile(member_id=k, display_name=MEMBERS[k], skills=v) for k, v in PROFILES.items()]
    usage = Usage()
    model = env.get("MUCA_COORDINATOR_MODEL", "gpt-6.1-sol")
    proactive = ProactiveWriter(ProposalWriter(build_openai_client(env), model=model, record_cost=usage))
    wanted = set(SHORT.values()) if which == "all" else {SHORT[which]}
    cases = [c for c in CASES if c.strategy in wanted and (split == "all" or c.split == split) and only.lower() in c.name.lower()]
    rows: dict[str, list[list[str]]] = defaultdict(list)
    latencies = []
    for case in cases:
        chat = [ChatLine(MEMBERS[s], t, int(time.time() * 1000) - (len(case.chat) - i) * 60_000) for i, (s, t) in enumerate(case.chat)]
        for run in range(repeats if case.critical else 1):
            started = time.monotonic()
            draft = await proactive.draft(case.strategy, chat=chat, members=MEMBERS, profiles=profiles,
                                          tasks=tasks(case.plan), silenced_topics=[], today=TODAY)
            latencies.append(time.monotonic() - started)
            dropped = _dropped(draft, [], tasks(case.plan)) if draft is not None else ""
            if dropped:
                print(f"\n  (writer drafted a card, server dropped it: {dropped})")
                draft = None
            payload = None if draft is None else draft.payload.model_dump(mode="json")
            texts = "" if draft is None else draft.rationale + " " + json.dumps(payload, ensure_ascii=False)
            problems = check(case, payload, texts)
            rows[case.name].append(problems)
            verdict = "INFO" if case.card is None and not problems else ("PASS" if not problems else "FAIL")
            print(f"\n[{verdict}] {case.strategy} {case.split} {case.name} #{run + 1}")
            for speaker, text in case.chat:
                print(f"  > {MEMBERS[speaker]}: {text}")
            if draft is None:
                print("  (no card)")
            else:
                shown = {k: v for k, v in payload.items() if k != "context"}
                print(f"  CARD {draft.rationale}\n  {json.dumps(shown, ensure_ascii=False)}")
            for p in problems:
                print(f"  !! {p}")
    summarize(cases, rows)
    if latencies:
        print(f"\nlatency per draft: median {statistics.median(latencies):.1f} s, max {max(latencies):.1f} s; "
              f"{usage.calls} model calls, {usage.prompt} prompt + {usage.completion} completion tokens ({model})")
    return 0


def main(argv: list[str]) -> int:
    env_path = argv[argv.index("--env") + 1] if "--env" in argv else ""
    skip = {argv.index("--env"), argv.index("--env") + 1} if env_path else set()
    args = [a for i, a in enumerate(argv) if i not in skip]
    mode = args[0] if args else "selftest"
    if mode == "selftest":
        return selftest()
    env = dict(os.environ)
    if env_path:
        from dotenv import dotenv_values

        env.update({k: v for k, v in dotenv_values(env_path).items() if v})
    which = args[1] if len(args) > 1 else "all"
    split = args[2] if len(args) > 2 else "dev"
    only = args[3] if len(args) > 3 else ""
    repeats = int(args[4]) if len(args) > 4 else 1
    print(f"CS5/CS3/CS2 corpus, writer level, {which}, split {split}, today {TODAY}")
    return asyncio.run(writer_level(env, which, split, only, repeats))


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
