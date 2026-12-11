#import "theme.typ": *
#import "setup.typ": book
#import "cover.typ": cover
#show: book

#let shot(path, width: 100%) = block(radius: 8pt, clip: true, stroke: 0.6pt + line-c, width: width,
  image("../assets/screenshots/final/" + path, width: 100%))

#cover(
  members: (
    ("Matteo Cesandri", "EIT Digital, Data Science", "email to be added"),
    ("Francesco Orlando", "Product designer", "email to be added"),
    ("Matias Chialva", "Computer Science and Engineering", "email to be added"),
    ("Gabriele Nicolò", "Computer Science and Engineering", "email to be added"),
  ),
  abstract: [In a student project group nobody is the manager, so coordination slips through the gaps: a task is agreed and nobody takes it, one part waits on another and nobody notices, the same choice is argued twice. Cadence is a conversational coordinator that lives in the chat the group already uses, its own web app, Discord or Slack, and listens. When it notices one of these gaps it steps in on its own with a short card: why it is speaking, the messages it relies on, and one proposal. Nothing is saved until a member clicks. Members can also ask it directly for a plan, a catch-up or the reason behind a past decision. We built Cadence on the lab's MUCA-Server and MULCA, derived its rules from collaborative cognitive load theory and shared regulation of learning, and tested it with automated suites and real-model corpora. A study with real groups is still to be done.],
)

#pagebreak(to: "odd")
#running.update("Contents")
#page(header: none, footer: none)[
  #text(font: display, size: 34pt, weight: 400, fill: night)[Contents]
  #v(8mm)
  #show outline.entry.where(level: 1): it => {
    v(5pt)
    link(it.element.location(), grid(columns: (10mm, 1fr, auto), align: (left, left, right),
      text(font: display, size: 14pt, fill: act, if it.element.numbering != none { str(counter(heading).at(it.element.location()).first()) } ),
      text(font: sans, size: 10.5pt, weight: 600, fill: ink, it.element.body),
      text(font: sans, size: 9pt, fill: ink3, it.page())))
  }
  #show outline.entry.where(level: 2): it => link(it.element.location(),
    pad(left: 10mm, grid(columns: (1fr, auto), text(font: sans, size: 8.6pt, fill: ink2, it.element.body), text(font: sans, size: 8pt, fill: ink3, it.page()))))
  #outline(title: none, depth: 2)
]

// ===================== requirements spread =====================
#chapter("Requirements", lede: [Who Cadence is for, what they need, and what Cadence promises in return, written with the UNG model from the course.])

== The problem in one evening

Four classmates have to give a twenty-minute oral presentation on a small research topic, with slides, a one-page handout and a short live demo. Nobody is the leader. In the group chat they agree that the theory slide needs two or three solid sources, and the conversation moves on to fonts. Three days later each of them thinks someone else is collecting the sources.

#sidenote[This scenario is illustrative. The same pattern appeared in our own AUI group, where a user-test questionnaire was agreed and nobody took it (FigJam, section 01).]

Nothing here is a lack of skill. Among peers, the coordinating work has no owner: who does what, what waits on what, which choices are closed. Research on collaborative learning calls this the _transaction cost_ of working together: effort spent on coordinating instead of on the task @kirschner2018. The rest of this chapter turns this observation into stakeholders, needs and goals.

== Stakeholders, needs and goals

The *primary end users* are the students of one project group: three to five peers from the same course, with different backgrounds, and a graded project with fixed dates. The *professor and tutors* are secondary stakeholders: they set the assignment and the dates, but they never see the chat, and Cadence never reports on people. The model provider, *Azure OpenAI*, is an external system that receives chat excerpts and therefore shapes the privacy constraints.

#figure(wide(image("../diagrams/rendered/ung.svg", width: 100%)),
  caption: [UNG model of Cadence. Needs are properties of the students, goals are properties of the system. Every goal satisfies at least one need; needs and goals are ordered so that no two links cross. Source: FigJam board, section 01, checked against the code on 24 Nov 2026.]) <fig-ung>

Two needs shaped Cadence more than the others. N3, _find out early if my part waits for someone else's_, is invisible by definition: the person who is blocked may not know it yet. N7, _get help without being told what to do_, sets the tone of everything Cadence says. Tutors described proactivity and progress tracking as "two of the most important things" in the meeting of 18 November; the same meeting warned that an interface that looks like a task board invites comparison with Trello, a comparison Cadence loses.

#sidenote[Tutor statements are quoted from the Notion meeting notes of 18 and 25 Nov 2026. Our own interpretations are marked as such.]

#keyidea[Cadence listens to the chat and speaks first, but it never acts alone: every change waits for a member's click.]

// ===================== scenario spread =====================
#chapter("Solution: UX design", lede: [How a group meets Cadence, what it sees when Cadence steps in, and what stays in the group's hands.])

#figure(wide(image("../assets/devices/out/duo-cs5.png", width: 100%)),
  caption: [Cadence on a laptop and a phone, with screens captured from the current build. Left: Cadence steps in because a task was agreed and nobody took it. Right: the same chat on a phone, after Luca pressed _Not now_ on a delegation card.]) <fig-devices>

