#import "../theme.typ": *

#chapter("State of the art", lede: [What the literature says about coordinating a peer group, what existing tools already do, and the gaps Cadence is built for.])

== What the literature tells a coordinator

We read the course material on collaborative learning and a few papers on mixed-initiative interfaces and chatbots in groups. Five of them gave us the design rules of @tab-rules; the findings are the authors', the rules are ours.

=== Coordination is a cost, and so is the coordinator

Collaborative cognitive load theory (CCLT) extends cognitive load theory from one learner to a group @kirschnerpaas2009 @kirschner2018. A group gains a _collective working memory_: no member has to hold the whole project in mind. But it also pays _transaction costs_, "the burden placed on individuals' working memory capacity when communicating and coordinating collaborative activities" @janssen2020. Group work pays off only when the gain is larger than the cost.

#keyidea[Cadence should lower the cost of coordinating, and remember that every message it sends is a cost too. So it speaks rarely.]

This is why Cadence does not comment on every message, why a card carries one request only, and why silence is the judge model's default answer. Janssen and Kirschner also point to group awareness tools as one way to reduce these costs, for example by making the distribution of participation visible @janssen2020. We took the idea of making the state of the work visible, not the idea of showing who participates more: in a group of peers, per-person indicators can easily turn into a ranking.

=== Regulation belongs to the group

Research on self-regulated learning describes how learners plan, monitor and adjust their work; in groups this becomes co-regulation and socially shared regulation, where the group regulates itself together @jarvela2013 @panadero2017. Cho and Merkebu reinterpret these ideas for learning with AI and describe three modes of engagement: the learner as _director_ of the AI, as _scaffolder_, and the learner and the AI as _partners_ @cho2026. Their central concern is that learners "maintain human agency and accountability" when the other party is an AI.

Cadence sits in the partner mode for the group: it prompts the group to plan, monitor and adjust, but it never does the regulating for them. The confirm gate is the concrete form of this: the group stays accountable for every change in its own plan.

=== Mixed initiative: act when it is worth the interruption

Horvitz's principles of mixed-initiative interfaces ask an agent to weigh the value of acting against the cost of interrupting, to make its uncertainty visible, and to be easy to correct or dismiss @horvitz1999. The human-AI guidelines of Amershi et al. add "make clear why the system did what it did" and "support efficient dismissal" @amershi2019. Every unsolicited Cadence card therefore opens with a one-line reason ("Stepping in because…"; a card a member asked for opens with "Asked by…"), shows under _Why?_ chat lines that the server checks against its own history, and has _Not now_ next to _Confirm_. Feedback research gives the same advice from another angle: feedback works when it says clearly where the work stands and what the next step is @hattie2007.

=== Bots in group chats need limits

Kim et al. placed a chatbot inside group chat discussions and found that it made them more efficient and made participation more even @kim2020. Toxtli et al. studied a chatbot that manages tasks inside the conversation itself, instead of in a separate tool @toxtli2018. Both works support putting the coordinator where the group already talks. Our reading of CCLT adds the limit: such a bot must speak rarely. We put that limit in code rather than in the prompt after one decision proved unstable when it was left to the model (section 6.3).

=== Agents with a strategy catalogue

The lab's MUCA-Server follows the CoALA view of language agents: a memory, a catalogue of actions and a decision procedure that chooses among them @sumers2024 @lab2026. Cadence keeps this structure: each conversational strategy is a file with a trigger description, explicit cases where it must stay silent, and a cooldown.

#figure(wide(ttable(columns: (1.2fr, 1.6fr, 2fr),
  th[Rule], th[From], th[Where it lives in Cadence],
  [Speaks rarely], [CCLT @kirschner2018 @janssen2020], [At most one unsolicited card every 10 messages and 5 minutes, or 2 messages and 60 seconds when the group named the problem itself; checked in code (section 5.5)],
  [Always says why], [@amershi2019 @hattie2007], [Every unsolicited card opens with a one-line reason; _Why?_ shows chat lines the server checks are real],
  [Proposes, never decides], [@cho2026 @amershi2019], [Confirm gate: only a member's click changes the plan],
  [Easy to silence], [@horvitz1999 @amershi2019], [_Not now_ silences that kind of card on that topic for 30 minutes in every linked channel],
  [No scores on people], [Our choice, after @janssen2020], [Reflection counts messages per channel, never per person; no per-person ranking exists in the data model],
)), caption: [Five design rules and the readings they come from.]) <tab-rules>

== Existing tools

Student groups already coordinate in Discord, Slack, WhatsApp, Teams or Notion, and many plan their work in Asana or Trello. In 2026 several of these tools added AI agents. Listing their features would not tell us much: all of them create tasks, summarise and answer questions. So we compared them on the things a group of peers actually loses track of, and asked of each tool's official documentation, read on 14 December 2026, whether it does them. We did not test the tools hands-on.

#let tool(file, name) = stack(dir: ttb, spacing: 3pt,
  image("../../assets/tools/" + file, height: 10pt),
  text(font: sans, size: 7.2pt, weight: 500, fill: ink, name))
