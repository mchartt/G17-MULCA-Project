#import "../theme.typ": *

#chapter("Value proposition and onliness", lede: [What a group gets from Cadence, and how it differs from the tools of chapter 3.], short: "Value proposition")

== Who it is for

Cadence is for a group of three to five university students who share a course project and have nobody in charge. They already talk every day, in their own web space, on Discord or on Slack.

#keyidea[Cadence reads the chat, proposes one card when an owner, a date, a dependency or a decision is missing, and waits for a member to confirm.]

== What the group gets

#wide(ttable(columns: (1.2fr, 1.8fr, 1.5fr),
  th[The group's problem], th[What Cadence does], th[What it relies on],
  [A task is agreed in the chat and nobody takes it], [Asks who takes it while the group is still talking about it, with an owner suggested from the members' skills and weekly hours and a date], [CS5; the card cites the chat lines of the agreement],
  [One piece of work waits on another and nobody sees it], [Fires when a date within about a week, or a milestone, depends on work that is not done; asks one question, names who could help and offers up to three ways around it when the chat or the plan shows one], [CS7; an inferred link stays _possible_ until a member confirms it],
  [Nobody sees what waits on what], [Draws the plan as a board of tasks with arrows; links Cadence only suggested are dashed, with _Confirm_ and _Not now_ on the arrow], [Dependencies page; the same links as a list for keyboard and screen readers],
  [A date slips without anyone saying so], [About a day before a task's date, asks its owner one question on how it is going, at most once per date, and only if nobody discussed or updated the task recently], [CS6; facts computed in code from the plan],
  [The group never looks back at how it works], [Each week shows what was done, what slipped, which decisions closed and how much each channel talked, never per person], [Reflection page; only the list of topics comes from the model],
  [The same choice comes back], [Lists the options members argued for once at least two members discussed them; when a closed choice returns, offers _Keep_ or _Reopen_ with the old reason], [CS3 and K3; the decision log],
  [The work waits on a public fact nobody knows], [Looks it up on the web and answers with up to three pages, each with the sentence it backs up], [CS8; only pages the search returned can be cited],
  [Notes and whiteboards stay outside the plan], [Reads a shared file or photo, proposes the tasks and dates it changes, and keeps the original in the Library], [Cards that name the file they come from],
  [Members use different apps], [The same plan and the same pending card in the web app, Discord and Slack; the first valid click settles it everywhere], [Each linked channel points to the plan of the group's web space],
))

*It acts on its own while the group talks.* Cadence listens to every message of a linked chat and decides by itself when a gap is worth a card; nobody has to call it or set up a trigger. Rules in the server keep it rare: at most one unsolicited card every 10 messages and 5 minutes, with shorter gaps only for a need the group itself just stated (@sec-rules) @horvitz1999 @janssen2020.

*It follows the work after the card.* A confirmed card becomes a task, a link or a decision in the shared plan. From there Cadence follows dates (CS6), checks new tasks against existing ones for dependencies, and sums up the week on the Reflection page. A meeting assistant sees the group only during the meeting.

*It is also there when you ask.* Members can paste the assignment and get a charter, write the tasks and get a split by skills, ask "what changed since Monday?" or "why did we choose Google Slides?". Requested cards follow the same rule as unsolicited ones: nothing changes until a member confirms.

== Onliness

#block(breakable: false, panel(fill: iris-bg, title: [Onliness statement])[
  #set text(font: serif, size: 10.5pt, fill: ink)
  Cadence is the only coordinator we found that *notices in the group's own conversation* that a task has no owner, that one piece of work waits on another or that a choice is still open, *proposes the next step with the chat lines behind it*, *follows the work up to its dates*, and does so *with one plan across Discord, Slack and the web*, changing nothing until a member confirms.
])

The comparison is in @tab-competitors (chapter 3), read from each tool's official documentation on 14 December 2026. Drawing dependencies is common (Planner, Notion, Asana); asking before acting exists in Slackbot and the Planner Agent; following a team over time exists in the ASEE research agent, which reports to the instructor. What we did not find is a tool that starts from what the group says in its chat, turns it into owners, dates and dependencies with the group's consent, and then keeps following them. Whether this combination helps a peer group is research question RQ1, which the study of section 6.6 is designed to answer.

== Why the combination matters

The pieces depend on each other. Proactivity without the confirm step would make Cadence a bot that edits the plan behind the group's back. The confirm step without proactivity would make it one more tool that waits to be used. Following the work without the chat would need someone to keep the plan up to date, which is the job nobody in a peer group wants. One plan across channels matters because a student group rarely agrees on a single app: many groups also organise part of the work on WhatsApp, outside Cadence (section 8.2). And the Reflection page counts the group's work, never a person's: the data model has no per-person score.
