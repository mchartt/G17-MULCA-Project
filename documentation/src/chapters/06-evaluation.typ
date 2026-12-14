#import "../theme.typ": *

#let chart(path, width: 100%) = image("../../evaluation/charts/v2/" + path, width: width)

#chapter("Empirical evaluation", lede: [What we measured, on which code and with which models, and what comes next.])

== Three questions, three kinds of evidence

+ *Does the code do what we designed?* The rules, the cards, the confirm gate and the channels are checked by automated tests, with the model replaced by scripted answers so that every run is the same.
+ *Does the real model step in at the right moment, and stay silent otherwise?* We wrote small corpora of group conversations, labelled them before running anything, and ran them against the real Azure models. These runs need the Azure keys, which this document's build machine does not hold, so they were not repeated on 14 December; their figures are those logged at the time.
+ *Does it work in a real conversation?* The four of us used Cadence as a group on Discord, voice call included, and four friends used it for two weeks (section 6.5). A longer study over a whole project follows the protocol in section 6.6.

Each figure below gives its date. The automated tests were run again for this document on 14 December 2026, on project commit `2352c9b` of `gitlab-dev` with its copy of MUCA-Server, under Python 3.11 and Node 22 (the versions of the CI and of the deployment). The model corpora and the live runs are those logged during development in the server's evaluation log (`docs/coordinator/CONVERSATION_EVAL.md`), with the code version of each run. We report failures next to successes.

== Automated tests

#wide(ttable(columns: (1.3fr, 1.6fr, 0.7fr, 0.7fr, 3.2fr),
  th[Suite], th[What it covers], th[Passed], th[Failed], th[Notes],
  [Server (pytest)], [lab code and the coordinator: rules R1–R12, writer validation, proposals, appliers, opener, check-in, switch off], [874], [1], [the failure is a lab test of the voice assistant (`test_agents.py`); see @tab-failures],
  [Channels (pytest)], [web adapter, Discord client, Slack hub, linking, mirror, 38 cross-channel scenario tests], [470], [0], [1 skipped: it needs the chat log that only the real policy keeps. C08, which failed on 10 December because its scripted card had a fixed date that had passed, passes since `90de4fd`],
  [Web app (Vitest)], [29 files: components, cards, pages, safe text rendering], [179], [0], [],
  [Browser (Playwright)], [full flows on the offline stack: create, join, charter, plan, cards, decisions, accessibility of the chat], [11], [6], [run twice, the second time one test at a time: the same 6 failed both times, so the cause is not timing; see @tab-failures],
  [Accessibility (axe)], [WCAG 2.1 A and AA rules on the screens of the four axe scripts], [24 screens], [0], [two scripts stopped early on a button that was renamed, so the console with a card and the catch-up were not scanned by them; the browser suite scanned the chat and found two contrast failures (@tab-failures)],
))

In total 1,523 unit and integration tests pass and 1 fails. Cards on Discord and Slack also work in the team's own servers (chapter 4).

=== What the failures are

On 10 December we wrote that five browser timeouts were probably due to timing in our container. Running the suite again, the second time with one test at a time, showed a different cause: the failures repeat exactly. For each one we read the test, the code and the commit that changed the behaviour it checks.

#figure(wide(ttable(columns: (1.35fr, 2.6fr, 0.9fr),
  th[Failing test], th[What happens, and why], th[Kind],
  [Server: the assistant takes a turn once the client plays it], [The test yields to the event loop once and then expects the voice assistant to be answering. Taking the turn now needs a few more steps (telling the observers, checking that nobody else is speaking), so one tick is not enough. With ten ticks the same test passes; the voice behaviour itself is unchanged.], [Test],
  [Browser: CS3 decision card (`proactive.spec`), and the decision steps of `plan.spec` and `stress.spec`], [Each test writes one message from one member, "Think-aloud or SUS?", and waits for a decision card. Since 24 November the server posts a decision card only when at least two members discussed the options and two options have a reason (`proactive_writer.py`, after the live test of 23 November where a card came on the bare question). The rule is right; the three tests predate it.], [Test written before a rule],
  [Browser: two members, kickoff card (`space.spec`)], [The test expects the charter card to open with "Stepping in because". A card a member asked for now opens with "Asked by …", so that an unsolicited card and a requested one read differently.], [Test written before a wording change],
  [Browser: first steps (`first-steps.spec`)], [The test switches Cadence to Italian and then looks for the English buttons of the charter card. Since 22 November cards follow the group's language, so the button reads _Conferma_.], [Test written before a wording change],
  [Browser: Cadence thinking, with axe (`thinking.spec`)], [Axe finds two colours in the chat below the 4.5:1 contrast ratio of WCAG 2.1 AA: the "You" label above a member's own message (3.74:1, grey on light violet) and the \@mention highlight (4.29:1). The four axe scripts did not catch them because none of their screens shows a member's own message.], [Accessibility defect],
)), caption: [The seven failing tests of 14 December 2026 and their causes. Five browser tests check behaviour that the team changed on purpose after writing them; one server test waits too little; one browser test found a real contrast defect.]) <tab-failures>