== Scenario: the sources nobody took

The screens in this section were captured on 10 December 2026 from the current build of the web app (`gitlab-dev`, commit `a8c2981`). To make the run repeatable, the model was replaced by scripted answers; the cards, rules, buttons and saved state are the real code. The live behaviour with the real models is reported in chapter 10.

#grid(columns: (1fr, 1fr), column-gutter: 7mm, row-gutter: 3mm,
  [
    #set par(first-line-indent: 0pt)
    #chat("Luca", m2)[For the theory slide we need two or three solid sources]
    #chat("Giulia", m3)[Agreed, the examiners always ask where the claims come from]
    #chat("Luca", m2)[Ok so that part is agreed, but nobody has taken it yet]
    #v(4pt)
    #small[Nobody calls Cadence. The intervention judge reads the turn, picks the strategy _owner and date_, and the server checks its rules before any card is drafted: enough messages since the last card, no card right after Cadence spoke, no open card about the same topic.]
  ],
  shot("17-cs5-why-crop.png"),
)

#figure(wide(grid(columns: (1fr, 1fr), column-gutter: 5mm,
    shot("18-cs5-confirmed-crop.png"), shot("19b-cs7-crop.png"))),
  caption: [Left: after Sara clicks _Confirm_, the dashed proposal becomes a solid record, with who confirmed it. Right: a possible dependency between the rehearsal and the slides, phrased as a question with two ways forward. Nothing changes by itself.]) <fig-cards>

The card always opens with "Stepping in because…" and one reason. _Why?_ shows the exact chat lines the server copied as evidence, so a member can check that Cadence did not invent the problem. _Not now_ silences that topic for thirty minutes. These details come from the literature on mixed-initiative interfaces: make the agent's uncertainty visible and make it cheap to dismiss @horvitz1999 @amershi2019.

// ===================== architecture spread =====================
#chapter("Solution: implementation", lede: [What runs where, and the one rule the architecture enforces: the model proposes, the server applies only after a valid click.])

== Implementation architecture

Cadence extends the lab's code instead of replacing it. MULCA connects the channels; MUCA-Server keeps one conversation per channel and adds the coordinator around it. When the coordinator switch is off, the lab's behaviour is unchanged, and a test checks it.

#figure(wide(image("../diagrams/rendered/architecture.svg", width: 92%)),
  caption: [Implementation architecture on `gitlab-dev` (project `a8c2981`, server `dddf64a`). Solid arrows carry chat turns and cards; dashed arrows are model calls. The card that leaves the confirm gate is sent back to every linked channel (not drawn).]) <fig-arch>

Two models share the work. A fast Realtime model acts as the *judge*: on each turn it picks one strategy or stays silent. A second model *writes* the card under a strict JSON schema; the server validates it, retries once, and otherwise stays silent. The writer never touches the database. Only the confirm gate does, in one transaction, after checking that the click comes from a member and that the card is still pending.

// ===================== data / comparison spread =====================
#chapter("Empirical evaluation", lede: [What we measured with the real models, what we did not, and why the numbers below are not a user study.])

== Dependency cards before and after one prompt change

On 27 November we rewrote the instructions of the dependency strategy (story CS7-W1). We ran a corpus of 26 conversations, written and labelled before any run, against the real writer model on Azure, before and after the change.



#figure(wide(image("../evaluation/charts/cs7_w1.svg", width: 100%)),
  caption: [Dev set, two runs per version. Both versions found all 22 positive cases. The change removed three of four false cards, all invalid answers, and halved the time to draft a card. The holdout set did not separate the versions (no false cards on either), so the gain is not shown to generalise.]) <fig-cs7>

#sidenote[Model `gpt-6.1-sol-2026-09-29`. Dev set: 16 cases × 2 runs; holdout: 10 cases written in other domains and never used to tune the prompt. Source: server `docs/coordinator/CONVERSATION_EVAL.md`.]

== Where Cadence stands among existing tools

#wide(ttable(columns: (1.25fr, 1fr, 1fr, 1fr, 1fr),
  th[Capability, checked 10 Dec 2026], th[Cadence], th[Slackbot], th[Teams Facilitator], th[Notion agents],
  [Steps in from ordinary chat, no trigger set up by a user], yes, part, part, no,
  [Same plan and cards on Discord, Slack and web], yes, no, no, no,
  [Every change waits for a member's click], yes, part, no, no,
  [Shows the chat lines behind a suggestion], yes, no, no, no,
  [Made for peer groups, no licence or admin], yes, no, no, no,
))
#small[Slackbot: Event-Triggered Tasks, 28 Oct 2026, triggers configured by a user, can ask before acting. Teams Facilitator: meetings only, Copilot licence, support page updated 7 Dec 2026. Notion: Custom Agents triggered by meeting notes, release of 31 Jul 2026. Full sources in chapter 7.]

#chapter("Bibliography", numbered: false)
#bibliography("refs.bib", style: "association-for-computing-machinery", title: none)
