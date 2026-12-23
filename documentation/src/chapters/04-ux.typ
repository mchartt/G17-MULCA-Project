#import "../theme.typ": *

#let shot(path, width: 100%) = block(radius: 8pt, clip: true, stroke: 0.6pt + line-c, width: width,
  image("../../assets/screenshots/" + path, width: 100%))

#show grid: set par(justify: false)
#chapter("Solution: UX design", lede: [How a group meets Cadence, what it sees when Cadence steps in, and what always stays in the group's hands.])

== General approach

Cadence joins the chat the group already uses, as one more member, and does not ask the group to move to a new tool.

*The chat is the interface.* Students coordinate in a chat because it is cheap: a line, an emoji, a link. Every extra tool adds to the transaction costs we want to lower (chapter 3). So the main surface of Cadence is the group chat, in its own web app or in a Discord or Slack channel linked to it. The task, dependency, milestone and decision pages keep what the group confirmed in the chat.

*Cadence speaks first, but rarely.* The coordination gaps of chapter 2 are exactly the ones nobody notices in time, so a coordinator that waits cannot catch them. Cadence listens to every message and steps in on its own when it recognises a gap: an agreed action with no owner, a dated piece of work that may wait on another, a choice that keeps coming back, a small job that several members are discussing. Rules in the server keep its unsolicited cards rare (@sec-rules), and most of the time its decision is to stay silent.

*Members can also talk to it.* A member can write "Cadence, …", mention `@coordinator`, attach a file or use a quick action: paste the assignment, plan the tasks, ask what changed since the last visit, ask why the group chose something. No command has to be learned to start; the slash commands are shortcuts for people who like them.

*Dashed until a person confirms.* Everything Cadence proposes appears as a card with a dashed violet border, the visual sign of "not decided yet". When a member clicks _Confirm_ or _I'll take it_, the card turns solid and says who confirmed it, and the plan changes. On Discord and Slack a waiting card has a violet bar and its status written in words; once confirmed the bar turns green. A proposal and a decision never look the same: this is the design answer to RQ2, and the study of section 6.6 tests whether members read the cards this way.

== What Cadence can do

@tab-features lists every function of the delivered system, how it starts and where it works. Commands are written as on Discord; Slack uses the same words after `/coordinator`.

