#import "../theme.typ": *

#let diagram(path, width: 100%) = image("../../diagrams/v2/" + path, width: width)

#chapter("Solution: implementation", lede: [How Cadence listens to a group chat, decides when to step in, writes a card, and changes the plan only after a member clicks.])

== Functional architecture

Cadence repeats one job all through a project: read what the group says, notice a coordination gap, propose one small next step, and wait for the group. @fig-arch shows the parts that do it. The members need only their phones and laptops.

- *Where the group talks.* The web app, a Discord channel or a Slack channel. A channel joins a space by pasting the space's invite link, and from then on it shares the same project.
- *Channel adapters (MULCA).* One adapter per channel turns its messages into the same events and turns Cadence's cards back into native messages: Discord embeds with buttons, Slack blocks, web components. A small link-and-mirror layer keeps one project for all linked channels and copies each line to the others.
- *Coordinator (MUCA-Server).* Each channel has a conversation session from the lab. A judge model picks, at each turn, one strategy or silence. A proactive bridge applies the rules of @sec-rules. A writer model drafts the card, reads files and photos, and can look up a public fact on the web. The confirm gate is the only part allowed to change the plan.
- *Store.* Each channel keeps its own SQLite file with its chat memory. The shared project (charter, tasks, dependencies, decisions, documents, cards) lives in the file of the group's web space, and a small links file maps each Discord or Slack channel to it. The originals of the Library are in an object store. Public answers from the web have a file of their own, with nothing about the group in it.

#figure(wide(diagram("architecture.svg")),
  caption: [Functional architecture. Only the confirm gate writes to the plan; the models only read and propose.]) <fig-arch>

Two kinds of interaction share this path.

*Cadence steps in by itself.* Nobody has to call it. Every message in a linked channel reaches the judge, and when the judge sees one of the gaps of chapter 2 (an agreed action with no owner, work that waits on other work, a question with two options and no decision, a small job several members are discussing) the bridge and the writer turn it into a card. Most turns end in silence: for what Cadence thinks of by itself, the bridge allows at most one unsolicited card every 10 messages and 5 minutes.

*Members can also talk to it.* A member can write "Cadence, what is still open before Wednesday?", mention `@Cadence`, or use a command such as `/coordinator kickoff`, `/coordinator planning` or `/coordinator checkin` on Discord and Slack. The same routing rule decides on every channel whether a message is meant for Cadence: a clear call ("Cadence," at the start, a mention, a greeting with the name) is always answered; the bare name in the middle of a sentence is passed to the model as a "maybe", and the model may stay silent when the group is only talking _about_ Cadence. A question to the group ("what do you all think?") is never taken by Cadence. When a direct request asks for a change ("add the rehearsal as a task", "mark the slides at 50%"), the answer is again a card to confirm, never a silent edit.

== Implementation architecture and stack

Cadence extends two systems of the course lab: MUCA-Server, a Python server with a CoALA-style memory and a policy of conversational strategies, and MULCA, a Discord client built on it @lab2026 @sumers2024. The extension sits behind one switch: with `MUCA_COORDINATOR_ENABLED` off, the server builds no coordinator and behaves like the lab's version, voice included. A test checks this on every run.

#wide(ttable(columns: (1.1fr, 2.2fr, 2.6fr),
  th[Part], th[Technology], th[What we added for Cadence],
  [MUCA-Server], [Python 3.11, FastAPI, WebSocket, pydantic, SQLite (aiosqlite)], [the coordination package: strategies, proactive bridge, writer, proposals and appliers, opener, check-in, catch-up, reflection],
  [Models], [Azure OpenAI, resource in France Central, Global Standard deployments: `gpt-realtime-2.1` as judge, `gpt-6.2-sol` as writer and for web search (`gpt-6.1-sol` until 21 December), `gpt-6-luna` for summaries and for correcting spoken lines, `gpt-4o-transcribe` for voice], [strict JSON schemas for every card, server-side validation, one retry then silence; a bounded web search with checked sources],
  [Discord client], [discord.py with voice receive], [cards as embeds with buttons, `/coordinator` commands, linking, files and photos, voice transcription],
  [Slack hub], [slack_sdk, Socket Mode], [the same cards as Slack blocks, `/coordinator` commands, linking, files and photos],
  [Web app], [React 19, TypeScript, Vite; Vitest and Playwright], [landing, accounts and invites, the group chat with cards, files, sources and formatted answers (KaTeX for formulas), pages for tasks, dependencies, milestones, decisions, the Library and reflection],
  [Flipbook of this document], [Vite, PDF.js], [a page that turns like a book, at `cadence-flipbook.vercel.app`],
))

The card text lives in one file shared by the Discord and Slack clients (`card_content.py`): titles, fields, buttons and the _Why?_ text. A new kind of card is added in one place and reads the same everywhere, and the web app follows the same wording.

