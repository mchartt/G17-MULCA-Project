#import "../theme.typ": *

#let chart(path, width: 100%) = image("../../evaluation/charts/v2/" + path, width: width)

#chapter("Empirical evaluation", lede: [What we measured, on which code and with which models, and what comes next.])

== Three questions, three kinds of evidence

+ *Does the code do what we designed?* The rules, the cards, the confirm gate and the channels are checked by automated tests, with the model replaced by scripted answers so that every run is the same.
+ *Does the real model step in at the right moment, and stay silent otherwise?* We wrote small corpora of group conversations, labelled them before running anything, and ran them against the real Azure models. These runs need the Azure keys, which this document's build machine does not hold, so they were not repeated for this document; their figures are those logged at the time.
+ *Does it work in a real conversation?* The four of us used Cadence as a group on the web, Discord and Slack (section 6.5); other course groups try it in a joint session on 13 January 2027. A longer study over a whole project follows the protocol in section 6.6.

Each figure below gives its date. The automated tests were run again for this document on 22 December 2026, on project commit `1fb514a` of `gitlab-dev` with its copy of MUCA-Server, under Python 3.13 and Node 22; the CI runs the same suites, except the browser one, under Python 3.11. The model corpora and the live runs are those logged during development in the server's evaluation log (`docs/coordinator/CONVERSATION_EVAL.md`, `NUANCE_EVAL.md` and `WEB_RESEARCH_EVAL.md`), with the code version of each run. We report failures next to successes.

== Automated tests

#wide(ttable(columns: (1.3fr, 1.6fr, 0.7fr, 0.7fr, 3.2fr),
  th[Suite], th[What it covers], th[Passed], th[Failed], th[Notes],
  [Server (pytest)], [lab code and the coordinator: rules R1–R15, writer validation, proposals, appliers, files, web search, opener, check-in, switch off], [1,062], [0], [one lab test of the voice assistant passes here and is still left out of the CI; see @tab-failures],
  [Channels (pytest)], [web adapter, Discord client, Slack hub, linking, mirror, files and photos, cross-channel scenario tests], [550], [0], [1 skipped: it needs the chat log that only the real policy keeps],
  [Web app (Vitest)], [34 files: components, cards, pages, safe text rendering], [216], [0], [],
  [Browser (Playwright)], [full flows on the offline stack: create, join, charter, plan, cards, decisions, files, Library, web answers, accessibility of these screens], [28], [0], [17 tests on 14 December, of which 6 failed; see @tab-failures],
  [Accessibility (axe)], [WCAG 2.1 A and AA rules on the screens of the four axe scripts], [24 screens], [0], [run on 11 December. Two scripts stopped early on a button that was renamed, so the console with a card and the catch-up were not scanned by them; the browser suite of 22 December scans the chat, the Library, the dependency board and the notifications and finds nothing],
))

In total 1,828 unit and integration tests pass and none fails. Cards on Discord and Slack also work in the team's own servers (chapter 4).

=== What failed on 14 December, and why

The run of 14 December had seven failures, one in the server and six in the browser suite. The browser ones repeated exactly when the tests ran one at a time, so the cause was not timing. For each one we read the test, the code and the commit that changed the behaviour it checks. All seven pass on 22 December.

#figure(wide(ttable(columns: (1.35fr, 2.6fr, 0.9fr),
  th[Failing test], th[What happens, and why], th[Kind],
  [Server: the assistant takes a turn once the client plays it], [The test yields to the event loop once and then expects the voice assistant to be answering. Taking the turn now needs a few more steps (telling the observers, checking that nobody else is speaking), so one tick is not enough. With ten ticks the same test passes; the voice behaviour itself is unchanged. It passed in the run of 22 December without changes, on a newer Python, so it depends on timing and stays out of the CI.], [Test],
  [Browser: CS3 decision card (`proactive.spec`), and the decision steps of `plan.spec` and `stress.spec`], [Each test writes one message from one member, "Think-aloud or SUS?", and waits for a decision card. From 24 November the server posts a decision card only when at least two members discussed the options and two options have a reason (`proactive_writer.py`, after the live test of 23 November where a card came on the bare question). The rule is right; the tests now let two members give a view each.], [Test written before a rule],
  [Browser: two members, kickoff card (`space.spec`)], [The test expects the charter card to open with "Stepping in because". A card a member asked for now opens with "Asked by …", so that an unsolicited card and a requested one read differently. The test now expects it.], [Test written before a wording change],
  [Browser: first steps (`first-steps.spec`)], [The test switches Cadence to Italian and then looks for the English buttons of the charter card. Since 22 November cards follow the group's language, so the button reads _Conferma_. The test now looks for it.], [Test written before a wording change],
  [Browser: Cadence thinking, with axe (`thinking.spec`)], [Axe reported two colours in the chat below the 4.5:1 contrast ratio of WCAG 2.1 AA. We first took this for a real defect. The scan had started while the message was still fading in: at full opacity both colours pass, and the test now waits for the end of the animation.], [Measured too early],
)), caption: [The seven failing tests of 14 December 2026, their causes and what was done. Five browser tests checked behaviour that the team had changed on purpose after writing them; one server test waits too little; one browser test measured colours during an animation.]) <tab-failures>

