#import "../theme.typ": *

#chapter("Requirements", lede: [Who Cadence is for, what they need, and what Cadence promises in return, written with the UNG model of the course.])

== The problem in one evening

Four classmates prepare a twenty-minute oral presentation on a small research topic: a slide deck, a one-page handout and a short live demo, then questions from the examiners. Nobody is the leader. In the group chat they agree that the theory slide needs two or three solid sources, and the conversation moves on to fonts. Three days later each of them thinks someone else is collecting the sources. On the same evening Giulia books the room for the full rehearsal on Wednesday, but the slides are due the day before and nobody asks whether the rehearsal can work on a draft. And the choice between Google Slides and Keynote comes back for the third time.

#sidenote[The scenario is illustrative. The same three patterns happened in our own AUI group: a user-test questionnaire nobody took, documentation that waited on wireframes, and "Figma or Framer" discussed again and again (FigJam, section 01).]

Nothing in this story is a lack of skill. Among peers, the coordinating work has no owner: who does what, what waits on what, which choices are closed. Kirschner et al. call this the _transaction cost_ of collaboration, the overhead of "setting up, enforcing, and maintaining the reciprocal obligations" that keep a team together @kirschner2018. When the cost is high, the group spends its working memory on organising instead of on the task @janssen2020. The rest of this chapter turns the observation into stakeholders, needs and goals.

== Stakeholders

- *Primary end users: the students of one project group.* Three to five peers from the same course, often with different backgrounds (in our case three engineers and a product designer). Nobody has authority over the others. The project is graded and its dates are fixed.
- *Secondary stakeholders: the professor and the tutors.* They set the assignment, the dates and the grade. They do not see the chat, and Cadence never reports on individuals. This is a design choice, not a missing feature (chapter 3 explains why).
- *External system: Azure OpenAI.* The model provider receives chat excerpts with the instructions. Its data policy is a privacy constraint on what Cadence may send.

== UNG model

@fig-ung follows the notation of the course (Lesson 2): the stakeholder _has_ a general need, which decomposes into sub-needs; each goal of the system _satisfies_ one or more needs; context and constraints frame the goals. Needs are written as properties of the students, goals as properties of Cadence.

#figure(wide(image("../../diagrams/v2/ung.svg", width: 100%)),
  caption: [UNG model of Cadence. Needs and goals are ordered so that no two links cross. Content from the FigJam board, section 01, checked against the code on 24 Nov 2026.]) <fig-ung>

Two needs shaped Cadence more than the others. *N3*, _find out early if my part waits for someone else's_, is invisible by definition: the person who is blocked may not know it yet, so a tool that waits to be asked cannot help. *N7*, _get help without being told what to do_, sets the tone of everything Cadence says and is the reason for the confirm gate.

== Context and constraints

*Context.* The needs appear in the group chat, on laptops and phones, mostly from home. Members are classmates with the same say and different jargons, and they read the chat at different times. A project lasts three to eight weeks, mostly in the evenings, with rushes before each deadline.

*Constraints.* Course dates are fixed, so Cadence never moves a milestone; when a date is at risk it proposes to change the scope or the order of work instead. The team is small and runs on Azure for Students credits, so every model call has to earn its place. Cadence is built on the lab's MUCA-Server and MULCA and must not break the lab's behaviour or its voice path @lab2026. The free hosting sleeps after fifteen minutes and loses its files on restart. Every change needs a member's click, and no score or ranking of people is ever computed.

== Use cases

#wide(ttable(columns: (0.5fr, 2.1fr, 3fr),
  th[ID], th[Use case], th[What happens],
  [UC1], [Create or join a space], [Account with data notice, space, invite link or room code, short profile],
  [UC2], [Turn the assignment into a charter], [A member pastes the brief; Cadence drafts goal, deliverables and milestones; a member confirms],
  [UC3], [Plan the work together], [After the charter Cadence asks once how the group wants to plan; the answers become one card],
  [UC4], [Split the tasks], [Members list the tasks; Cadence suggests owners from the profiles],
  [UC5], [Owner and date for an agreed action (CS5)], [Cadence notices an agreed action with no owner or no date and proposes both],
  [UC6], [Blocker or hidden dependency (CS7)], [Cadence notices that a dated piece of work needs something not ready],
  [UC7], [Close an open decision (CS3) or keep a closed one (K3)], [Options with the reasons members gave; the choice and its reason go to the log],
  [UC8], [Hand a small job to one person (CS2)], [Several members discuss a task one person could do; one presses _I'll take it_],
  [UC9], [Ask Cadence directly], [Questions about the plan, "why did we decide X?", catch-up after time away],
  [UC10], [Work from Discord or Slack], [A channel is linked to the space; the same plan and cards appear in every linked channel],
  [UC11], [Look back as a group], [Weekly reflection with group-level facts, no individual scores],
))

== From need to capability

The traceability table below links each stakeholder need to the goal that answers it, the UX decision that makes the goal visible, and the capability in the code.

#wide(ttable(columns: (1fr, 1.5fr, 1.9fr, 1.9fr),
  th[Need], th[Goal], th[UX decision], th[Capability in the code],
  [N1 same idea of the assignment], [G1 charter the group confirms], [Paste the brief once; the charter card shows goal, deliverables, milestones], [charter proposal and applier, brief dialog],
  [N2, N6 who does what, by when; share the organising], [G2 propose owners and dates], [Card with suggested owner from profiles; _I'll take it_ for anyone], [CS5 strategy, `plan` card, profile skills and hours],
  [N3 see waits early], [G3 warn about dependencies in time], [A question, not an alarm: "Does the rehearsal need the final slides?"; two ways forward], [CS7 with certainty _blocked_, _possible_, _none_],
  [N4 decide once, remember why], [G4 close choices, keep the reason], [Options with the members' own arguments; _Keep_ or _Reopen_ when a choice returns], [CS3, K3, decision log, `/why`],
  [N5, N8 keep up; see how we work], [G5 catch-up and reflection], [Catch up from the last visit; reflection with group facts only], [catch-up, reflection page],
  [N7 help without orders], [G6 nothing changes without a click], [Dashed card until confirmed; _Why?_ shows the evidence], [confirm gate: first valid click wins, one transaction],
  [N6, N7 share the organising, no boss], [G7 speak only when it helps], [Unsolicited cards spaced in code: 2 messages and 60 seconds for owner, decision and blocker cards, 10 messages and 5 minutes for the others; _Not now_], [rules R1–R12 in code, never left to the model],
))