#let none-doc = text(fill: ink3, "No")
#figure(wide({
  set text(size: 7.4pt)
  ttable(columns: (1.75fr, 0.78fr, 0.78fr, 0.86fr, 0.78fr, 0.78fr, 0.78fr, 0.86fr),
  [#v(10pt + 3pt)#th[What the group needs]], tool("cadence.svg", [Cadence]), tool("slack.svg", [Slack \ Slackbot, Lists]), tool("teams.svg", [Microsoft 365 \ Facilitator, Planner]), tool("notion.svg", [Notion \ agents]), tool("asana.svg", [Asana \ AI Teammates]), tool("trello.svg", [Trello \ AI]), tool("asee.svg", [ASEE 2026 Discord agent]),
  [Speaks up in the group chat while members talk, with no trigger a user has to set up], yes, part, part, no, no, no, part,
  [Turns an agreement said in the chat into a task with an owner and a date], yes, part, part, part, no, no, no,
  [Notices in the conversation that one piece of work waits on another, and asks the group], yes, no, no, no, no, no, no,
  [Shows the dependencies between tasks as a picture], yes, no, yes, yes, yes, none-doc, no,
  [Follows the real progress of the work over time and asks the owner before a date slips], yes, part, part, part, part, no, part,
  [Shows the group how it worked each week (what slipped, what closed) without scoring anyone], yes, no, no, no, no, no, no,
  [Every proposal cites the chat lines behind it and changes nothing until a member confirms], yes, part, part, no, part, no, no,
  [One plan and one pending proposal across Discord, Slack and the web], yes, no, no, no, no, no, no,
)}), caption: [What each tool's official documentation says, read on 14 December 2026. _Supported_: the documentation describes it. _Partially_: it exists with a limit, explained in the list below. _No_: the documentation says the tool does not have it. _Not found_: we did not find it in the documentation, which does not prove it is absent. Logos belong to their owners.]) <tab-competitors>

What the table shows is that drawing dependencies is common: Planner, Notion and Asana all draw them on a timeline @planner2026 @notiondeps2026 @asanadeps2026. What none of them does is notice a dependency that a member only mentions in the chat, ask the group about it, and then draw it. That is where Cadence adds something; the drawing itself is not new.

- *Slack* (Slackbot Event-Triggered Tasks, 28 October 2026; Lists). Slackbot "reacts in real time, with your approval" to a trigger a user sets: a message, a reaction, a list update or a new channel; on a reaction it can add an item "with recommended actions and owners", and older Tasks run on a schedule the user picks @slackbot2026. Slack Lists have table and board layouts, with no dependencies or timeline in their help page @slacklists2026.
- *Microsoft 365* (Teams Facilitator, Planner). Facilitator works only in scheduled Teams meetings: it posts the agenda, warns when the meeting runs over and captures tasks that a user accepts to sync to Planner; it needs a Copilot licence @msfacilitator2026. Planner draws dependencies on a timeline in premium plans @planner2026, and the Planner Agent writes status reports with risks and blockers on request and suggests tasks found in email, chat or meetings, each with its source, for the user to approve @planneragent2026. These suggestions are personal: they go to one user, not to the group.
- *Notion.* Custom Agents can start after an AI meeting note and post a recap with decisions and next steps to Slack, or update a project tracker, once a user has set the trigger @notion2026. Dependencies are arrows in the timeline view @notiondeps2026.
- *Asana.* AI Teammates start on an assignment, an \@mention, a rule, a form or a recurring task, and some actions need approval @asanateammates2026. Dependencies are drawn on the timeline @asanadeps2026. Smart Status drafts a status update with blockers when a user clicks "Draft with AI" @asanastatus2026.
- *Trello AI* (30 July 2026). Boards, checklists and due dates generated from what a user types on the board; the only proactive feature, if switched on, blocks calendar time for cards due in the next five days @trello2026. Its help pages state that Trello "doesn't have a built-in task dependency management" @trellodeps2026.
- *Educational AI agent for student teams* (ASEE 2026). A proposed research prototype that monitors a team's Discord chat, summarises it, runs sentiment analysis and checks flagged teams against teamwork dimensions; it emails the instructor when a team seems in trouble. No results are reported yet @ren2026. It is the closest academic work we found, but it reports on the team to an instructor; Cadence talks to the group itself and scores nobody.

== Gaps and research questions

We first wrote these gaps with the team on 20 November and checked them again against the tools' documentation on 14 December:

#wide(grid(columns: (1fr, 1fr), column-gutter: 5mm, row-gutter: 4mm,
  panel(title: [Gap 1. Nobody looks after the group as a whole])[The team agents we found assume someone who sets them up or owns the project, or they work in one meeting. In a group of equals nobody holds that role, so coordinating falls between people and between channels.],
  panel(title: [Gap 2. AI suggestions look like facts])[In a shared chat, a suggestion can be mistaken for a decision. Of the tools in @tab-competitors, only Slackbot and the Planner Agent ask before acting, and none shows the chat lines a proposal comes from.],
  panel(title: [Gap 3. Bots ask too often, or never])[An assistant that waits for a trigger misses what nobody noticed; one that comments on everything adds to the cost it should reduce.],
  panel(title: [Gap 4. Work agreed in the chat is not followed up])[Planners draw dependencies and dates once someone enters them; meeting assistants see the group only during a meeting. Nobody turns what the group says into owners, dates and dependencies and then follows them up to their dates.],
))

#v(3mm)
#panel(fill: iris-bg, title: [Research questions])[
  *RQ1* (gaps 1, 3 and 4). Compared with the same web space without proactive cards, do groups with Cadence leave fewer agreed tasks without an owner or a date, and what share of its cards do they turn down or silence? \
  *RQ2* (gap 2). Which parts of a card (the reason line, the _Why?_ lines, _Confirm_ and _Not now_) let members tell a proposal from a decision and still feel in charge?
]

Chapter 6 reports what we checked so far; the study of section 6.6, with real groups over a real project, is the next step for both questions.