*Deployment.* @fig-deploy shows where each part runs. The web app, the server, the Discord client and the Slack hub run together in one Docker container on Render's free plan in Frankfurt (`cadence-coordinator.onrender.com`). GitHub Actions builds the image: every merge into the `gitlab-dev` branch runs the tests, builds the image, starts it once to check that it answers, publishes it in GitHub's registry and tells Render to download it. The flipbook of this document is a separate static site on Vercel, published from the same branch. Secrets (the Azure key, the bot tokens) are set in Render only and never written in the repository. 

The free plan sleeps after fifteen minutes without traffic and its disk is not kept across restarts, so the data is copied to Supabase Storage every minute and restored at start. A new version first asks the one online to stop taking messages, save once more and stop its bots, and only then restores the data: in our live test no message was lost (section 6.5), and the chat shows "Reconnecting…" meanwhile. The container opens the web app first and the Discord and Slack clients after it.

#figure(diagram("deployment.svg", width: 82%),
  caption: [Deployment. One container serves all channels, so a card confirmed on Discord is the same record the web app shows. The code goes from GitHub to Render as a tested image.]) <fig-deploy>

== From a message to a card

@fig-seq follows one message through the system. Luca writes in the chat; the adapter forwards it to the conversation session; the judge reads the recent turns and a short summary of the open tasks and answers with a strategy or with silence. If its answer fails or does not come within 12 seconds, it is asked once more.

If the judge picks a coordination strategy (CS5, CS7, CS3, CS2 or the "already decided" variant of CS3), the proactive bridge checks the rules of @sec-rules. An unsolicited card also waits for a pause: it is posted after eight seconds without a new message, and written again if somebody writes in the meantime, so that "I'll do it" ends in silence and not in a card. When they allow it, the writer receives the last 20 lines of this channel, the whole plan and the judge's reason, and must answer with JSON that fits a strict schema: the card's fields, a short rationale that starts with "Stepping in because…", and the chat lines used as evidence. The server validates the answer with pydantic and checks it against the chat and the plan: every piece of evidence must be a real line of the chat, every person a member, every task a task of the plan, a task cannot wait on itself and a date cannot be in the past. Loops in the dependencies are checked again when the card is confirmed. An invalid answer gets one retry; a second failure means silence and a line in the log, never a half-made card. The writer may also decline: "no card" is a valid answer.

#figure(wide(diagram("sequence.svg")),
  caption: [From a chat message to a confirmed change. The writer never touches the store; the confirm gate does, in one transaction, after checking who clicked.]) <fig-seq>

The card is then posted as *pending* in every linked channel. Its _Why?_ button shows, only to the person who asks, which strategy fired and the messages behind it. This follows the advice that an agent should make clear why it acted and let the user dismiss it cheaply @amershi2019 @horvitz1999.

== The confirm gate and the card life cycle

A card is a proposal. It changes nothing until a member answers it. @fig-states shows the five states.

#figure(diagram("states.svg", width: 92%),
  caption: [Life cycle of a card. Only _Applied_ changes the plan; _Not now_ silences that strategy on that topic for 30 minutes.]) <fig-states>

When someone clicks, the server checks in order: the person is a member of the group; the card exists and is still pending; it has not expired (48 hours by default); the button makes sense for this card; and the change still fits today's plan (for example, the task has not been taken in the meantime). Then the status and the change are written in one transaction. If two members click at once, the first valid click wins and the card is already closed for the second. _Not now_ closes the card and keeps that strategy silent on that topic for 30 minutes. The model is never in this path: it proposes, the group decides, and the server enforces it.

== Rules kept in code <sec-rules>

The judge decides _whether_ a strategy fits. Whether Cadence is _allowed_ to speak is decided by fifteen rules in the proactive bridge, written in code and never left to a prompt. They implement requirement G7 of chapter 2: speak only when it helps.

