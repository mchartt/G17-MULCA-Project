#import "../theme.typ": *

#chapter("Executive summary", lede: [Four peers, no manager, one chat: what Cadence does there and what we measured.])

*The problem.* A course project is usually run by three to five peers with no manager. A task is agreed in the chat and nobody takes it. One part waits on another and nobody notices until the last week. The same choice is argued again a week later. Collaborative cognitive load theory names this effort _transaction costs_: the working memory a group spends on communicating and coordinating instead of on the task @kirschner2018 @janssen2020.

*Our answer.* Cadence is a member of the group chat that does not wait to be called. It reads the conversation in the web app, in Discord or in Slack, and when it recognises one of four coordination gaps it steps in with one short card. The card says why Cadence is speaking ("Stepping in because…"), shows the chat lines it relies on, and proposes one thing: an owner and a date, a possible dependency, a way to close a decision, or one person to take a small job. *Nothing changes until a member confirms.* Members can also talk to Cadence directly: paste the assignment and get a charter, write the tasks and get a split by skills, ask for a catch-up or for the reason behind a past decision, or share a file or a photo and get what it changes in the plan as cards. When the work waits on a public fact that nobody in the chat knows, such as a price or a limit, Cadence looks it up on the web and answers with its sources.

*What makes it different.* @tab-competitors compares Cadence with the closest tools, from their official documentation of 14 December 2026. Slackbot acts on a trigger a user sets up @slackbot2026; Teams Facilitator works only inside scheduled meetings @msfacilitator2026; in Planner, Notion and Asana someone has to enter the dependencies @planner2026 @notiondeps2026 @asanadeps2026. None of them notices in the conversation that a task has no owner or that one piece of work waits on another, asks the group, and follows the work up to its date. Cadence does, on Discord, Slack and the web at once (chapter 7).

#v(4pt)
#wide(grid(columns: (1fr,) * 4, column-gutter: 3mm,
  ..(
    ("1,828", "automated tests passed on 22 December on server, channels and web app; none failed"),
    ("22 of 22", "runs where a dependency was expected got a dependency card, before and after the new prompt (section 6.3)"),
    ("5 → 1", "false dependency cards in 26 runs where none was expected; 0 in 7 runs on new domains, before and after"),
    ("≈ $0.003", "model cost of one card draft in the team's logged run of 15 November (estimate)"),
  ).map(((n, l)) => block(fill: violet-s, radius: 3pt, inset: (x: 8pt, top: 9pt, bottom: 9pt), width: 100%, height: 27mm, {
    set par(justify: false, first-line-indent: 0pt, leading: 0.5em)
    set text(hyphenate: false)
    box(text(font: sans, size: 19pt, weight: 600, fill: violet, tracking: -0.02em, n.replace(" ", "\u{00A0}")))
    v(5pt)
    text(font: sans, size: 7.4pt, fill: ink2, l)
  }))))
#v(4pt)

*Where we are.* On 22 December 2026 all 1,828 automated tests and all 28 browser tests passed (section 6.2). The four of us used Cadence as a group on the web, Discord and Slack with the real models, and on 21 December a blocker said aloud in a Discord call became a card (section 6.5). A busy group costs about \$1.60 a week in model calls, by our estimate (section 9.3). On 13 January 2027 other groups of the course try it in a joint session at the i3lab, which tests whether each strategy steps in at the right moment and has its effect. The next step is a study with four to six groups over a full course project (chapter 8).
