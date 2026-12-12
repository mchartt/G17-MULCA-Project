#import "../theme.typ": *

#chapter("State of the art", lede: [What the literature says about coordinating a peer group, what existing tools already do, and the gaps Cadence is built for.])

== What the literature tells a coordinator

We read the course material on collaborative learning and a few papers on mixed-initiative interfaces and chatbots in groups. Each reading became a design rule; the findings are the authors', the rules are ours.

=== Coordination is a cost, and so is the coordinator

Collaborative cognitive load theory (CCLT) extends cognitive load theory from one learner to a group @kirschnerpaas2009 @kirschner2018. A group gains a _collective working memory_: no member has to hold the whole project in mind. But it also pays _transaction costs_, "the burden placed on individuals' working memory capacity when communicating and coordinating collaborative activities" @janssen2020. Group work pays off only when the gain is larger than the cost.

#keyidea[Cadence should lower the cost of coordinating, and remember that every message it sends is a cost too. So it speaks rarely.]

This is why Cadence does not comment on every message, why a card carries one request only, and why the most frequent decision of the judge model is silence. Janssen and Kirschner also point to group awareness tools as one way to reduce these costs, for example by making the distribution of participation visible @janssen2020. We took the idea of making the state of the work visible, not the idea of showing who participates more: in a group of peers, per-person indicators can easily turn into a ranking.

=== Regulation belongs to the group

Research on self-regulated learning describes how learners plan, monitor and adjust their work; in groups this becomes co-regulation and socially shared regulation, where the group regulates itself together @jarvela2013 @panadero2017. Cho and Merkebu reinterpret these ideas for learning with AI and describe three modes of engagement: the learner as _director_ of the AI, as _scaffolder_, and the learner and the AI as _partners_ @cho2026. Their central concern is that learners "maintain human agency and accountability" when the other party is an AI.

Cadence sits in the partner mode for the group: it prompts the group to plan, monitor and adjust, but it never does the regulating for them. The confirm gate is the concrete form of this: the group stays accountable for every change in its own plan.

=== Mixed initiative: act when it is worth the interruption

Horvitz's principles of mixed-initiative interfaces ask an agent to weigh the value of acting against the cost of interrupting, to make its uncertainty visible, and to be easy to correct or dismiss @horvitz1999. The human-AI guidelines of Amershi et al. add "make clear why the system did what it did" and "support efficient dismissal" @amershi2019. Every Cadence card therefore opens with "Stepping in because…", shows the chat lines behind it under _Why?_, and has _Not now_ next to _Confirm_. Feedback research gives the same advice from another angle: feedback works when it says clearly where the work stands and what the next step is @hattie2007.

=== Bots in group chats need limits

Kim et al. placed a chatbot inside group chat discussions and found that it made them more efficient and made participation more even @kim2020. Toxtli et al. studied a chatbot that manages tasks inside the conversation itself, instead of in a separate tool @toxtli2018. Both works support putting the coordinator where the group already talks. Our reading of CCLT adds the limit: such a bot must speak rarely, and that limit is safer in code than in a prompt.

=== Agents with a strategy catalogue

The lab's MUCA-Server follows the CoALA view of language agents: a memory, a catalogue of actions and a decision procedure that chooses among them @sumers2024 @lab2026. Cadence keeps this structure: each conversational strategy is a file with a trigger description, explicit cases where it must stay silent, and a cooldown. Before writing code we also played out conversations by hand, Wizard-of-Oz style, to find the limits of each strategy early @dahlback1993.

#figure(wide(ttable(columns: (1.2fr, 1.6fr, 2fr),
  th[Rule], th[From], th[Where it lives in Cadence],
  [Speaks rarely], [CCLT @kirschner2018 @janssen2020], [A minimum gap between unsolicited cards, checked in code (section 5.5)],
  [Always says why], [@amershi2019 @hattie2007], [Every card opens with "Stepping in because…"; _Why?_ shows the exact chat lines],
  [Proposes, never decides], [@horvitz1999 @cho2026], [Confirm gate: only a member's click changes the plan],
  [Easy to silence], [@horvitz1999 @amershi2019], [_Not now_ silences that kind of card on that topic for 30 minutes in every linked channel],
  [No scores on people], [Shared regulation @jarvela2013 @panadero2017], [Reflection shows group facts only; no per-person ranking exists in the data model],
)), caption: [Five design rules and the readings they come from.]) <tab-rules>

== Existing tools

Student groups already coordinate in Discord, Slack, WhatsApp, Teams or Notion, and many plan their work in Asana or Trello. In 2026 several of these tools added AI agents, so we checked what they actually do, from their official pages, on 10 December 2026. We did not test them hands-on; the table records what their documentation says.

