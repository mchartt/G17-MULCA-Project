#import "../theme.typ": *

#chapter("Requirements", lede: [Needs of a peer group without a leader, and the rule or card in Cadence that answers each one.])

== The problem in one evening

Three classmates prepare a twenty-minute oral presentation on a small research topic: a slide deck, a one-page handout and a short live demo, then questions from the examiners. Nobody is the leader. In the group chat they agree that the theory slide needs two or three solid sources, and the conversation moves on to fonts. Three days later each of them thinks someone else is collecting the sources. On the same evening Giulia books the room for the full rehearsal on Wednesday; the slides are due the day before, and nobody asks what happens to the rehearsal if they slip. And the choice between Google Slides and Keynote, settled last week, is argued again.

#sidenote[The scenario is fictional. The same three patterns happened in our own AUI group: a user-test questionnaire nobody took, documentation that waited on wireframes, and "Figma or Framer" discussed again and again.]

Nothing in this story is a lack of skill. Among peers, the coordinating work has no owner: who does what, what waits on what, which choices are closed. Kirschner et al. call this the _transaction cost_ of collaboration, the overhead of "setting up, enforcing, and maintaining the reciprocal obligations" that keep a team together @kirschner2018.

== Stakeholders

- *Primary end users: the students of one project group.* Three to five peers from the same course, often with different backgrounds (in our case three engineers and a product designer). Nobody has authority over the others. The project is graded and its dates are fixed.
- *Secondary stakeholders: the professor and the tutors.* They set the assignment, the dates and the grade. They do not see the chat, and Cadence never reports on individuals. Chapter 3 explains why.
- *External system: Azure OpenAI.* The model provider receives the last 20 chat messages with the instructions, the plan, and the files and photos a member shares. Its data policy limits what Cadence may send. A question for the web carries no name, contact or passage of the project.

== UNG model

@fig-ung uses the UNG notation of Lesson 2. Needs are properties of the students, goals properties of Cadence.

#figure(wide(image("../../diagrams/v2/ung.svg", width: 100%)),
  caption: [UNG model of Cadence: the needs of the students and the goals of the agent that answers them.]) <fig-ung>

Two needs shaped Cadence more than the others. *N3*, _find out early if my part waits for someone else's_, is invisible by definition: the person who is blocked may not know it yet, so a tool that waits to be asked cannot help. *N7*, _get help without being told what to do_, sets the tone of everything Cadence says and is the reason for the confirm gate.

== Context and constraints

*Context.* Members read the chat at different times, often days apart, which is why Cadence offers a catch-up "since your last catch-up". They write in Italian and English, and Cadence answers in the language of the message. A project lasts three to eight weeks, with rushes before each deadline.

*Constraints.* Course dates are fixed, so the model is told never to propose moving a deadline; when a date is at risk it proposes to change the scope or the order of work, and only a member can change a milestone. The budget is that of Azure for Students credits: the spacing rules run before a card is written, so a vetoed card costs no draft. Cadence is built on the lab's MUCA-Server and MULCA and must not break the lab's behaviour or its voice path @lab2026. The free hosting sleeps after fifteen minutes and loses its files on restart. Every change needs a member's click, and no score or ranking of people is ever computed.

== Use cases

#wide(ttable(columns: (0.5fr, 2.1fr, 3fr),
  th[ID], th[Use case], th[What happens],
  [UC1], [Create or join a space], [Join with an invite link or a room code; the profile (skills, weekly hours) is what UC4 uses to suggest owners],
  [UC2], [Turn the assignment into a charter], [A member pastes the brief; Cadence drafts goal, deliverables and milestones; a member confirms],
  [UC3], [Plan the work together], [After the charter Cadence asks once how the group wants to plan; the answers become one card],
  [UC4], [Split the tasks], [Members list the tasks; Cadence suggests owners from the profiles],
  [UC5], [Owner and date for an agreed action (CS5)], [Cadence notices an agreed action with no owner or no date and proposes both],
  [UC6], [Blocker or hidden dependency (CS7)], [Cadence notices that a dated piece of work needs something not ready and asks whether it really waits; an inferred link is recorded only after a click],
  [UC7], [Close an open decision (CS3) or keep a closed one (K3)], [Options with the reasons members gave; the choice and its reason go to the log],
  [UC8], [Hand a small job to one person (CS2)], [Several members discuss a task one person could do; one presses _I'll take it_],
  [UC9], [Ask Cadence directly], [Questions about the plan, "why did we decide X?", catch-up after time away],
  [UC10], [Work from Discord or Slack], [A channel is linked to the space; the same plan and cards appear in every linked channel],
  [UC11], [Look back as a group], [Weekly reflection with group-level facts, no individual scores],
  [UC12], [Share a file or a photo], [Cadence reads the notes or the whiteboard and proposes what changes in the plan; the file goes to the Library],
  [UC13], [Get a public fact (CS8)], [A member asks, or nobody in the chat knows it: Cadence searches the web and answers with its sources],
))

== From need to capability

#wide(ttable(columns: (1fr, 1.5fr, 1.9fr, 1.9fr),
  th[Need], th[Goal], th[UX decision], th[Capability in the code],
  [N1 same idea of the assignment], [G1 charter the group confirms], [Paste the brief once; the charter card shows goal, deliverables, milestones], [charter proposal and applier, brief dialog],
  [N2, N6 who does what, by when; share the organising], [G2 propose owners and dates], [Card with suggested owner from profiles; _I'll take it_ for anyone], [CS5 strategy, `plan` card, profile skills and hours],
  [N3 see waits early], [G3 warn about dependencies in time], [A question, not an alarm: "Does the rehearsal need the final slides?"; up to three ways forward], [CS7: _blocked_ when a member says so, _possible_ when inferred and to be confirmed; no card when the writer finds no dependency],
  [N4 decide once, remember why], [G4 close choices, keep the reason], [Options with the members' own arguments; _Keep_ or _Reopen_ when a choice returns], [CS3, K3, decision log, `/why`],
  [N5, N8 keep up; see how we work], [G5 catch-up and reflection], [Catch up since your last catch-up; reflection with group facts only], [catch-up, reflection page],
  [N7 help without orders], [G6 nothing changes without a click], [Dashed card until confirmed; _Why?_ shows the evidence], [confirm gate: first valid click wins, one transaction],
  [N6, N7 share the organising, no boss], [G7 speak only when it helps], [Unsolicited cards spaced in code: 60 seconds for a blocker, 2 minutes for an owner or a decision, 5 minutes for the others; _Not now_], [rules R1–R15 in code, never left to the model],
))