None of the failures is in the coordinator's rules or in the confirm gate. Two things explain how the browser suite fell behind: it is not part of the CI, which runs the web app and channel suites on every change, and it needs the offline stack and a browser, so it was run by hand. The next steps are to update the five tests to the new rules, darken the two colours, and add the browser suite to the CI.

Two properties are tested directly because they are the core promise to the group. No state changes without a member's click: every applier runs only inside the confirm gate, and tests click on cards that are no longer valid, use the wrong button, confirm an owner who left the group, or click twice at once. And with `MUCA_COORDINATOR_ENABLED` off, the server behaves like the lab's original.

== Does the real model step in at the right time?

Tests with a scripted model check the path, not the judgement. For the judgement we built corpora of short group conversations, in Italian and English, each with the expected behaviour written down before the run: a card of a given kind with the right people and tasks, or silence. The corpora of conversations have a _dev_ part, used while we changed the prompts, and a _holdout_ part written at the same time and never used to change them. The checks are automatic pattern checks, not human ratings, so they say whether Cadence did the right thing, not whether it said it nicely.

=== Conversations and direct questions

On 20 November the main corpus had 52 cases about routing (is the message for Cadence?), knowledge of the plan, dependencies and actions asked in words. The first measured version of the prompts passed 45 of 51 checks; two of the six failures were real model errors and four were mistakes in our checker. After two more prompt versions, one of which moved a decision from the prompt into code because the model was unstable on it, the run passed 78 of 78 checks, and a later run with the awareness cases passed 70 of 70. Three things weaken these figures: two holdout expectations were corrected after the first run because they were wrong, a later fix to the checker showed that some earlier pattern checks had been too lenient, and an intermediate version scored 25 of 26 (dev) and 18 of 19 (holdout); in the log, that holdout miss was a checker error and the dev miss a case that routing filters out before the model in production. A separate corpus of 24 direct questions about the plan ("what is late?", "why did we choose X?") passed 24 of 24 with the first prompts and 23 of 24 on its rerun after the changes; the one failure is a correct refusal of an injected instruction, worded in a way our checker did not match.

The stability corpus of the same day covered the new progress question (CS6) and the language of replies. @fig-stab compares the version before CS6 with the version after; most of the difference is the new feature, not a gain on existing behaviour.

#figure(chart("stability.svg", width: 88%),
  caption: [Stability corpus, 20 November, real model. Baseline against the version after the fixes; the holdout was run twice. The baseline had no progress question, so its eight progress checks failed by construction: dev 5 of 10 before (5 of 6 without them) and 13 of 13 after; holdout 8 of 12 before (8 of 8 without them), then 13 of 14 and 27 of 28 over two runs. The single holdout miss of the last run is a test artefact about dates, explained in the evaluation log.]) <fig-stab>

=== Dependencies (CS7)

CS7 is the strategy we cared most about, because a false dependency card is worse than none: it costs the group a discussion about nothing. On 27 November we rewrote its instructions (story CS7-W1) and compared the old and new version on 26 cases: 16 dev cases about one product and 10 holdout cases from other domains (a demo video, a poster, a consent form, a report). The dev set has 7 cases where a card is expected and 9 where none is; it was run twice, with the critical pairs three times, so the counts below are runs, not cases: 22 runs where a card was expected and 26 where none was. The 5 false cards of the old version come from three negative cases: two were wrong in both runs and one in a single run (in one more run the server's rule R7 dropped a false draft before it reached the chat); the new version was wrong once, on one of the same cases. The writer was called as if the judge had already fired.

#figure(wide(chart("cs7_w1.svg")),
  caption: [CS7 before and after the change, real writer model (`gpt-6.1-sol`), dev set run twice. Cards written when expected stayed at 22 of 22 runs; false cards in runs where none was expected dropped from 5 of 26 to 1 of 26; invalid answers from 42 of 70 calls to 0 of 48; median latency from about 10 s to about 4 s.]) <fig-cs7>

