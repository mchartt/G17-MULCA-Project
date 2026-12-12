#import "../theme.typ": *

#chapter("Executive summary", lede: [Cadence in one page: the problem, the answer, what works today and what we still do not know.])

*The problem.* A course project is usually run by three to five peers with no manager. The work itself is rarely the hard part; the coordination around it is. A task is agreed in the chat and nobody takes it. One part waits on another and nobody notices until the last week. The same choice comes back three times. Organising falls on whoever worries most. Collaborative cognitive load theory names this effort _transaction costs_: the working memory a group spends on communicating and coordinating instead of on the task @kirschner2018 @janssen2020.

*Our answer.* Cadence is a member of the group chat that does not wait to be called. It reads the conversation in the web app, in Discord or in Slack, and when it recognises one of a few coordination gaps it steps in with one short card. The card says why Cadence is speaking ("Stepping in because…"), shows the chat lines it relies on, and proposes one thing: an owner and a date, a possible dependency, a way to close a decision, or one person to take a small job. *Nothing changes until a member clicks.* Members can also talk to Cadence directly: paste the assignment and get a charter, write the tasks and get a split by skills, ask for a catch-up or for the reason behind a past decision.

*What makes it different.* We checked the closest tools on 10 December 2026. Slackbot can add action items with suggested owners, but only from triggers a user configures, inside Slack @slackbot2026. Teams Facilitator captures tasks and decisions, but only inside Teams meetings and with a Copilot licence @msfacilitator2026. We did not find a tool that steps in from ordinary chat without set-up, keeps one plan across Discord, Slack and web, and leaves every change to a member's click. This combination is Cadence's onliness (chapter 7).

#v(4pt)
#wide(grid(columns: (1fr,) * 4, column-gutter: 3mm,
  ..(
    ("1,522", "unit and integration tests passed on 10 Dec; 2 failed, and 5 of 17 browser tests timed out (chapter 6)"),
    ("22 of 22", "dependency cards written when one was expected (dev set, 2 runs), before and after the CS7 change"),
    ("5 → 1", "false dependency cards in 26 runs of 9 cases where none was expected (dev set), after one prompt change"),
    ("≈ $0.003", "model cost of one card draft in the team's logged run of 15 November (estimate)"),
  ).map(((n, l)) => block(fill: violet-s, radius: 3pt, inset: (x: 8pt, top: 9pt, bottom: 9pt), width: 100%, height: 27mm, {
    set par(justify: false, first-line-indent: 0pt, leading: 0.5em)
    set text(hyphenate: false)
    box(text(font: sans, size: 19pt, weight: 600, fill: violet, tracking: -0.02em, n.replace(" ", "\u{00A0}")))
    v(5pt)
    text(font: sans, size: 7.4pt, fill: ink2, l)
  }))))
#v(4pt)

*Where we are.* The rules, the cards and the confirm gate are covered by automated tests on the server, the channel clients and the web app. The real models were tested on written corpora, in live runs by the team and by four friends who used it for two weeks on their own Discord project (chapters 4 and 6). They told us informally that they found it helpful and not intrusive, and asked for web search and documents. The next steps are a study with real groups over a full project, to measure how much coordination effort Cadence saves, voice meetings and a persistent deployment (chapter 8).
