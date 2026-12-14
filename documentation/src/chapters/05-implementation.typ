#import "../theme.typ": *

#let diagram(path, width: 100%) = image("../../diagrams/v2/" + path, width: width)

#chapter("Solution: implementation", lede: [How Cadence listens to a group chat, decides when to step in, writes a card, and changes the plan only after a member clicks.])

== Functional architecture

Cadence needs no hardware of its own beyond the members' phones and laptops.


Cadence has one job that repeats all through a project: read what the group says, notice a coordination gap, propose one small next step, and wait for the group. @fig-arch shows the parts that do this job and how they talk to each other.

- *Where the group talks.* The web app, a Discord channel or a Slack channel. A channel joins a space by pasting the space's invite link, and from then on it shares the same project.
- *Channel adapters (MULCA).* One adapter per channel turns its messages into the same events and turns Cadence's cards back into native messages: Discord embeds with buttons, Slack blocks, web components. A small link-and-mirror layer keeps one project for all linked channels and copies each line to the others.
- *Coordinator (MUCA-Server).* Each channel has a conversation session from the lab. A judge model picks, at each turn, one strategy or silence. A proactive bridge applies the rules of @sec-rules. A writer model drafts the card. The confirm gate is the only part allowed to change the plan.
- *Store.* Each channel keeps its own SQLite file with its chat memory. The shared project (charter, tasks, dependencies, decisions, cards) lives in the file of the group's web space, and a small links file maps each Discord or Slack channel to it.

#figure(wide(diagram("architecture.svg")),
  caption: [Functional architecture. Only the confirm gate writes to the plan; the models only read and propose.]) <fig-arch>

Two kinds of interaction share this path.

*Cadence steps in by itself.* Nobody has to call it. Every message in a linked channel reaches the judge, and when the judge sees one of the gaps of chapter 2 (an agreed action with no owner, work that waits on other work, a question with two options and no decision, a small job several members are discussing) the bridge and the writer turn it into a card. Most turns end in silence: the bridge allows at most one unsolicited card every 10 messages and 5 minutes.

*Members can also talk to it.* A member can write "Cadence, what is still open before Wednesday?", mention `@Cadence`, or use a command such as `/coordinator kickoff`, `/coordinator planning` or `/coordinator checkin` on Discord and Slack. The same routing rule decides on every channel whether a message is meant for Cadence: a clear call ("Cadence," at the start, a mention, a greeting with the name) is always answered; the bare name in the middle of a sentence is passed to the model as a "maybe", and the model may stay silent when the group is only talking _about_ Cadence. A question to the group ("what do you all think?") is never taken by Cadence. When a direct request asks for a change ("add the rehearsal as a task", "mark the slides at 50%"), the answer is again a card to confirm, never a silent edit.

== Implementation architecture and stack

We did not start from zero. The course lab gave us MUCA-Server, a Python server with a CoALA-style memory and a policy of conversational strategies, and MULCA, a Discord client built on it @lab2026 @sumers2024. Cadence is an extension of both, kept behind one switch: when `MUCA_COORDINATOR_ENABLED` is off, the server builds no coordinator at all and behaves exactly like the lab's version. A test checks this on every run, because breaking the lab's behaviour (and its voice path) was one of our constraints.

#wide(ttable(columns: (1.1fr, 2.2fr, 2.6fr),
  th[Part], th[Technology], th[What we added for Cadence],
  [MUCA-Server], [Python 3.11, FastAPI, WebSocket, pydantic, SQLite (aiosqlite)], [the coordination package: strategies, proactive bridge, writer, proposals and appliers, opener, check-in, catch-up, reflection],
  [Models], [Azure OpenAI, resource in France Central, Global Standard deployments: `gpt-realtime-2.1-mini` as judge, `gpt-6.1-sol` as writer, `gpt-6-luna` for background summaries], [strict JSON schemas for every card, server-side validation, one retry then silence],
  [Discord client], [discord.py with voice receive], [cards as embeds with buttons, `/coordinator` commands, linking, voice transcription],
  [Slack hub], [slack_sdk, Socket Mode], [the same cards as Slack blocks, `/coordinator` commands, linking],
  [Web app], [React 19, TypeScript, Vite; Vitest and Playwright], [landing, accounts and invites, the group chat with cards, pages for tasks, dependencies, milestones, decisions and reflection],
))

The card text lives in one file shared by the Discord and Slack clients (`card_content.py`): titles, fields, buttons and the _Why?_ text. A new kind of card is added in one place and reads the same everywhere, and the web app follows the same wording. This is why the real Discord and Slack cards shown in chapter 4 carry the same title, the same "Stepping in because…" line and the same status sentence.

*Deployment.* @fig-deploy shows where each part runs. The public site is on Vercel (`cadence-group-coordinator.vercel.app`). The server, the web adapter, the Discord client and the Slack hub run together in one Docker container on Render's free plan in Frankfurt (`cadence-coordinator.onrender.com`), described by a Render blueprint in the repository. Every merge into the `gitlab-dev` branch is built and deployed. Secrets (the Azure key, the bot tokens) are set in Render only and never written in the repository. The free plan sleeps after fifteen minutes without traffic and its disk is not kept across restarts; the repository has an optional snapshot to object storage that restores the data at start when it is configured.

#figure(diagram("deployment.svg", width: 82%),
  caption: [Deployment. One container serves all channels, so a card confirmed on Discord is the same record the web app shows.]) <fig-deploy>

== From a message to a card

@fig-seq follows one message through the system. Luca writes in the chat; the adapter forwards it to the conversation session; the judge reads the recent turns and a short summary of the open tasks and answers with a strategy or with silence.