#wide(ttable(columns: (0.45fr, 3fr, 0.45fr, 3fr),
  th[Rule], th[What it does], th[Rule], th[What it does],
  [R1], [Only in a group conversation, never in a private chat], [R7], [No card for something the plan already records (an owned task, a known dependency, a reopened decision)],
  [R2], [One draft at a time per group; a more urgent strategy replaces a draft still being written (CS7 > CS3 > CS5 > CS2)], [R8], [No card while Cadence is collecting the group's answers to "How do you want to plan the work?"],
  [R3], [At least 10 messages since the last unsolicited card (4 for CS5 and CS3, 2 for CS7)], [R9], [No second card on the same thing while one is still waiting, nor for 24 hours after the group refused it],
  [R4], [At least 5 minutes since the last unsolicited card (2 for CS5 and CS3, 1 for CS7), counted for the whole group across channels], [R10], [One responder per message: a message Cadence already answers gets no second reply or card],
  [R5], [Never right after Cadence's own message, except for a need just stated (CS5, CS3, CS7)], [R11], [In a group chat, direct questions are answered by Cadence, which can read the plan],
  [R6], [_Not now_: a silenced strategy and topic get no card for 30 minutes], [R12], [The lab's social strategies stay quiet in group chats while the coordinator is on],
  [R13], [A member who asks Cadence to be quiet gets two hours without unsolicited messages, or until someone says it may speak again; direct questions are still answered], [R14], [An unsolicited card or idea comes after 8 seconds of silence; after three drafts overtaken by the chat it is let go],
  [R15], [With two unsolicited cards still waiting for a click, nothing else is proposed, except about a stated blocker], [], [],
))

CS5, CS3 and CS7 have shorter gaps because they record what the group itself just said; the one of CS7 is the shortest, since a missed blocker costs more than an extra card. The long gap of R3 and R4 holds for what Cadence thinks of by itself (CS2, K3 for a reopened decision, CS8 for a fact from the web); an idea (CS9) also waits for 20 messages and 20 minutes since the last one.

A stated need that comes too early for R2, R3 or R4 is put off, not lost: when the time of R4 is over Cadence reads the chat again and posts the card if nobody has taken the work meanwhile. After ten minutes, or if the group asks for quiet, it lets it go. The timers are saved in the group's file, so a server restart does not reset them. The tests that check them are `test_coordinator_m3_proactive.py`, `test_coordinator_limits.py`, `test_coordinator_people_first.py` and `test_coordinator_kept_needs.py` in the server.

== Data model

@fig-data shows the tables the coordinator adds to the lab's store. Members, the charter and its milestones, tasks and the dependencies between them, decisions and the proposals (cards) themselves. Every dependency keeps its origin: the card and the chat line it came from, or the member who added it by hand. Every decision keeps its reason, and when a closed decision is reopened, who reopened it and when. Documents keep their text, who added them and the link to the original. A `coord_snooze` row is what _Not now_ leaves behind. There is no table of scores or rankings of people, by design.

#figure(diagram("datamodel.svg", width: 100%),
  caption: [Main tables of the coordination store (the file of the group's web space). Identity and account tables used for linking channels are left out.]) <fig-data>

== Discord, Slack and voice

A channel joins a space with `/coordinator link` or by pasting the invite link; after that, messages are mirrored between the web app and the linked channels, and cards appear in each of them with native buttons. A member can confirm on Slack a card that was first seen on Discord: the click goes to the same confirm gate and every copy of the card updates to "Confirmed by …". Discord has no tables and no formulas, and Slack has no headings either: the clients turn these parts of an answer into aligned columns, plain characters and bold lines. The rule on time between unsolicited cards (R4) is shared by all channels of a group, so linking three channels does not triple the interruptions.

On Discord, Cadence can also join the group's voice call with `/coordinator voice`; it listens and never speaks there. Each spoken turn is transcribed (`gpt-4o-transcribe`), then a small model corrects misheard words, using the members' names, the tasks of the plan and the last lines. The correction is thrown away when it changes a number, a day, a negation or a name, or when it takes more than two seconds. The line is kept in the channel's log as "name (voice)", shown in the web space, and read by the same strategies as typed text: a decision taken out loud can become a decision card in the text channel. A member can read the recent transcript privately with `/coordinator transcript`. Slack does not let bots join huddles, so voice is Discord only.

== Files, photos and the web <sec-files>

*Files.* A member can attach a PDF, a Word, PowerPoint or Excel document, a text file or a photo in the web chat, on Discord or on Slack. The adapter extracts the text (at most 20,000 characters per file); photos and scanned pages, at most four per message, go to the writer model as small images. Cadence answers in the chat and, when the file changes the plan, drafts up to three cards that name the file they come from. The model first says whether the file was shared as work, as a joke, or may belong to somebody else, and the server lets only the first bring cards. The text becomes a document of the project that Cadence reads in later answers, and the original goes to the Library page, where only the members of the space can open, download or remove it. On Discord and Slack a photo shared without calling Cadence is not opened unless the words around it ask for it.

*Facts from the web.* When an answer needs a public fact that is not in the chat or in the plan (a price, a limit, a rule), the writer asks for a web search and answers with its sources. Cadence can also do it unasked, when members say that they do not know a fact the work depends on (CS8, @fig-web). The search works in rounds: one self-contained question, the pages found, a check of what is still missing, and if needed a better question. The code sets these limits, whatever the model writes:

#wide(ttable(columns: (1fr, 3.2fr),
  th[Limit], th[What the server does],
  [Privacy], [Refuses a question that holds names, contacts or passages of the project; the search never receives the chat, the plan or the documents],
  [Sources], [Drops an answer that cites a page the search did not return; shows at most three pages, each with the sentence it backs up],
  [Time], [Stops after 3 rounds and 40 seconds, or 5 rounds and 60 seconds for a question with several parts],
  [Effect], [Posts text and links only: a web page cannot create a card or change the plan],
  [Reuse], [Keeps a public answer for a week, one day for prices and other moving facts, so that the same question costs one search],
))

Measured accuracy and times are in section 6.3.

== What we kept simple

Cadence is one container with SQLite files on disk: no queue, vector database or agent framework. A card usually takes two model calls, the judge and the writer; an invalid draft is retried once, and a draft overtaken by new messages is written again at most twice. On the free hosting the data survives a restart through the copy in Supabase Storage; a real database is the next step (chapter 8).