#[
#show figure: set block(breakable: true)
#figure(ttable(columns: (1.25fr, 2.6fr, 0.95fr, 1.05fr),
  table.header(th[Function], th[What happens], th[Starts], th[Where]),
  [Space and invite], [Create a space after the data notice; invite by link, or by room code as fallback], [member], [web],
  [Profile], [Discipline, skills, weekly hours and a few lines of background, read when Cadence suggests owners], [member], [web, Discord, Slack (`profile`)],
  [Linked channels], [A Discord or Slack channel joins the space and shares plan, decisions and cards; `me` keeps one identity across channels; `unlink` stops sharing], [member], [web, Discord, Slack],
  [Charter], [The assignment pasted once becomes a card with goal, deliverables and milestones], [member (`kickoff`)], [web, Discord, Slack],
  [Plan opener], [Right after the charter, Cadence asks once how the group wants to plan the work], [Cadence], [web, Discord, Slack],
  [Task split], [Members list the tasks; Cadence suggests an owner for each from the profiles, with the reason], [member (`planning`)], [web, Discord, Slack],
  [Owner and date (CS5)], [An agreed piece of work with no owner or no date gets a card with both], [Cadence], [web, Discord, Slack],
  [Dependency (CS7)], [Work that may wait on other work gets one question, who could help and ways forward], [Cadence], [web, Discord, Slack],
  [Close a decision (CS3)], [A choice that keeps coming back gets one button per option, with the members' arguments], [Cadence], [web, Discord, Slack],
  [Reopened decision (K3)], [An old choice argued again gets _Keep_ or _Reopen_, with the reason saved in the log], [Cadence], [web, Discord, Slack],
  [Small job (CS2)], [A task one person could do while several discuss it gets _I'll take it_, without suggesting a name], [Cadence], [web, Discord, Slack],
  [Check-in], [What is late or at risk, with up to three ways to fix it], [member (`checkin`) or timer], [web, Discord, Slack],
  [Progress question (CS6)], [Shortly before a task's due date, one question to its owner about how it is going; once per due date, not if the task was discussed or updated recently], [Cadence], [web, Discord, Slack],
  [Calendar file], [Milestones and tasks with dates as an .ics file for Google, Outlook or Apple Calendar], [member], [web],
  [Questions], [Answers about plan, dates and decisions, citing what is saved; "why did we choose X?" cites the decision log], [member (mention, `ask`, `why`)], [web, Discord, Slack],
  [Task updates], [Status, due date or "waits on" of a task, asked in words or with `task`; the change waits for a click], [member], [web, Discord, Slack],
  [Catch-up], [Decisions, new and finished tasks, and messages in this and the other linked channels since the member's last catch-up. The facts come from saved data; in the web app a model adds a short summary of the messages. Private from the quick action or `catchup`, in the channel when a member asks Cadence by name], [member (`catchup`)], [web, Discord, Slack],
  [Plan and log], [Pages for tasks, dependencies, milestones and decisions; `plan` shows the state privately in a channel], [member], [web, Discord, Slack],
  [Card controls], [_Confirm_ or _I'll take it_, _Reject_, _Why?_ with the evidence, _Helpful_, _Not now_ for 30 minutes], [member], [web, Discord, Slack],
  [Files and photos], [A document, a photo or a screenshot shared in the chat is read; Cadence answers and turns what changes the plan into cards to confirm], [member], [web, Discord, Slack],
  [Formatted answers], [Steps, lists, tables, code and formulas, drawn in the web app and turned into what Discord and Slack can show], [Cadence], [web, Discord, Slack],
  [Library], [Every document of the project with its first lines, who added it and when; open, download, add or remove], [member], [web],
  [Facts from the web (CS8)], [A public fact the work depends on is looked up and answered with its sources: one link, or a list that says what each page backs up], [member, or Cadence when nobody in the chat knows it], [web, Discord, Slack],
  [Idea when stuck (CS9)], [One concrete idea when the members say they do not know how to go on; a message in the chat, not a card], [Cadence], [web, Discord, Slack],
  [Quiet], ["Cadence, stay quiet for a bit" stops everything unsolicited for two hours; "you can speak again" ends it], [member], [web, Discord, Slack],
  [Reflection], [Weekly page with what the group talked about, did, decided and let slip; no figure about any single person], [member], [web],
  [Voice], [Cadence joins the voice call without speaking, transcribes each turn, corrects misheard words, keeps the line in the channel log and reads it like text; `transcript` shows it privately], [member (`voice`)], [Discord],
), caption: [Functions of the delivered system. _Cadence_ in the third column means it starts on its own, within the rules of @sec-rules.]) <tab-features>
]

== User workflows

@fig-flow-join shows the first contact with Cadence for the creator of a space and for an invited member, and @fig-flow-int the loop that repeats during the whole project. A member joins by link, with the room code as fallback, and writes a short profile. The plan opener is the first message Cadence sends unasked.

#figure(wide(image("../../diagrams/v2/flow-join.svg", width: 82%)),
  caption: [Creating a space and joining it. Lanes show who acts; Cadence's steps are in violet.]) <fig-flow-join>

#figure(wide(image("../../diagrams/v2/flow-intervention.svg", width: 100%)),
  caption: [The intervention loop that repeats during the whole project. Only a member's choice changes the saved plan.]) <fig-flow-int>

== Scenarios

Scenarios A to E follow one fictional group, *Sara, Luca and Giulia*, who prepare the oral presentation of chapter 2 in the web app. Scenario F moves to Discord and Slack, scenario G follows four fictional friends over a whole project, scenario H shows files and the web on the live site, and scenario I goes back to Sara's group.

#ttable(columns: (0.9fr, 1.6fr, 1.6fr),
  th[Pictures], th[What is real], th[What is simulated],
  [Scenarios A to E and I], [The web app of 23 December 2026: interface, server rules, buttons, saved plan], [The group and its messages; the words of the cards and answers, fixed in advance],
  [Scenario F, first two figures], [Captures of the team's own Discord server and Slack workspace], [Nothing],
  [Scenario F, other figures, and scenario G], [The format and the wording rules of the cards], [The whole conversation, drawn by our script in the look of Discord and Slack],
  [Scenario H], [The live site of 22 December 2026 and the answers of the real models], [The group, its messages and its files],
)

Annex C gives the source of every image.

#figure(wide(image("../../assets/devices/v2/cs5.png", width: 100%)),
  caption: [The same moment on a laptop and on a phone: Cadence steps in because the group agreed on a task and nobody took it. Current web app, card text simulated.]) <fig-devices>

=== Scenario A. Starting the project

Sara creates the space "HCI oral exam", writes a three-line profile (literature reviews, about eight free hours a week) and sends the invite link to Luca and Giulia. Each of them lands in the right space after creating an account and writes a profile too. Sara pastes the assignment in the brief dialog; Cadence answers with a charter card: the goal, three deliverables and three milestones. Luca confirms it. Cadence then asks once how they want to plan the work; Sara lists the tasks with `/planning`, and Cadence proposes who does what from the profiles, with the reason for each suggestion. Giulia confirms.

#wide(grid(columns: (1fr, 1fr), column-gutter: 5mm, align: top,
  figure(shot("final/12b-charter-card-crop.png"), caption: [The charter card, waiting for a member.]),
  figure(shot("final/15c-plan-confirmed-crop.png"), caption: [The plan card after Giulia confirmed it: each owner comes with the profile line behind the suggestion.]),
))

=== Scenario B. The sources nobody took (owner and date)

#grid(columns: (1fr, 1fr), column-gutter: 6mm,
  [
    #set par(first-line-indent: 0pt)
    #chat("Luca", m2)[For the theory slide we need two or three solid sources]
    #chat("Giulia", m3)[Agreed, the examiners always ask where the claims come from]
    #chat("Luca", m2)[Ok so that part is agreed, but nobody has taken it yet]
    #v(5pt)
    #small[Nobody calls Cadence. The judge model reads the turn and picks _owner and date_. Before any card is written, the server checks its rules: enough messages since the last card, no card right after Cadence spoke, no open card on the same topic, the topic not silenced.]
  ],
  shot("final/17-cs5-why-crop.png"),
)