#figure(wide(diagram("sequence.svg")),
  caption: [From a chat message to a confirmed change. The writer never touches the store; the confirm gate does, in one transaction, after checking who clicked.]) <fig-seq>

If the judge picks a coordination strategy (CS5, CS7, CS3, CS2 or the "already decided" variant of CS3), the proactive bridge checks the rules of @sec-rules. When they allow it, the writer receives the last 20 lines of this channel, the whole plan and the judge's reason, and must answer with JSON that fits a strict schema: the card's fields, a short rationale that starts with "Stepping in because…", and the chat lines used as evidence. The server validates the answer with pydantic and checks it against the chat and the plan: every piece of evidence must be a real line of the chat, every person a member, every task a task of the plan, a task cannot wait on itself and a date cannot be in the past. Loops in the dependencies are checked again when the card is confirmed. An invalid answer gets one retry; a second failure means silence and a line in the log, never a half-made card. The writer may also decline: "no card" is a valid answer.

The card is then posted as *pending* in every linked channel. Its _Why?_ button shows, only to the person who asks, which strategy fired and the messages behind it. This follows the advice that an agent should make clear why it acted and let the user dismiss it cheaply @amershi2019 @horvitz1999.

== The confirm gate and the card life cycle

A card is a proposal. It changes nothing until a member answers it. @fig-states shows the five states.

#figure(diagram("states.svg", width: 92%),
  caption: [Life cycle of a card. Only _Applied_ changes the plan; _Not now_ silences that strategy on that topic for 30 minutes.]) <fig-states>

When someone clicks, the server checks in order: the person is a member of the group; the card exists and is still pending; it has not expired (48 hours by default); the button makes sense for this card; and the change still fits today's plan (for example, the task has not been taken in the meantime). Then the status and the change are written in one transaction. If two members click at once, the first valid click wins and the card is already closed for the second. _Not now_ closes the card and keeps that strategy silent on that topic for 30 minutes. The model is never in this path: it proposes, the group decides, and the server enforces it.

== Rules kept in code <sec-rules>

The judge decides _whether_ a strategy fits. Whether Cadence is _allowed_ to speak is decided by twelve rules in the proactive bridge, written in code and never left to a prompt. They implement requirement G7 of chapter 2: speak only when it helps.

#wide(ttable(columns: (0.45fr, 3fr, 0.45fr, 3fr),
  th[Rule], th[What it does], th[Rule], th[What it does],
  [R1], [Only in a group conversation, never in a private chat], [R7], [No card for something the plan already records (an owned task, a known dependency, a reopened decision)],
  [R2], [One draft at a time per group; a more urgent strategy replaces a draft still being written (CS7 > CS3 > CS5 > CS2)], [R8], [No card while Cadence is collecting the group's answers to "How do you want to plan the work?"],
  [R3], [At least 10 messages since the last unsolicited card], [R9], [No second card while one on the same thing is still waiting],
  [R4], [At least 5 minutes since the last unsolicited card, counted for the whole group across channels], [R10], [One responder per message: a message Cadence already answers gets no second reply or card],
  [R5], [Never right after Cadence's own message], [R11], [In a group chat, direct questions are answered by Cadence, which can read the plan],
  [R6], [_Not now_: a silenced strategy and topic get no card for 30 minutes], [R12], [The lab's social strategies stay quiet in group chats while the coordinator is on],
))

For three strategies the gap is shorter: owner and date (CS5), close a decision (CS3) and blocker or dependency (CS7) need only two messages and 60 seconds since the last card, because they record what the group itself just said and a missed blocker costs more than an extra card. The long gap of R3 and R4 holds for the cards Cadence thinks of by itself (CS2, and K3 for a reopened decision). Each strategy also has its own cooldown of 10 messages in its file, so the same kind of card cannot repeat sooner. The timers are saved in the group's file, so a server restart does not reset them. The tests that check them are `test_coordinator_m3_proactive.py` and `test_coordinator_limits.py` in the server.

== Data model

@fig-data shows the tables the coordinator adds to the lab's store. Members, the charter and its milestones, tasks and the dependencies between them, decisions and the proposals (cards) themselves. Every dependency keeps its origin: the card and the chat line it came from, or the member who added it by hand. Every decision keeps its reason, and when a closed decision is reopened, who reopened it and when. A `coord_snooze` row is what _Not now_ leaves behind. There is no table of scores or rankings of people, by design.

#figure(diagram("datamodel.svg", width: 100%),
  caption: [Main tables of the coordination store (the file of the group's web space). Identity and account tables used for linking channels are left out.]) <fig-data>

== Discord, Slack and voice

A channel joins a space with `/coordinator link` or by pasting the invite link; after that, messages are mirrored between the web app and the linked channels, and cards appear in each of them with native buttons. A member can confirm on Slack a card that was first seen on Discord: the click goes to the same confirm gate and every copy of the card updates to "Confirmed by …". The rule on time between unsolicited cards (R4) is shared by all channels of a group, so linking three channels does not triple the interruptions.

On Discord, Cadence can also join the group's voice call with `/coordinator voice`. Each spoken turn is transcribed (`gpt-4o-transcribe`), kept in the channel's log as "name (voice)", shown in the web space, and read by the same strategies as typed text: a decision taken out loud can become a decision card in the text channel. A member can read the recent transcript privately with `/coordinator transcript`. Slack does not let bots join huddles, so voice is Discord only.


== What we kept simple

We chose one container, SQLite files on disk and at most three model calls per card (judge, writer and one retry), with no extra queue, vector database or agent framework. The project is small and runs on student credits. On the free hosting the data survives a restart when the snapshot to Supabase Storage is configured; turning it on by default is the next step (chapter 8).
