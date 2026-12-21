#import "../theme.typ": *

#chapter("Executive summary", lede: [Four peers, no manager, one chat: what Cadence does there and what we measured.])

*The problem.* A course project is usually run by three to five peers with no manager. A task is agreed in the chat and nobody takes it. One part waits on another and nobody notices until the last week. The same choice is argued again a week later. Collaborative cognitive load theory names this effort _transaction costs_: the working memory a group spends on communicating and coordinating instead of on the task @kirschner2018 @janssen2020.

*Our answer.* Cadence is a member of the group chat that does not wait to be called. It reads the conversation in the web app, in Discord or in Slack, and when it recognises one of four coordination gaps it steps in with one short card. The card says why Cadence is speaking ("Stepping in because…"), shows the chat lines it relies on, and proposes one thing: an owner and a date, a possible dependency, a way to close a decision, or one person to take a small job. *Nothing changes until a member confirms.* Members can also talk to Cadence directly: paste the assignment and get a charter, write the tasks and get a split by skills, ask for a catch-up or for the reason behind a past decision.

*What makes it different.* We read the official documentation of the closest tools on 14 December 2026 (@tab-competitors). Slackbot adds action items with suggested owners, but only on a trigger a user sets up @slackbot2026; Teams Facilitator captures tasks only inside scheduled Teams meetings @msfacilitator2026; Planner, Notion and Asana draw dependencies on a timeline, but someone has to enter them @planner2026 @notiondeps2026 @asanadeps2026. None of them notices in the conversation that a task has no owner or that one piece of work waits on another, asks the group, and then follows the work up to its date. Cadence does, in Discord, Slack and the web at once, and changes the plan only after a member confirms (chapter 7).

#v(4pt)
#wide(grid(columns: (1fr,) * 4, column-gutter: 3mm,
  ..(
    ("1,523", "automated tests passed on 14 December, on the server, the Discord and Slack clients and the web app; 1 failed"),
    ("22 of 22", "runs where a dependency was expected got a dependency card, before and after we rewrote its prompt (section 6.3)"),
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

*Where we are.* On 14 December 2026, 1,523 automated tests on the server, the Discord and Slack clients and the web app passed and 1 failed; they check, among other things, that a card cites only real chat lines and that the plan changes only after a member confirms. Of the 17 browser tests, 11 passed; 5 check rules and wording that the team changed after writing them, and 1 found two colours in the chat below the WCAG contrast ratio (section 6.2). The four of us used Cadence as a group on the web, Discord and Slack with the real models; these sessions found the bugs we fixed on 14 December (section 6.5). On 13 January 2027 other groups of the course try it in a joint session at the i3lab, which tests whether each strategy steps in at the right moment and has the effect it is meant to have. The next steps (chapter 8) are a study with four to six groups over a full course project, to measure how much coordination effort Cadence saves, then web search, documents drafted from the plan and a persistent deployment.