#let tool(file, name) = stack(dir: ttb, spacing: 3pt,
  image("../../assets/tools/" + file, height: 10pt),
  text(font: sans, size: 7.2pt, weight: 500, fill: ink, name))
#figure(wide({
  set text(size: 7.6pt)
  ttable(columns: (1.55fr, 0.8fr, 0.8fr, 0.8fr, 0.8fr, 0.8fr, 0.8fr, 0.85fr),
  [#v(10pt + 3pt)#th[Capability]], tool("cadence.png", [Cadence]), tool("slack.svg", [Slackbot]), tool("teams.svg", [Teams Facilitator]), tool("notion.svg", [Notion agents]), tool("asana.svg", [Asana AI Teammates]), tool("trello.svg", [Trello AI]), tool("asee.svg", [ASEE 2026 Discord agent]),
  [Steps in from ordinary chat without a trigger set up by a user], yes, part, part, no, no, no, part,
  [Works in Discord, Slack and web with one shared plan], yes, no, no, no, no, no, no,
  [Every change waits for a member's click], yes, part, no, no, part, no, no,
  [Shows the chat lines behind a suggestion], yes, no, no, no, no, no, no,
  [Designed for peer groups: no manager, no instructor reports], yes, no, no, no, no, no, no,
)}), caption: [Capabilities documented by each tool, checked 10 Dec 2026. _Supported_: the documentation describes it. _Partially_: it exists with a limit (Slackbot acts on triggers a user configures and can ask before acting; Facilitator acts only inside Teams meetings; Asana's agents show their steps and take feedback from the team, but inside Asana projects; the ASEE agent monitors the chat but reports to the instructor instead of speaking in it). _Not found_: we did not find it in the documentation, which does not prove it is absent. Logos belong to their owners.]) <tab-competitors>

- *Slackbot, Event-Triggered Tasks* (28 October 2026). Slackbot reacts to triggers that a user sets, such as a new message or a reaction, and can add action items "with recommended actions and owners"; the user chooses whether it asks first or acts directly @slackbot2026.
- *Microsoft Teams Facilitator.* It works inside Teams meetings: live notes, captured tasks synced to Planner, decisions and open questions. It requires a Copilot licence. Proactive answers to knowledge gaps in meetings are announced for February 2027 @msfacilitator2026.
- *Notion Custom Agents* (31 July 2026) run after an AI meeting note and can post a recap with decisions and next steps to Slack @notion2026.
- *Asana AI Teammates* (beta in 2026, Spring release of 20 May 2026). Agents that "operate within Asana's work management platform": they turn briefs into plans, flag bottlenecks and route work. They "show their step-by-step approach, take feedback from the team, and iterate", but they live in Asana projects, not in the group chat @asana2026.
- *Trello AI* (30 July 2026). Seven features for paid plans: boards and checklists generated from a goal, merged cards, due dates read from card titles, suggested focus time. All of them start from a user action on the board; none reads the group's conversation @trello2026.
- *Educational AI agent for student teams* (ASEE 2026). A proposed research prototype that monitors a team's Discord chat, summarises its discussions, runs sentiment analysis and checks flagged teams against teamwork dimensions; it plans feedback for both students and instructors, and emails the instructor when a team seems in trouble. No results are reported yet @ren2026. It is the closest academic work we found. Its focus is assessing the team, with the instructor in the loop; Cadence stays inside the group, proposes concrete coordination steps, and scores nobody.

== Gaps and research questions

The comparison leaves four gaps, which we formulated with the team on 20 November and re-checked for this document:

#wide(grid(columns: (1fr, 1fr), column-gutter: 5mm, row-gutter: 4mm,
  panel(title: [Gap 1. Nobody looks after the group as a whole])[Assistants help one person or one meeting. In a group with no leader, the coordinating falls through the cracks between people and between channels.],
  panel(title: [Gap 2. AI suggestions look like facts])[In a shared chat, a suggestion can be mistaken for a decision. Few tools mark clearly what is proposed and what is agreed.],
  panel(title: [Gap 3. Bots ask too often, or never])[An assistant that waits for a trigger misses what nobody noticed; one that comments on everything adds to the cost it should reduce.],
  panel(title: [Gap 4. A suggestion gets lost when the chat moves on])[No tool we checked keeps one waiting suggestion in several channels, so that a click anywhere settles it everywhere.],
))

#v(3mm)
#panel(fill: iris-bg, title: [Research questions])[
  *RQ1* (gaps 1 and 3). Can an assistant that only proposes help a peer group notice and fix coordination problems earlier, without getting in the way? \
  *RQ2* (gaps 2 and 4). How should a proposal look so that members understand why it appeared and still feel in charge?
]

Chapter 6 reports what we could check so far. Neither question is answered yet: both need a study with real groups over a real project.