The card opens with its reason, proposes the task, a date before the first milestone and Sara as owner, because her profile lists literature reviews. Under _Why?_ it shows the two chat lines the server copied as evidence. Sara clicks _Confirm_; the task enters the plan with her name and the card turns solid in every channel.

=== Scenario C. The rehearsal that waits on the slides (dependency)

#grid(columns: (1.05fr, 1fr), column-gutter: 6mm,
  shot("final/19b-cs7-crop.png"),
  [
    #set par(first-line-indent: 0pt)
    #chat("Giulia", m3)[I'll book room B4 for the rehearsal on Wednesday afternoon]
    #chat("Sara", m1)[Perfect, Wednesday works for me]
    #v(5pt)
    Nobody mentioned the slides. Cadence compares the chat with the plan: the full rehearsal is on Wednesday and the slide deck, which the rehearsal needs, is due the day before. It does not raise an alarm and does not move any date. It asks one question, names who could help, and offers two ways forward. _Yes, it depends_ records the link in the plan; _No, it doesn't_ closes the card.
  ],
)

Sara presses _Yes, it depends_, and the link appears on the Dependencies page. The color of a note gives its state, and the list below the board says the same in words, for the keyboard and for screen readers.

#figure(wide(shot("final/25-page-dependencies.png")),
  caption: [The Dependencies page a little later in the project: an arrow goes from a task to the work that waits on it. Notes and links can be moved by hand, and only a member's click saves a link that Cadence suggested.]) <fig-deps>

On our written cases with the real model, the current instructions of this strategy give 1 false dependency card in 26 runs, against 5 with the first version, and lose no expected card (section 6.3).

=== Scenario D. Google Slides or Keynote (decision and small job)

#wide(grid(columns: (1fr, 1fr), column-gutter: 5mm, align: top,
  figure(shot("final/20b-cs3-crop.png"), caption: [The decision card lists only the options and arguments members actually wrote. A click records the choice and its reason in the decision log.]),
  figure(shot("final/22b-cs2-crop.png"), caption: [Three people discuss font sizes; one person can settle it. Cadence suggests no name: whoever presses _I'll take it_ owns it, and the group goes back to the structure.]),
))

=== Scenario E. Coming back after two days

Giulia was away. Instead of scrolling the chat she presses _Catch up_: Cadence sums up the messages in a few lines, says what is still open, and lists what was decided and which tasks are new or done. At the end of the week the Reflection page shows what the group talked about, did, decided and let slip, with no figure about any single person.

#figure(wide(grid(columns: (0.62fr, 1fr), column-gutter: 5mm, align: top,
  shot("final/30b-catchup-crop.png"), shot("final/28-page-reflection.png"))),
  caption: [Left: the catch-up after time away. The summary comes from the messages, the facts below it from the plan and the decision log. Right: the weekly reflection, with group-level facts only.]) <fig-catchup>

=== Scenario F. One group, three channels

