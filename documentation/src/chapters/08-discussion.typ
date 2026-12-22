#import "../theme.typ": *

#chapter("Discussion and future work", lede: [What we learned while building Cadence, where it is still weak, and what we would do next.], short: "Discussion")

== What we learned

*Silence is the hard part.* Writing a good card was easier than deciding when not to write one. The dependency rewrite of 27 November is the clearest example: it kept every expected card (22 of 22 runs) and cut false cards from 5 of 26 runs to 1 of 26 (section 6.3), and almost all of the work went into the cases where Cadence must stay quiet: someone already said "I'll do it", the plan already records the link, a member is only quiet, not blocked. Each strategy file lists these cases, and the most important limits are checked in code (Annex B). Rule R7, for example, drops a card for a link the plan already holds, and it removed false drafts in the baseline runs that the prompt alone let through.

*A dependency card can do harm.* A card that says "the rehearsal may wait on the slides" starts a discussion. If the dependency is not real, the group has spent attention on nothing, and it trusts the next card less. For this reason the dependency strategy asks a question instead of stating a fact, never asks about personal reasons or suggests that anyone is slow, and has a "possible" level that records nothing until a member confirms. It is also the strategy we measured most against written conversations (chapter 6).

*Live channels find what the tests miss.* None of the bugs we found in our own sessions was caught by the automated tests: a message naming Cadence in the middle of a sentence that never reached the other channels, a channel not yet linked that gave the wrong instructions, the lab's study messages still posted by the bot, and a voice call where nothing was transcribed. The voice call alone needed five fixes in one evening, because each layer (audio library, encryption, transcription model) hid the next one. Each live session ended in a fix, and the joint session of 13 January will be the first with people who did not build Cadence. A smaller gap is the confirm gate: a member may type "yes" under a card instead of clicking, and Cadence does not recognise it yet; the next step is to offer to apply it, still with one click.

== Limits

- *From sessions to a study.* So far Cadence has been used with real models only by the four of us, who built it; the joint session of 13 January is the first time other students use it, and one afternoon with a shared scenario tests the strategies, not the effect over a whole project. Groups also talk where Cadence cannot read, such as WhatsApp: it sees only part of the conversation and can miss gaps discussed there.
- *The models are small on purpose.* Cadence runs on Azure for Students credits, so the judge is a fast Realtime model and the writer a mid-size one. The writer changed from `gpt-6.1-sol` to `gpt-6.2-sol` on 21 December; rerunning the 26-case dependency corpus with it would show whether the remaining false card (1 of 26 runs) and the cost of about \$0.003 per draft move together.
- *One shared quota.* The writer's deployment allows 100,000 tokens a minute for every space together, and one web search sets aside about 58,000. Several groups that write at the same moment could reach this limit, which we have not tried, so raising it comes before the joint session.
- *Web answers are slow and not always backed.* The median was 18.8 seconds, against a target of 10, and the cited page supported 51 of 63 checked claims (section 6.3).
- *The judge reads one channel at a time.* Cards and the plan are shared across linked channels, and the catch-up and the weekly reflection already read every linked channel, but each channel's judge reads its own recent messages. A gap that only shows when the Discord and the Slack conversations are read together is outside what the judge sees today.
- *Reopened decisions are the next to measure.* Cadence can offer _Keep_ or _Reopen_ when a member argues again against a choice in the decision log; this strategy is the next to get labelled cases in the format of Annex D.3.
- *Hosting is a demo set-up.* The free Render plan sleeps after fifteen minutes, also for the Discord bot, and loses its files when it restarts. The data is copied to object storage every minute and restored, so a sudden stop can lose the last minute. A new version takes the data over first, but the chat stops until it has started (section 6.5).
- *Voice only on Discord, tried live by one person.* On 21 December a blocker said aloud in a Discord call became a dependency card (section 6.5). A call with several people, which a decision needs, has not been tried, and neither has the correction of misheard words with real voices. Slack bots cannot join huddles, so this cannot work on Slack.
- *The browser tests are still run by hand.* All 28 pass on 22 December, after the ones that had fallen behind the product were updated (section 6.2), but the CI does not run them, so they can fall behind again. Adding them to the CI is the next step.

== Future work

*A study with real groups, over longer projects.* The protocol of section 6.6 covers one course project of three to eight weeks. Beyond it, following one group for a semester or a thesis over several months would show whether a group keeps Cadence once the novelty is gone, whether it still confirms cards in the last rush before a deadline, and whether the plan and the decision log stay useful when the project changes direction.

*Better answers from the web.* Cadence already looks up public facts and cites its sources (@sec-files). The next steps are speed, a check that each claim is really on the cited page, and bringing the fact into the card that needs it, for example the booking page of a room inside the card about the rehearsal.

*Documents from the plan.* Students already use general assistants such as Claude, Gemini and ChatGPT to draft documents, outside the group's plan. Cadence already holds the charter, the tasks, the owners and the decision log. From them it could draft the documents a group writes anyway: meeting minutes, a progress report for the teacher, the skeleton of the final report with who writes which part. The draft would be a proposal like any card, and the group would edit it before using it.

*A shared calendar.* The web app exports milestones and dated tasks as an .ics file, and the server can already serve a private feed that a calendar subscribes to and keeps in sync (`/api/calendar/<token>.ics`). The next step is a button for that feed in the web app, then a calendar view with every deadline, milestone and meeting. Cadence could also use it to propose a time for a meeting when members say they are free, still as a card that a member confirms.

*Reading across channels.* Letting the judge read the last messages of every linked channel together, not only its own, would close the gap described above. It needs care with privacy: a member who writes only on Slack should know that Discord members' messages are read in the same context.

*A persistent deployment.* A managed database with a daily export, which the protocol of section 6.6 needs, so that a new version no longer loses the last minutes, and the load test of section 6.7 on that set-up.

*More of the group's language.* Cadence already writes in the language of the chat, and the strategy files include Italian examples. Our own groups often work in Italian, and the corpus of Annex D.3 has Italian and English cases; running it will show whether the silence rules hold equally in both languages.
