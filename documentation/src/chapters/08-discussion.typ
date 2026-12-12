#import "../theme.typ": *

#chapter("Discussion and future work", lede: [What we learned while building Cadence, where it is still weak, and what we would do next.], short: "Discussion")

== What we learned

*Silence is the hard part.* Writing a good card was easier than deciding when not to write one. Most of our work on the strategies went into the cases where Cadence must stay quiet: someone already said "I'll do it", the plan already records the link, a member is only quiet, not blocked. Each strategy file lists these cases explicitly, and the most important limits are checked in code rather than asked of the model (Annex B). This matches what collaborative cognitive load theory predicts: every message from the coordinator is itself a coordination cost for the group @kirschner2018 @janssen2020.

*A dependency card can do harm.* A card that says "the rehearsal may wait on the slides" starts a discussion. If the dependency is not real, the group has spent attention on nothing, and it trusts the next card less. For this reason the dependency strategy asks a question instead of stating a fact, never talks about people, and has a "possible" level that records nothing until a member confirms. It is also the strategy we measured most against written conversations (chapter 6).

*The click is a design tool, not only a safety net.* The confirm gate was introduced so that the model could never change the project by itself. It turned out to shape the whole interface: dashed until confirmed, solid once a member clicked, with the name of who clicked. The same visual rule is our design answer to part of RQ2: members should always be able to tell a proposal from a decision, which the study still has to confirm.

== Limits

- *From sessions to a study.* Our session as users and the two weeks with friends (section 6.5) went well; they were few and with people who know us, so they show real use rather than a measured effect. The friends also needed two invitations before they started: a new group may need a push before it gives Cadence a try. Finally, the friends also organised part of the work on WhatsApp, which Cadence does not read: it saw only part of the conversation, could miss gaps that were discussed there, and the session cannot say how Cadence would do if it followed the whole of the group's talk. The protocol of section 6.6 will tell how much coordination effort Cadence saves and how often groups accept its cards over a whole project (RQ1 and RQ2).
- *The models are small on purpose.* Cadence runs on Azure for Students credits, so the judge is a fast Realtime model and the writer a mid-size one. Comparing Cadence's decisions with a stronger model is a natural next step, since some misses in chapter 6 may come from model size rather than from the strategy.
- *Reading the chat is limited to one channel at a time.* Cards and the plan are shared across linked channels, but each channel's judge reads its own recent messages. A gap that only shows when the Discord and the Slack conversations are read together is outside what the judge sees today.
- *Reopened decisions need more data.* Cadence can offer _Keep_ or _Reopen_ when a member argues again against a choice in the decision log, and a larger set of written cases will tune its rate of false positives.
- *Hosting is a demo set-up.* The free Render plan sleeps after fifteen minutes and loses its files when it restarts. Data survives in a local run; in the public demo only if the optional snapshot to object storage is configured.
- *Voice only on Discord.* Cadence can transcribe a Discord voice call and turn spoken agreements into cards. Slack bots cannot join huddles, so this cannot work on Slack.
- *A few automated tests depend on timing.* Chapter 6 lists them; one concerns a Discord card that reaches the other channels in a live end-to-end test.

== Future work

*A study with real groups, over longer projects.* The first next step is to give Cadence to four to six student groups for one real course project, and to follow them for longer than two weeks: a whole semester project, or a thesis group over several months. Two weeks are enough to see whether a card lands at the right moment, but not whether a group keeps Cadence once the novelty is gone, whether it still confirms cards in the last rush before a deadline, or whether the plan and the decision log stay useful when the project changes direction. The data we need is already recorded: for every card, whether it was confirmed, turned down, silenced with _Not now_ or left to expire, and the _Helpful_ clicks. We would add a short questionnaire on perceived coordination effort and on whether members felt in charge, and compare with groups that use the same web space without the proactive strategies.

*Web search and documents.* The friends of section 6.5 asked for two features they know from general assistants such as Claude, Gemini and ChatGPT: searching the web and generating documents.

*Web search where the group needs facts from outside.* Some coordination gaps need a fact that is not in the chat or in the plan: the opening hours and booking rules of a library room, the official date of an exam session, the submission rules on a course page, or a few sources when the group agrees that a slide "needs references". A web search tool would let Cadence bring that fact into the card, with its link, instead of only asking the group. The same rules would hold: the result is a proposal with its source under _Why?_, nothing changes without a click, and the search query never contains chat messages or names, only the public fact Cadence is looking for.

*Documents from the plan.* Cadence already holds the charter, the tasks, the owners and the decision log. From them it could draft the documents a group writes anyway: meeting minutes, a progress report for the teacher, the skeleton of the final report with who writes which part. The draft would be a proposal like any card, and the group would edit it before using it.

*A shared calendar.* Today the web app can export milestones and dated tasks as an .ics file for Google, Outlook or Apple Calendar, but the file does not update by itself. A calendar view in the web app and a subscribed calendar that stays in sync would show every deadline, milestone and meeting in one place, with reminders. Cadence could also use it to propose a time for a meeting when members say they are free, still as a card that a member confirms.

*A stronger judge where it matters.* The dependency and reopened-decision strategies would be the first to try with a stronger model, on the same written corpora, to see whether the extra cost buys fewer wrong cards.

*Reading across channels.* Letting the judge read the last messages of every linked channel together, not only its own, would close the gap described above. It needs care with privacy: a member who writes only on Slack should know that Discord members' messages are read in the same context.

*A persistent deployment and an open release.* A managed database instead of the container's disk, and the code published as open source.

*More of the group's language.* Cadence already writes in the language of the chat, and the strategy files include Italian examples. A study with Italian groups would show whether the silence rules work as well with Italian chat habits as with the English examples we wrote most of.