Not every member likes the web app, and most groups already live in a Discord server or a Slack workspace. A member pastes the space link in the group's channel and the channel joins the same project: one plan, one decision log, one set of cards. Each channel keeps its own chat, and Cadence listens there exactly as it does on the web. A card proposed in one channel appears in all of them, and the first valid click, from any channel, settles it everywhere.

#figure(block(width: 86%, stack(spacing: 3mm,
    shot("live-channels/discord-checkin-cadence-avatar.png"),
    shot("live-channels/slack-checkin-cadence-avatar.png"))),
  caption: [The same check-in card on the team's own Discord server (top) and Slack workspace (bottom), 10 December 2026: printing the handouts is due today and has no owner, so Cadence offers one button per member.]) <fig-live-checkin>

#figure(wide(shot("live-channels/discord-decision-cadence-avatar.png", width: 60%)),
  caption: [A decision card on Discord after the group chose, 22 November 2026. The card keeps both options with the arguments members gave, and the border turns green once confirmed. Below it, a member talks to Cadence directly in plain words.]) <fig-live-decision>

The next pictures are simulated chats: the four of us play the presentation group over one evening on Discord and Slack. In the first one nobody calls Cadence: the group agrees that the theory slide needs sources and moves on to fonts, and Cadence steps in on its own. Matteo confirms the card on Discord, and Gabriele sees it settled on Slack.

#figure(block(width: 79%, grid(columns: (1fr, 1fr), column-gutter: 4mm, align: top,
    shot("channel-examples/discord-cs5.png"), shot("channel-examples/slack-cs5-confirmed.png"))),
  caption: [Simulated chat. Left, Discord: Cadence steps in by itself with an owner-and-date card suggesting Matteo, by 14 December. Right, Slack: the same card after Matteo confirmed it on Discord.]) <fig-ex-cs5>

Members can also talk to Cadence directly, in the same chat and in their own words. In the next example Francesco asks what is still open before the rehearsal; later he books the room, and Cadence points out that the rehearsal uses slides that are only due the day before.

#figure(block(width: 79%, grid(columns: (1fr, 1fr), column-gutter: 4mm, align: top,
    shot("channel-examples/discord-ask.png"), shot("channel-examples/slack-cs7.png"))),
  caption: [Simulated chat. Left, Discord: a direct question, answered from the shared plan. Right, Slack: Cadence asks whether the rehearsal can run on the slides draft, and leaves the answer to the group.]) <fig-ex-ask>


#pagebreak(weak: true)
=== Scenario G. Two weeks of one project, from brief to presentation

This scenario follows one project from start to end, outside our course. The conversation is simulated, in the real card format and wording rules of Cadence: it shows how the strategies fit together over two weeks. It is not a user session and its outcomes are not results. Simone, Davide, Lorenzo and Tommaso, four fictional friends, study economics and have a 20-minute group presentation, _Dal crollo all'IRI_, on the 1929 crisis in Italy, due on Friday 11 December at 10:00. They already talk on a Discord server, so they link it to a Cadence space and keep writing as they always do: in Italian, in short lines, with replies and the odd joke that has nothing to do with the project. Cadence writes in the language of the chat (Annex A).

#ttable(columns: (auto, 1fr, auto),
  th[Day], th[What happens in the chat], th[Cadence],
  [Mon 30 Nov], [Simone pastes the assignment; the others ask what Cadence reads and how dates change.], [Charter card],
  [Tue 1 Dec], [They agree on four parts and on a chart of bank failures 1929–1934. Nobody takes the chart.], [Owner and date],
  [Wed 2 Dec], [Three people discuss how to book a room for the rehearsal while part 3 still has no author.], [One person can do this],
  [Fri 4 Dec], [Tommaso comes back from an exam and asks what he missed.], [Catch-up answer],
  [Mon 7 Dec, 09:21], [Tommaso starts the notes for part 2, which describe the chart; the chart was due the day before.], [Possible dependency],
  [Mon 7 Dec, 21:37], [Third round on Google Slides or Canva, the evening before the draft is due.], [Close the decision],
  [Mon 7 Dec, 21:58], [Tommaso asks Cadence what is still missing before Wednesday.], [Answer],
  [Wed 9 Dec], [The handout is ready; printing 20 copies is due the next day and has no owner.], [Check-in],
  [Fri 11 Dec], [The presentation is over.], [Silence],
)

In the scenario Cadence steps in five times on its own and answers three requests, and the small talk in between gets no answer. The chart gets an owner; when it is late, the card asks a question instead of moving a date. The slide-tool decision goes into the log with the group's reason, and on the last day nothing is open, so Cadence has nothing to say. The scenario shows the intended behaviour; the joint session and the study of chapter 6 test how real groups react.

