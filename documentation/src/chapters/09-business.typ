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

The estimate multiplies three things: the list prices of December 2026 @openaiprice2026 @bingprice2026, the cost per call that the server logs, and an assumed week of a busy group. It is not read from an Azure bill. Azure Global Standard is taken at the same price as OpenAI. The script is `documentation/evaluation/cost_model.py`.

#figure(wide(ttable(columns: (1.5fr, 2.7fr, 0.8fr, 0.8fr),
  th[One group, one week], th[Unit cost], th[Small judge], th[Live judge],
  [300 messages read by the judge], [\$0.0005 each, logged on 15 November with `gpt-realtime-2.1-mini`; \$0.0033 with `gpt-realtime-2.1`, scaled by the input price], [\$0.15], [\$1.00],
  [10 card drafts], [\$0.0035 each; logged between \$0.0027 and \$0.0039], [\$0.04], [\$0.04],
  [15 direct answers], [as a card draft], [\$0.05], [\$0.05],
  [3 web searches], [\$0.083 each: 2.8 search requests at \$14 per 1,000 and 21,500 tokens, the average of 17 measured searches], [\$0.25], [\$0.25],
  [3 files or photos], [\$0.022 each: 8,000 tokens read, 600 written], [\$0.07], [\$0.07],
  [4 catch-ups and the weekly reflection], [\$0.0008 each with `gpt-6-luna`], [under \$0.01], [under \$0.01],
  [One voice call of 30 minutes], [\$0.006 a minute], [\$0.18], [\$0.18],
  [*Total*], [], [*\$0.73*], [*\$1.58*],
)), caption: [Estimated model cost of one group for one week, with the small judge and with the one the live site runs today.]) <tab-cost>

A seven-week project costs about *\$5 per group* with the small judge and *\$11* with the live one. The judge reads every message, so with the live model it makes up almost two thirds of the bill. With the small one, the largest item is the web: one search costs as much as about 24 card drafts. Two settings keep the cost down: the judge model and a weekly limit on searches.

*Hosting.* The demo runs on free plans and costs nothing: Render for the server, Supabase for the copy of the data, Vercel for the flipbook, GitHub Actions for the builds. For a course that relies on it, a server that never sleeps, with 1 CPU, 2 GB of memory and a disk, costs about \$25 a month on Render @renderprice2026, and Supabase Pro \$25 @supabaseprice2026.

#ttable(columns: (2.6fr, 0.9fr, 0.9fr),
  th[A course with 30 groups of four, seven weeks], th[Small judge], th[Live judge],
  [Model calls], [\$154], [\$333],
  [Hosting for two months], [\$101], [\$101],
  [*Total*], [*\$255*], [*\$433*],
  [Per student], [\$2.12], [\$3.61],
)
#v(4pt)

The most uncertain figure is the number of messages: a group that writes twice as much doubles the judge's share. The cost of the live judge is scaled from the small one and has not been measured.

== Revenue model

Two options can coexist:

- *Free for groups, paid by institutions.* A group can add Cadence for free up to a weekly limit of messages read and web searches, the two items that weigh most. A university or a course buys a licence that removes the limit for all its groups and adds a private deployment in its own cloud region. The buyer pays for better group work, not for data: the licence gives no access to chats or to any measure of a student.
- *Community plan.* A course server or a student association installs Cadence once for all its channels, at a flat price per term. This fits Discord well, where a single course server often hosts every project group.

== Go-to-market

Evidence comes before money. A study with real groups (section 6.6) comes before any pricing; if groups keep Cadence and confirm its cards, a pilot with one course for a full term follows.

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
