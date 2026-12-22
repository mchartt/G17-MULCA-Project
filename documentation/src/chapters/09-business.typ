#import "../theme.typ": *

#chapter("Business perspectives", lede: [How Cadence could live after the course: who would use it, what it costs to run, how it could pay for itself, and what could go wrong.], short: "Business perspectives")

== The opportunity

Group projects are a fixed part of university courses, and every one of them has the coordination problems of chapter 2. The tools students use to talk are already chosen: Discord and Slack servers for courses and student associations, WhatsApp groups, sometimes Teams. AI features for coordination are arriving in these tools, but in forms that a student group does not use: Teams Facilitator needs a Copilot licence and works only inside scheduled meetings @msfacilitator2026; Slackbot acts on triggers a user sets up inside Slack @slackbot2026; Planner, Notion and Asana draw dependencies that someone has to enter (chapter 3).

Cadence joins the group's existing Discord, Slack or web space, reads the chat, and changes the plan only when a member confirms. On Discord a server admin installs the bot once, with the message-content permission.

== Customers and users

#wide(grid(columns: (1fr, 1fr, 1fr), column-gutter: 4mm,
  panel(title: [Students (users)])[Groups of three to five working on a course project for three to eight weeks. They decide whether Cadence stays in the chat. They will not pay much. In our sessions nobody removed Cadence; the study will count removals (section 6.6).],
  panel(title: [Universities and courses (payers)])[Course coordinators and teaching and learning units that want group work to run better without reading the groups' chats. Cadence's rule of no individual scores and no reports is a condition for students to accept it, and it also keeps the institution out of their conversation.],
  panel(title: [Student communities (channel)])[Course Discord servers, student associations and hackathon organisers. They already host many groups in one place and can add Cadence to all of them at once.],
))

== Cost to run

The model cost of one card is small. In the team's logged live run of 15 November, each card draft cost between \$0.0027 and \$0.0039, and the judge cost about \$0.0005 per message; the whole run cost about \$0.01. The plan-opener run of 19 November cost about \$0.054 in total. These figures come from the server's own cost estimate per call, based on the providers' list prices; we did not check them against an Azure invoice.

With these numbers we can estimate one group-week. A busy group writing 300 messages a week, with ten cards, costs about 300 × \$0.0005 + 10 × \$0.0035 ≈ *\$0.19 per week* in model calls. A seven-week project is then under \$1.50 per group. This is our estimate from logged prices and an assumed message volume, not a measured average; voice transcription and catch-up summaries would add to it.

Two choices of December change this estimate. The live site now runs the larger judge, `gpt-realtime-2.1`, whose list price per input token is about seven times that of the small one measured above: with it the same group-week would cost about \$1.10 instead of \$0.19 (our estimate, not measured). And a web search costs much more than a card: 17 searches of our evaluation cost about \$1.15, so about \$0.07 each. A course that pays for its own groups would start with the small judge and a weekly limit on searches.

Hosting is the other cost: the demo runs on free tiers (Render for the server, GitHub Actions for the builds, Supabase for the copy of the data). With the small judge, the judge is about 80% of the model cost (\$0.15 of \$0.19 a week), because it reads every message; a course with 30 groups would spend about \$40 on model calls over a seven-week project, before hosting.

== Revenue model

We see two options, which can coexist:

- *Free for groups, paid by institutions.* A group can add Cadence for free up to a limit of messages read per week; a limit on cards would not cap the cost, since most of it is the judge reading every message. A university or a course buys a licence that removes the limit for all its groups and adds a private deployment in its own cloud region. The buyer pays for better group work, not for data: the licence gives no access to chats or to any measure of a student.
- *Community plan.* A course server or a student association installs Cadence once for all its channels, at a flat price per term. This fits Discord well, where a single course server often hosts every project group.

== Go-to-market

The order matters: first evidence, then money. A study with real groups (section 6.6) comes before any pricing; if groups keep Cadence and confirm its cards, a pilot with one course for a full term follows.

1. *Open release.* Publish the code, so that anyone can check that the rules of Annex B and the confirm gate behave as described.
2. *Course servers first.* Offer Cadence to the Discord servers of a few courses at Politecnico di Milano, where the team studies, and run the study of section 6.6 there. A new group may not try a bot on its own, so the first session is introduced by the teacher in class and starts with the charter card.
3. *App directories.* List the Slack app and the Discord bot in their official directories, with the web app as the place where a group sees its plan.
4. *Teaching staff.* Present the results to teaching and learning units, with the privacy design as the main argument.

== Risks

#wide(ttable(columns: (1fr, 2fr),
  th[Risk], th[What we would do],
  [Big platforms add the same thing. Slack and Microsoft are moving towards proactive agents @slackbot2026 @msfacilitator2026.], [Each of them stays inside its own app; Cadence keeps one plan across Discord, Slack and the web, which a single vendor has little reason to build.],
  [Students feel watched and remove the bot.], [Keep the rules that are already in the product: no scores, no reports, _Not now_ on every card, a clear data notice. Measure removals in the study.],
  [Platform rules: on Discord, reading messages is a privileged permission, reviewed above 10,000 users and renewed yearly @discordintent2026.], [Prepare the review early, with the privacy notice and the data flows of chapter 5.],
  [Wrong cards erode trust.], [Keep silence as the default, improve the strategies on written corpora before each release, and track turned-down and expired cards per strategy.],
  [Part of the group talks where Cadence cannot read: many groups use WhatsApp too.], [A forward-to-Cadence command first, then an adapter for the channels groups use most.],
  [Model prices or availability change.], [The judge and the writer are separate settings; a cheaper or stronger model can be swapped without changing the strategies.],
  [Data protection for European students.], [Move the models to EU Data Zone deployments: today the Azure resource is in France Central, but its Global Standard deployments may process data outside the EU. Delete a space's data when the group deletes the space.],
))