The gain is on precision and cost, with no lost detections. The holdout did not separate the two versions (both found the dependency in 8 of 8 runs of 4 positive cases and made no false card in 7 runs of 3 negative cases; invalid answers dropped from 14 of 24 calls to 0 of 17), so it shows that the change did not hurt on new domains, not that it generalises. One holdout label was corrected after the run: case H7 expected Sara as owner of a new task, but in the chat she only says the survey results "won't be cleaned", without naming who cleans them, and the writer's rule is to leave the owner empty when nobody is named. With the label as first written, both versions were fully right on 5 of 8 holdout positives instead of 8 of 8. The samples are small: one to six runs per case.

== Live runs and cost

The team ran Cadence with the real models several times during development. On 15 November, on a local server with the Azure models, a two-member web run went through profiles, the charter card, planning with owners chosen from the profiles, a check-in, a typed "why" question and an unsolicited decision card. The whole run cost about \$0.01; each card draft cost between \$0.0027 and \$0.0039 and the judge about \$0.0005 per message. On 27 November the cross-channel suite (35 scenarios over web, Discord and Slack, written as 38 tests) passed with the real writer model in place of the scripted one: 37 tests passed and 1 was skipped because it needs a real chat log; for this run test C10 was rewritten (`prototype/LIVE_TESTS.md`). The CS7 runs of the same day used about 223,000 input and 36,000 output tokens, about \$0.80 at the list price in the code. These costs are our estimates from token counts, not from the Azure bill.

Accessibility was checked with axe on five screens of the web app on 20 November, and again on 11 December on the delivered app (project commit `654e5d3`, offline stack): 24 screens, from the landing and sign-up through the profile steps to the chat, the task, dependency, milestone, decision and reflection pages and their dialogs, with no WCAG 2.1 A or AA violations found. On 14 December the browser suite found two contrast failures on a chat screen the axe scripts do not visit (section 6.2). Sessions with keyboard and screen-reader users are the next accessibility step.

== Real sessions: the team and a group of friends

Before the final delivery the four of us used Cadence as a group, in a Discord server linked to a web space, with the real Azure models. We worked on a short project task in our own words: we agreed on pieces of work, discussed who would do what, and talked part of the time in a Discord voice call with the bot in the call.

The session went as designed. Cadence stepped in on its own when the group agreed on a piece of work and moved on without an owner, and members confirmed or rejected its cards from Discord; the plan in the web space updated after each click. Members also asked Cadence directly what was still open. In the voice call each spoken turn was transcribed into the channel log, marked as "(voice)", and Cadence treated it like a typed message, so an agreement said out loud could become a card in the text channel. @fig-live-checkin and @fig-live-decision in chapter 4 show cards from our own Discord server and Slack workspace on 22 November and 10 December.

Since we built Cadence ourselves, we also asked friends from our student residence to use it on their own project. @tab-friends sums up the session; the conversations are scenario G of chapter 4.