None of the failures was in the coordinator's rules or in the confirm gate. The browser suite had fallen behind because it is not part of the CI: it needs the offline stack and a browser, so it is run by hand. Adding it to the CI is the next step.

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

=== Whole chats and pauses

On 21 and 22 December we asked a harder question: is Cadence also welcome over a whole conversation? Four chats of 91 lines in total, written by us, were played with the real writer (`gpt-6.2-sol`), with every strategy allowed to fire at every line, which is worse than the real judge. The first run posted five messages, three of them too early or twice. After the rules R13 to R15 and the wider R9 (@sec-rules) the same chats got three messages, all where they help. These chats were used to tune the rules, so they are not a holdout. Of 36 short cases never used for tuning, run once, 35 were right; the miss is a question to the group that Cadence answered although nobody had asked it.

The small model that corrects spoken lines was right on 39 of 40 written lines, half of them with typical recognition errors, in about one second each. The same lines were used to tune it, and real voices have not been measured.

=== Facts from the web

For the web search we wrote 200 scenarios, 110 where a search is right and 90 where it is not, in Italian and English. The last measure used 40 of them that had never been used before, run once on 22 December.

#ttable(columns: (2.6fr, 1.2fr, 0.8fr, 0.7fr),
  th[Measure (holdout)], th[Result], th[Target], th[Met],
  [Right choice between searching and not, when a member asks], [23 of 24], [95%], [yes],
  [The same, when nobody asked], [12 of 12], [95%], [yes],
  [Searches that were not needed], [0 of 18], [at most 5%], [yes],
  [Claims that are correct], [84 of 88], [95%], [yes],
  [Claims supported by the page they cite], [51 of 63 (81%)], [95%], [no],
  [Invented sources; private data in a search], [0; 0], [0; 0], [yes],
  [Median time to the answer], [18.8 s], [10 s], [no],
)
#v(4pt)

Two limits weigh on these figures: a model of the same family as the writer graded the claims, and its grades have not been compared with those of people. The main cause of the slow answers is the quota of our Azure deployment, which is shared with the live site.

== Live runs and cost

The team ran Cadence with the real models several times during development. On 15 November, on a local server with the Azure models, a two-member web run went through profiles, the charter card, planning with owners chosen from the profiles, a check-in, a typed "why" question and an unsolicited decision card. The whole run cost about \$0.01; each card draft cost between \$0.0027 and \$0.0039 and the judge about \$0.0005 per message. On 27 November the cross-channel suite (35 scenarios over web, Discord and Slack, written as 38 tests) passed with the real writer model in place of the scripted one: 37 tests passed and 1 was skipped because it needs a real chat log; for this run test C10 was rewritten (`prototype/LIVE_TESTS.md`). The CS7 runs of the same day used about 223,000 input and 36,000 output tokens, about \$0.80 at the list price in the code. These costs are our estimates from token counts, not from the Azure bill.

Accessibility was checked with axe on five screens of the web app on 20 November, and again on 11 December on the delivered app (project commit `654e5d3`, offline stack): 24 screens, from the landing and sign-up through the profile steps to the chat, the task, dependency, milestone, decision and reflection pages and their dialogs, with no WCAG 2.1 A or AA violations found. The browser suite repeats the check on the chat and on the new screens (section 6.2). Sessions with keyboard and screen-reader users are the next accessibility step.

== Real sessions: the team, and the joint session of 13 January

Before the final delivery the four of us used Cadence as a group, in a Discord server linked to a web space, with the real Azure models. We worked on a short project task in our own words: we agreed on pieces of work, discussed who would do what.

