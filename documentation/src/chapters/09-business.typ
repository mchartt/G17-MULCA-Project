#import "../theme.typ": *

#chapter("Business perspectives", lede: [How Cadence could live after the course: who would use it, what it costs to run, how it could pay for itself, and what could go wrong.], short: "Business perspectives")

== The opportunity

Group projects are a fixed part of university courses, and every one of them has the coordination problems of chapter 2. The tools students use to talk are already chosen: Discord and Slack servers for courses and student associations, WhatsApp groups, sometimes Teams. AI features for coordination are arriving in these tools, but they are built for companies. Slackbot's event-triggered tasks and Teams Facilitator are sold with business plans and licences @slackbot2026 @msfacilitator2026, and they assume a team with a manager and a meeting culture. A group of four students with no budget and no boss is not their customer.

Cadence fits in that gap: a coordinator that joins the group where it already talks, needs no set-up beyond a link, and treats the members as equals.

== Customers and users

#wide(grid(columns: (1fr, 1fr, 1fr), column-gutter: 4mm,
  panel(title: [Students (users)])[Groups of three to five working on a course project for three to eight weeks. They decide whether Cadence stays in the chat. They will not pay much, and they leave at the first sign of being watched.],
  panel(title: [Universities and courses (payers)])[Course coordinators and teaching and learning units that want group work to run better without reading the groups' chats. Cadence's rule of no individual scores and no reports is a condition for students to accept it, and it also keeps the institution out of their conversation.],
  panel(title: [Student communities (channel)])[Course Discord servers, student associations and hackathon organisers. They already host many groups in one place and can add Cadence to all of them at once.],
))

== Cost to run

The model cost of one card is small. In the team's logged live run of 15 November, each card draft cost between \$0.0027 and \$0.0039, and the judge cost about \$0.0005 per message; the whole run cost about \$0.01. The plan-opener run of 19 November cost about \$0.054 in total. These figures come from the server's own cost estimate per call, based on the providers' list prices; we did not check them against an Azure invoice.

With these numbers we can estimate one group-week. A busy group writing 300 messages a week, with ten cards, costs about 300 × \$0.0005 + 10 × \$0.0035 ≈ *\$0.19 per week* in model calls. A seven-week project is then under \$1.50 per group. This is our estimate from logged prices and an assumed message volume, not a measured average; voice transcription and catch-up summaries would add to it.

Hosting is the other cost: the demo runs on free tiers (Vercel, Render), while real use needs an always-on server and a managed database.

== Revenue model

We see two options, which can coexist:

- *Free for groups, paid by institutions.* A group can add Cadence for free up to a limit of cards per week. A university or a course buys a licence that removes the limit for all its groups and adds a private deployment in its own cloud region. The buyer pays for better group work, not for data: the licence gives no access to chats or to any measure of a student.
- *Community plan.* A course server or a student association installs Cadence once for all its channels, at a flat price per term. This fits Discord well, where a single course server often hosts every project group.

== Go-to-market

The order matters: first evidence, then money. A study with real groups (chapter 8) comes before any pricing; if groups keep Cadence and confirm its cards, a pilot with one course for a full term follows.

1. *Open release.* Publish the code as open source, so that teachers and student developers can try it and trust what it does with their chats.
2. *Course servers first.* Offer Cadence to the Discord servers of a few courses at Politecnico di Milano, where the team studies, and run the study of chapter 8 there.
3. *App directories.* List the Slack app and the Discord bot in their official directories, with the web app as the place where a group sees its plan.
4. *Teaching staff.* Present the results to teaching and learning units, with the privacy design as the main argument.

== Risks

#wide(ttable(columns: (1fr, 2fr),
  th[Risk], th[What we would do],
  [Big platforms add the same thing. Slack and Microsoft are moving towards proactive agents @slackbot2026 @msfacilitator2026.], [Stay where they are not: peer groups, Discord, several apps at once, no manager.],
  [Students feel watched and remove the bot.], [Keep the rules that are already in the product: no scores, no reports, _Not now_ on every card, a clear data notice. Measure removals in the study.],
  [Platform rules: on Discord, reading messages is a privileged permission, reviewed above 10,000 users and renewed yearly @discordintent2026.], [Prepare the review early, with the privacy notice and the data flows of chapter 5.],
  [Wrong cards erode trust.], [Keep silence as the default, improve the strategies on written corpora before each release, and track turned-down and expired cards per strategy.],
  [Model prices or availability change.], [The judge and the writer are separate settings; a cheaper or stronger model can be swapped without changing the strategies.],
  [Data protection for European students.], [Move the models to EU Data Zone deployments: today the Azure resource is in France Central, but its Global Standard deployments may process data outside the EU. Delete a space's data when the group deletes the space.],
))
