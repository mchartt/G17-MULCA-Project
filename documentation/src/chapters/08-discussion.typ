#import "../theme.typ": *

#chapter("Discussion and future work", lede: [What we learned while building Cadence, where it is still weak, and what we would do next.], short: "Discussion")

== What we learned

*Silence is the hard part.* Writing a good card was easier than deciding when not to write one. The dependency rewrite of 27 November is the clearest example: it kept every expected card (22 of 22 runs) and cut false cards from 5 of 26 runs to 1 of 26 (section 6.3), and almost all of the work went into the cases where Cadence must stay quiet: someone already said "I'll do it", the plan already records the link, a member is only quiet, not blocked. Each strategy file lists these cases, and the most important limits are checked in code (Annex B). Rule R7, for example, drops a card for a link the plan already holds, and it removed false drafts in the baseline runs that the prompt alone let through.

*A dependency card can do harm.* A card that says "the rehearsal may wait on the slides" starts a discussion. If the dependency is not real, the group has spent attention on nothing, and it trusts the next card less. For this reason the dependency strategy asks a question instead of stating a fact, never asks about personal reasons or suggests that anyone is slow, and has a "possible" level that records nothing until a member confirms. It is also the strategy we measured most against written conversations (chapter 6).

*People answer in words as often as with the button.* The confirm gate was introduced so that the model could never change the project by itself, and it shaped the whole interface: dashed until confirmed, solid once a member clicked, with the name of who clicked. But members do not always click. In the live dependency runs the confirmation was typed under the card in 5 of 8 runs, and the friends took up 2 of 5 cards in words ("la prenoto io") instead of clicking. The next step is to recognise a typed "yes" under a card and offer to apply it, still with one click.

== Limits

- *From sessions to a study.* In the two weeks with friends (section 6.5) 3 of 5 unsolicited cards were confirmed by click; the sessions were few and with people who know us, so they show real use rather than a measured effect. The friends also needed two invitations before they started: a new group may need a push before it gives Cadence a try. Finally, the friends also organised part of the work on WhatsApp, which Cadence does not read: it saw only part of the conversation, could miss gaps that were discussed there, and the session cannot say how Cadence would do if it followed the whole of the group's talk.
- *The models are small on purpose.* Cadence runs on Azure for Students credits, so the judge is a fast Realtime model and the writer a mid-size one. Rerunning the 26-case dependency corpus with a stronger writer would show whether the remaining false card (1 of 26 runs) and the cost of about \$0.003 per draft move together.
- *The judge reads one channel at a time.* Cards and the plan are shared across linked channels, and the catch-up and the weekly reflection already read every linked channel, but each channel's judge reads its own recent messages. A gap that only shows when the Discord and the Slack conversations are read together is outside what the judge sees today.
- *Reopened decisions are the next to measure.* Cadence can offer _Keep_ or _Reopen_ when a member argues again against a choice in the decision log; this strategy is the next to get labelled cases in the format of Annex D.3.
- *Hosting is a demo set-up.* The free Render plan sleeps after fifteen minutes and loses its files when it restarts. Data survives in a local run; in the public demo only if the optional snapshot to object storage is configured.
- *Voice only on Discord.* Cadence can transcribe a Discord voice call and turn spoken agreements into cards. Slack bots cannot join huddles, so this cannot work on Slack.
- *The browser tests follow the product with a delay.* Five of the 17 browser tests wait for wording or behaviour that changed after they were written (a stricter decision card, cards in the group's language), and a sixth found two colours below the WCAG contrast ratio (section 6.2). Updating these tests and adding the browser suite to the CI, which today runs the web app and channel suites, is the next step.

== Future work

*A study with real groups, over longer projects.* The protocol of section 6.6 covers one course project of three to eight weeks. Beyond it, following one group for a semester or a thesis over several months would show whether a group keeps Cadence once the novelty is gone, whether it still confirms cards in the last rush before a deadline, and whether the plan and the decision log stay useful when the project changes direction.

*Web search and documents.* The friends of section 6.5 asked for two features they know from general assistants such as Claude, Gemini and ChatGPT: searching the web and generating documents.

*Web search where the group needs facts from outside.* Some coordination gaps need a fact that is not in the chat or in the plan. In the friends' session a member booked a room by hand after the card; with search Cadence could have brought the booking page into the card. Other examples are the official date of an exam session, the submission rules on a course page, or a few sources when the group agrees that a slide "needs references". A web search tool would let Cadence bring that fact into the card, with its link, instead of only asking the group. The same rules would hold: the result is a proposal with its source under _Why?_, nothing changes without a click, and the search query never contains chat messages or names, only the public fact Cadence is looking for.

*Documents from the plan.* Cadence already holds the charter, the tasks, the owners and the decision log. From them it could draft the documents a group writes anyway: meeting minutes, a progress report for the teacher, the skeleton of the final report with who writes which part. The draft would be a proposal like any card, and the group would edit it before using it.

*A shared calendar.* The web app exports milestones and dated tasks as an .ics file, and the server can already serve a private feed that a calendar subscribes to and keeps in sync (`/api/calendar/<token>.ics`). The next step is a button for that feed in the web app, then a calendar view with every deadline, milestone and meeting. Cadence could also use it to propose a time for a meeting when members say they are free, still as a card that a member confirms.

*Reading across channels.* Letting the judge read the last messages of every linked channel together, not only its own, would close the gap described above. It needs care with privacy: a member who writes only on Slack should know that Discord members' messages are read in the same context.

*A persistent deployment.* A managed database with a daily export, which the protocol of section 6.6 needs, and the load test of section 6.7 on that set-up.

*More of the group's language.* Cadence already writes in the language of the chat, and the strategy files include Italian examples. The friends already worked in Italian, and the corpus of Annex D.3 has Italian and English cases; running it will show whether the silence rules hold equally in both languages.