The session went as designed. Cadence stepped in on its own when the group agreed on a piece of work and moved on without an owner, and members confirmed or rejected its cards from Discord; the plan in the web space updated after each click. Members also asked Cadence directly what was still open. @fig-live-checkin and @fig-live-decision in chapter 4 show cards from our own Discord server and Slack workspace on 22 November and 10 December.

These sessions were also where Cadence failed in front of us, and each failure became a fix:

#ttable(columns: (0.75fr, 3fr),
  th[When], th[What we saw],
  [20 November], [First live run on the web with the real models: an owner-and-date card came after "Someone has to write the user test plan before Thursday", but with no owner suggested, because no member had filled in a profile yet. Answered cards did not come back in the chat history after a reload; fixed in the following days.],
  [24 November], [Demo space for our tutor: the decision card came after the third message once two members gave reasons for two options. Replaying an earlier exchange in a new space, the same card did not come at all, and we could not tell whether the judge or the writer had stayed silent. In that run the small-job, reopened-decision and progress cards did not fire either.],
  [1 December], [Discord and Slack linked to one web space: adding the bot, linking the channel, connecting a member's account and Slack-to-Discord sync worked. Two bugs: a message that named Cadence in the middle of a sentence was not copied to the other channels, and a channel not yet linked answered that the project was still to be set up instead of explaining how to link it. Both were fixed on 14 December, together with a rule that keeps Cadence silent in group voice calls.],
  [21 December], [A message that names Cadence mid-sentence now reached the web space, and "cosa manca?" got the open tasks from the plan, in Italian. Voice call on Discord: with `/coordinator voice` the bot joined the call and said that it would only listen, but `/coordinator transcript` stayed empty while a member spoke, so no spoken line reached the project. The bot also posted the lab's session greeting and diary reminder; with the coordinator on it no longer does.],
  [21 December, evening], [Five fixes, each found by reading the log of the next attempt: an audio library missing on the server, the encryption of Discord calls, the version of the library that decrypts it, and the transcription model, which was not deployed. After them the transcript worked, and a member speaking alone said that a piece of work was blocked: Cadence posted a dependency card, the member confirmed it and Cadence then asked who could take the work. Deciding by voice needs at least two people and was not tried.],
  [22 December], [Test of the new version on the live site, with three test accounts and messages we wrote for it, so it checks the functions and not the use by a group; the outcomes are in @tab-live22.],
)
#v(4pt)

#[
#show figure: set block(breakable: true)
#figure(ttable(columns: (1.5fr, 3fr, 0.8fr),
  table.header(th[What we tried], th[What happened], th[Outcome]),
  [Meeting notes in Word], [In 6 seconds: one card to move the rehearsal to the date in the notes, one with the three tasks and their owners], [as designed],
  [Photo of a whiteboard, "is anything missing from the plan?"], [In 4 seconds: one card with the only two tasks that were not in the plan yet], [as designed],
  [Library], [Both files listed with their first lines; the Word file downloads identical to the original], [as designed],
  [Question about the free plan of a design tool], [Answer in 20 seconds, with the page of the tool's help centre], [as designed],
  [Small talk after an answer], [Silence], [as designed],
  [Agreed work with nobody on it, in a new space], [Owner-and-date card 8 seconds after the last message], [as designed],
  [The same gap while a member was still talking with Cadence], [Cadence answered that member about something else; no card about the work], [missed],
  [The same gap said by two other members a minute later], [No card in the 35 seconds we waited; it fell within the cooldown of the first draft], [missed, then fixed],
  [Rehearsal on the 8th, slides ready on the 11th], [Dependency card 10 seconds after the last message], [as designed],
  [Two tools, one reason each, "we still have not chosen"], [Decision card with both options and the members' reasons], [as designed],
  ["We have no idea how to start"], [One idea, 8 seconds after the last message], [as designed],
  ["Cadence, please stay quiet for a bit"], [In the clean run, no card on a new gap for 22 seconds, while a direct question still got its answer. After "you can speak again" no card came on two later gaps either, both within the same cooldown], [quiet as designed; gaps missed, then fixed],
  [The reply to that same request, four times], [Three times the member read "The coordinator is not available right now", although the quiet had begun], [failed, then fixed],
  [Photo with only "look at this lol"], [Cadence read it and proposed four tasks from it], [too eager, then fixed],
  [A new version put online during the test], [The messages and cards of about the last two minutes before the switch were lost], [failed, then fixed],
), caption: [Live test of 22 December 2026 on `cadence-coordinator.onrender.com`, real models, simulated group. One run each unless stated.]) <tab-live22>
]