#figure(ttable(columns: (0.9fr, 3fr),
  th[Part], th[What we did],
  [Goal], [See whether a group that did not build Cadence accepts it in its own chat, and whether its cards help the group coordinate without getting in the way.],
  [What we looked at], [When Cadence stepped in and whether the group answered its cards; how much the group used it on its own; whether members found it useful or intrusive; what they missed.],
  [Participants], [Four friends from our student residence, economics students who already used a Discord server for their group work. They know us.],
  [Task], [Their real group presentation, _Dal crollo all'IRI_, about two weeks from the brief (30 November) to the talk (11 December). Their Discord server was linked to a Cadence space; they also used the web app to see the plan. Real Azure models.],
  [Data gathering], [Some of us stayed in the chat as observers, without taking part in the work. We kept the conversation, the cards and the clicks, and at the end we asked the group, informally, how it went. Part of the organising happened on WhatsApp, which Cadence does not read, so the Discord log has gaps.],
  [Results], [At first the group was hesitant: we had to ask twice before they started, and in the first days they asked each other how it worked (what it reads, what happens if nobody clicks, where to see the plan). Then they got used to it. Over the two weeks Cadence stepped in five times on its own and answered three direct requests. Three of its five cards were confirmed with a click (the owner of the chart, the dependency, the slide-tool decision); the other two were taken up in words in the chat within minutes ("la prenoto io" for the room, the printing on the last day), and none was rejected or silenced. The charter it drafted on request was confirmed as well. The group told us that Cadence answers well and is not intrusive, and that it helps coordination: nobody has to keep the deadlines in mind or chase the others to agree. They missed two features they know from Claude, Gemini and ChatGPT: searching the web and generating documents (chapter 8).],
), caption: [The session with friends. One group and informal feedback, and part of the organising went through WhatsApp, outside Cadence: it shows real use, not a measured effect, and friends may be kinder to Cadence than strangers.]) <tab-friends>

#block(breakable: false, panel(title: [What this evidence supports])[
The automated tests show that Cadence stays inside its rules and that nothing changes without a member's click. On written cases with the real model, when the judge fired, the CS7 writer drafted the expected dependency in 30 of 30 runs and wrote 1 false card in 33 negative runs, at about \$0.003 per card draft (15 November run); the direct questions were answered from the plan. A 30-case corpus for owner and date, decisions and small jobs is the next run (Annex D.3). In one group of friends, 3 of 5 unsolicited cards were confirmed with a click and 2 were taken up in the chat; their informal feedback was positive. The study of section 6.6 is the step that turns this into a measured effect.
])

== Protocol for the next study

The next study repeats these sessions with more groups and over more weeks.

#ttable(columns: (0.9fr, 3fr),
  th[Part], th[Plan],
  [Participants], [Four to six groups of three to five students of the same course, each working on its real course project from the brief to the hand-in (three to eight weeks). Each group gives informed consent and can remove Cadence at any time. We expect to recruit through friends and course mates and to run the first sessions in person, since students rarely join a study run by people they do not know; we will report this, because groups that know us may be kinder to Cadence.],
  [Set-up], [Each group links its Discord server or Slack workspace to a Cadence space. Data is kept in a persistent database outside the container and exported every day.],
  [Situations], [No script: the group works as usual. We look at three situations as they happen: an agreed task with no owner or date (CS5), work waiting on other work (CS7), a choice that keeps coming back (CS3).],
  [What is logged], [Every card with its kind, the chat lines used as evidence, its status (confirmed, rejected, _Not now_, expired), who answered and after how long; every _Helpful_ click; every direct request to Cadence.],
  [Measures], [Share of cards confirmed; share rejected or silenced; time from a gap in the chat to the card; tasks with an owner and a date at the end of each week; a questionnaire at the end: the System Usability Scale and six statements on coordination and control (Annex D.2).],
  [Comparison], [Half of the groups use the same web space and channels with the proactive strategies switched off; they answer the same coordination statements (Annex D.2, Part 2), and only the Cadence groups answer the SUS. Before the study, each group answers the coordination statements about its previous project.],
  [Who labels], [Two team members label, from the logs, each coordination gap and each wrong card, separately, and settle differences together.],
)
#v(4pt)

== Next measurements

- *Groups over a whole project.* The protocol above measures how much Cadence lowers coordination effort over weeks. The store already keeps every card with its kind, status and who answered it, and when.
- *Owner and date, decisions and small jobs.* A labelled corpus of 30 conversations for CS5, CS3 and CS2 is ready to run against the real writer (Annex D.3).
- *The judge end to end.* The CS7 corpus measured the writer only. Outside the team and friends sessions, the judge was exercised in live end-to-end runs on one conversation about the RASD deadline: the dependency card with its confirm step came out right in 8 of 8 runs over three successive prompt versions after the fixes, 1 of 2 before; in five of those runs the confirmation was typed under the card rather than clicked. A judge corpus with its own dev and holdout parts is the next step.
- *Voice and load.* The next study also counts how many spoken agreements become cards; a load test comes with the persistent deployment.