#figure(wide(grid(columns: (1fr, 1fr), column-gutter: 4mm, align: center + top,
    shot("channel-examples/crisi29-1-charter.png", width: 85%), shot("channel-examples/crisi29-2-owner.png", width: 85%))),
  caption: [Simulated chat (scenario G, Annex C). Week 1: 30 November, the charter (left); 1 December, the owner of the chart (right).]) <fig-ex-crisi1>

#figure(wide(grid(columns: (1fr, 1fr), column-gutter: 4mm, align: top,
    shot("channel-examples/crisi29-3-smalljob.png"), shot("channel-examples/crisi29-4-catchup.png"))),
  caption: [Simulated chat (scenario G, Annex C). Week 1: 2 December, booking the room (left); 4 December, the catch-up (right).]) <fig-ex-crisi2>

#figure(wide(grid(columns: (1fr, 1fr), column-gutter: 4mm, align: center + top,
    shot("channel-examples/crisi29-5-dependency.png", width: 94%), shot("channel-examples/crisi29-6-decision.png", width: 94%))),
  caption: [Simulated chat (scenario G, Annex C). Week 2: 7 December, the dependency in the morning (left) and the slide-tool decision in the evening (right).]) <fig-ex-crisi3>

#figure(wide(grid(columns: (1fr, 1fr), column-gutter: 4mm, align: center + top,
    shot("channel-examples/crisi29-7-checkin.png", width: 88%), shot("channel-examples/crisi29-8-done.png", width: 88%))),
  caption: [Simulated chat (scenario G, Annex C). Last days: 9 December, the check-in (left); 11 December, after the talk (right).]) <fig-ex-crisi4>

=== Scenario H. The notes, the whiteboard and a price

Much of a group's work is agreed away from the chat: in a meeting, on a whiteboard, on a web page. Sara uploads the notes of a meeting and writes "Cadence, update the plan with these notes". The plan had the rehearsal on 9 January; the notes move it to the 12th and give two people a job. Cadence answers with two cards, one for the new date and one for the new tasks with their owners, and each card says which file it comes from. Then Sara sends a photo of the whiteboard and asks whether anything is missing: Cadence compares it with the plan and proposes only the two tasks the plan does not have. Last, she asks how many files the free plan of a design tool allows, and gets a short answer with the page it comes from.

#figure(wide(grid(columns: (1fr, 1fr), column-gutter: 4mm, align: top,
    shot("live-22dec/file-card.png"),
    stack(spacing: 4mm, shot("live-22dec/photo-card.png"), shot("live-22dec/web-answer.png")))),
  caption: [Live site, real models, simulated group, 22 December 2026. Left: the meeting notes become a new date and three tasks, already confirmed by Sara. Right: the photo of the whiteboard against the plan, and a fact from the web with its source.]) <fig-files>

The two files are now in the Library, where every member finds them.

#figure(wide(shot("live-22dec/library.png")),
  caption: [The Library of the same space: each document shows its first lines, who added it and when.]) <fig-library>

=== Scenario I. A limit nobody knows (fact from the web)

Sara, Luca and Giulia are back on their presentation, in the web app. Luca asks whether the free plan of Figma is enough for the three of them. Giulia does not know, and she cannot start the mockups before somebody finds out. Nobody calls Cadence. The question is about the outside world, the work waits on it, and no member has the answer or says "I'll look it up": Cadence shows "Cadence is searching the web…" and then answers. The message opens with the reason why it stepped in; each claim carries the number of its page, and the pages open in a column beside the chat, each with the sentence it backs up.

#figure(wide(shot("final/42-web-sources.png")),
  caption: [Cadence looks up a fact that nobody in the chat knows. It is an answer and not a card, because nothing in the plan changes. The text is simulated; its facts were read on the linked pages on 21 December 2026.]) <fig-web>

#grid(columns: (1fr, 1.15fr), column-gutter: 6mm,
  [
    #set par(first-line-indent: 0pt)
    #chat("Giulia", m3)[Cadence, how do we work out the SUS score?]
    #v(5pt)
    An answer can need more than a line of text. Cadence writes steps, tables and formulas, and the web app draws them. On Discord a narrow table becomes aligned columns and a wide one a line per row; a formula is written with plain characters, such as x² or Σ. Slack also gets headings as bold lines.
  ],
  shot("final/43b-formatted-answer-crop.png"),
)