The problems in the table led to changes on the same day. We put them online and repeated those cases on the live site, again with simulated groups. This found two more problems, which we fixed and tried again; @tab-retest22 gives both rounds.

#figure(ttable(columns: (1.5fr, 3fr, 0.8fr),
  table.header(th[What we tried again], th[What happened], th[Outcome]),
  ["Please stay quiet", then "you can speak again" (three groups)], [An answer each time; no card on a gap said during the quiet (two groups)], [as designed],
  [The photo with "look at this lol"], [No card, twice. To "what does this say?" Cadence first answered that it saw only the file name; after a second fix it read the text out], [fixed at the second try],
  [The same photo as "the tasks we agreed on"], [One card with the four tasks, twice], [as designed],
  [Agreed work with nobody on it (19 times, in 17 groups)], [A card within a minute 17 times; none twice], [mostly as designed],
  [The same, a few seconds after another card], [First round: no card. After a second fix the card came 137 seconds after the first one, once the pause of rule R4 was over], [fixed at the second try],
  [A new version put online while a member kept writing], [Every message shown in the chat was still there afterwards, the one written a few seconds before the switch included. The chat could not be used for about 85 seconds], [as designed],
), caption: [Second and third round of 22 December 2026 on the live site, real models, simulated groups.]) <tab-retest22>

- *Quiet.* The model obeyed by writing nothing, and the server took the empty answer for a failed call. Now Cadence answers with a fixed line.
- *Missed cards.* The cooldown of a strategy lasted 10 messages from any draft, although rule R3 asks for 4, and R5 dropped a need written right under one of Cadence's answers. These two account for the later gaps that stayed without a card. R5 no longer applies to a stated need. The second round showed that this was not enough: a need said less than two minutes after another card was refused by R4 and nothing looked at it again. Now it is put off and asked when the pause is over (@sec-rules). We do not know why a few other cards did not come: the first one of the table above, and two of the 19 in the second. We read the code, not the server's log. One weakness we found there is that a failed answer of the judge model was taken for silence; it is now logged and asked once more, but this has not been seen happening live.
- *The joke photo.* The model first says how the file was shared, and only a file shared as work can bring cards. What is written in the others stays in memory for a question about it, and does not become a document of the project.
- *The lost messages.* A new version now takes the data over from the old one. In a rehearsal with two copies of the system on one computer, all 39 messages written up to the switch were kept. We still avoid new versions while a group is working, because the chat stops until the new one has started.

Files on Discord and Slack are covered by automated tests and have not been tried live yet.

These are sessions of the people who built Cadence: we know what it reads and what it will do, so they test whether the system works, not whether a group that meets it for the first time finds it useful.

*Joint session, 13 January 2027.* Our tutors organised an afternoon at the i3lab where the task-support projects of the course try each other's systems in one shared scenario. For Cadence it tests the strategies themselves: whether it steps in at the right moment, and whether its intervention has the intended effect (for example, a task gets an owner after the card). [Results to be added after the session.]

#block(breakable: false, panel(title: [What this evidence supports])[
The automated tests show that Cadence stays inside its rules and that nothing changes without a member's click. On written cases with the real model, when the judge fired, the CS7 writer drafted the expected dependency in 30 of 30 runs and wrote 1 false card in 33 negative runs, at about \$0.003 per card draft (15 November run); the direct questions were answered from the plan, and facts from the web were correct in 84 of 88 claims, but slow and not always backed by the page they cite. A 30-case corpus for owner and date, decisions and small jobs is the next run (Annex D.3). Our own sessions show that the whole chain works with real models and real channels, from a file, a typed line or a spoken one to a confirmed card, and they found real bugs; they do not show how other groups would react. The joint session of 13 January is the first test with people who did not build Cadence, and the study of section 6.6 is the step that turns this into a measured effect.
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
- *The judge end to end.* The CS7 corpus measured the writer only. Outside the team's sessions, the judge was exercised in live end-to-end runs on one conversation about the RASD deadline: the dependency card with its confirm step came out right in 8 of 8 runs over three successive prompt versions after the fixes, 1 of 2 before; in five of those runs the confirmation was typed under the card rather than clicked. A judge corpus with its own dev and holdout parts is the next step.
- *Voice and load.* A call with several people is the next live test of voice, and the next study also counts how many spoken agreements become cards; a load test, with several spaces writing at once, comes with a larger quota and the persistent deployment.
