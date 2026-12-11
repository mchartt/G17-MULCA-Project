#import "../theme.typ": *

#chapter("Value proposition and onliness", lede: [What a group gets from Cadence, and why we think no tool we found offers the same combination.], short: "Value proposition")

== Who it is for

Cadence is for a group of three to five university students who share a course project and have nobody in charge. They already talk every day, in their own web space, on Discord or on Slack. They do not want a project manager, a new tool to keep up to date, or a bot that comments on everything. They want the project to stop slipping in the same three places: work agreed and never taken, work waiting on other work, and choices that never close.

#keyidea[Cadence is the member of the group who notices what slipped, says so once, and lets the group decide.]

== What the group gets

#wide(ttable(columns: (1.2fr, 1.5fr, 1.8fr),
  th[The group's problem], th[What Cadence does], th[What the group gains],
  [A task is agreed in the chat and nobody takes it], [Steps in on its own with an owner and a date, suggested from the members' profiles], [The task gets an owner the same evening, not three days later],
  [One piece of work waits on another and nobody sees it], [Compares the chat with the plan and asks one question, with who could help and two ways forward], [The group sees the risk while there is still time to change the order of work],
  [The same choice comes back for the third time], [Lists the options members actually argued for; when a closed choice returns, offers _Keep_ or _Reopen_ with the old reason], [One decision, one reason, written down where everybody finds it],
  [Organising falls on whoever worries most], [Takes the reminding and the bookkeeping; members can ask it anything about the plan], [The coordination work is shared, and nobody has to play the boss],
  [Members use different apps], [The same plan and the same cards in the web app, Discord and Slack], [Nobody has to move to a new tool to stay in the loop],
))

Three things carry this value, and all three are part of the product, not settings.

*It is proactive.* Cadence listens to every message of the group chat and decides by itself when a coordination gap is worth a card. Nobody has to call it, configure a trigger or remember a command: the gaps it looks for are exactly the ones nobody notices in time, so a coordinator that waits to be asked would miss them. Its default is silence, and rules in the server space out its unsolicited cards @horvitz1999 @janssen2020.

*It is also there when you ask.* Members can talk to Cadence directly, in plain words or with a quick action: paste the assignment and get a charter, write the tasks and get a split by skills, ask "what changed since Monday?" or "why did we choose Google Slides?". Proactive and on-demand use share the same plan and the same rule: every change waits for a member's click.

*It already works where students talk.* The Discord and Slack bots are part of the delivered system. A channel linked to a space gets the same cards as the web app; the first valid click, from any channel, settles a card everywhere (chapter 4, scenario F).

== Onliness

A short onliness statement, in the usual form:

#block(breakable: false, panel(fill: iris-bg, title: [Onliness statement])[
  #set text(font: serif, size: 10.5pt, fill: ink)
  Cadence is the only group coordinator we found that *steps in by itself from the ordinary group chat*, keeps *one shared plan across Discord, Slack and the web*, is built *for peer student groups with no manager*, scores *nobody*, and *changes nothing until a member clicks*.
])

We checked the closest tools on 10 December 2026 (@tab-competitors in chapter 3). Each of them covers part of this list, none of them covers all of it:

- *Slackbot* added event-triggered tasks in October 2026. It can create action items with suggested owners, but the trigger is set up by a user, it lives only in Slack, and it targets company plans @slackbot2026.
- *Teams Facilitator* captures tasks, decisions and open questions, but only inside a Teams meeting, once someone turns it on, and with a Copilot licence @msfacilitator2026.
- *Notion Custom Agents* produce a recap after a meeting note and can post it to Slack; they do not follow the group chat as it happens @notion2026.
- *Asana AI Teammates and Trello AI* help plan and track work, but inside their own boards and projects and after a user action there; they do not listen to the group's conversation @asana2026 @trello2026.
- *The ASEE 2026 Discord agent* watches a student team's chat, summarises it and gives feedback to students and instructors, but its focus is assessing how the team is doing and alerting the instructor when it struggles @ren2026. Cadence speaks only to the group, proposes the next coordination step, and nothing it records is a judgement of a person.

We word the claim as a combination on purpose. Each single feature exists somewhere, and large vendors are moving fast in this direction. What we did not find is the five together, and the five together are what a group of peers needs: a coordinator that speaks first, in the channels the group already uses, without becoming anyone's supervisor @cho2026 @jarvela2013.

== Why the combination matters

The pieces depend on each other. Proactivity without the click would make Cadence a bot that edits the plan behind the group's back. The click without proactivity would make it one more tool that waits to be used. One plan across channels matters because a student group rarely agrees on a single app, and a suggestion that lives in only one channel is lost for the members who are elsewhere. And without scores, members can accept a coordinator in their chat without feeling watched, which is the condition for the whole idea to work in a group of equals @janssen2020 @cho2026.