== Conversational interaction

=== Dialogue

The members talk to each other; Cadence reads along and speaks when a member addresses it, when the group starts the project, at a check-in, and when it notices one of the coordination gaps of chapter 2. Every turn that would change the shared plan is a card that a member confirms or rejects; plain answers change nothing. The two diagrams below show the dialogue for the start of a project and for a direct request. The unsolicited turn is the loop of @fig-flow-int.

#figure(wide(image("../../diagrams/v2/dialogue-kickoff.svg", width: 74%)),
  caption: [Dialogue at the start of a project. Dashed boxes are cards that wait for a member's click; the plan opener is asked once and never repeated.]) <fig-dlg-kickoff>

#figure(wide(image("../../diagrams/v2/dialogue-ask.svg", width: 74%)),
  caption: [Dialogue when a member writes to Cadence. Questions get an answer from the plan; requests for a change become a card, never a silent edit.]) <fig-dlg-ask>

=== Strategies

Each strategy is a YAML file in the server with a trigger description, cases where it must stay silent and a prompt; the ones that do not answer a stated need also have a cooldown. The judge model picks at most one per message; the server then decides whether a card may be posted. CS8 and CS9 post a message instead of a card.

#block(breakable: false, ttable(columns: (0.95fr, 1.6fr, 1.9fr, 1.1fr),
  th[Strategy], th[Steps in when], th[Must stay silent when], th[Card],
  [CS5 Owner and date], [the group agreed a concrete piece of work and moved on without an owner or a date], [someone already took it ("I'll do it"); a member's own next step; the plan already has an owner], [task, date, suggested owner],
  [CS7 Blocker or dependency], [work is stuck, or a dated piece of work needs something that is not ready], [the plan already records the link and dates fit; someone is just quiet; health or personal reasons], [question, who could help, ways forward],
  [CS3 Close a decision], [one question with two or three options keeps coming back], [fewer than two clear options, or fewer than two members discussed them; the group just closed it; the disagreement is about people, not options], [one button per option],
  [K3 Reopened decision], [someone argues again against a choice in the log], [someone mentions the decision only to apply it; a member already answered "we decided X because Y"; the decision is already reopened], [_Keep_ or _Reopen_],
  [CS2 Delegate a small job], [several members discuss a task one person could do alone], [the task is not small; someone took it], [_I'll take it_],
  [CS6 Progress question], [about a day before a task's date, on a timer], [no owner or no date; already asked for this date; the task was discussed or updated recently; silenced with _Not now_], [one question to the owner],
  [CS8 Fact from the web], [the work needs a public fact and nobody in the chat has it], [the question is about the group's own plan; someone answered or said they will look it up; opinions and small talk], [no card: an answer with its sources, or silence],
  [CS9 Idea], [members say they do not know how to go on, and nobody has a proposal], [someone is proposing something; a matter of taste; venting or jokes; the group asked not to be interrupted], [no card: one idea, easy to refuse],
  [Plan opener], [right after the charter is confirmed, once], [the plan already has tasks], [a summary card, or a decision card if members proposed different ways],
  [Check-in], [on request or on a timer: tasks late or at risk], [nothing is late, due soon, blocked or without an owner], [findings computed in code, up to three ways to fix],
))

=== Rules in code, not in the prompt

A prompt can ask a model to be discreet, but it cannot guarantee it. The rules that protect the group are therefore checked by the server, before and after the model writes a card (`proactive.py`): never in a private conversation, one draft at a time, a minimum gap since the last unsolicited card (2 messages and 60 seconds for a blocker, 4 messages and 2 minutes for owner and decision cards, 10 messages and 5 minutes for the others), a pause of 8 seconds in the chat before the card, never right after Cadence's own message unless a member has just stated a need, no card for something the plan already records, at most two unsolicited cards waiting for a click, none on a topic the group silenced with _Not now_, and nothing at all while the group has asked for quiet. @sec-rules explains them and Annex B lists all fifteen.

=== Key prompts

One rule of the dependency card, from the writer's prompt; the full prompts are in Annex A.

#panel(title: [Dependency card, one of its rules])[
  #set text(font: mono, size: 7.2pt, fill: ink)
  question: ONE short question for the group. For "possible", ask whether the dependency is real and offer the cheapest way around it […] Never ask why someone is late, never suggest that anyone is slow, lazy or struggling: talk about the work, not the people.
]

It applies chapter 3: one question keeps the extra load low, the group answers it, and the card talks about the work and never about a person.
