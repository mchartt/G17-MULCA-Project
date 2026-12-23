<p align="center">
  <a href="https://cadence-coordinator.onrender.com"><img src="documentation/assets/readme/cover.png" alt="Cadence. Your group talks. Cadence keeps it moving. On a laptop, Cadence proposes an owner and a date for a task that nobody took." width="100%"></a>
</p>

<p align="center">
  <a href="https://cadence-coordinator.onrender.com"><b>Open Cadence</b></a> &nbsp;|&nbsp;
  <a href="documentation/output/documentation.pdf">Documentation</a> &nbsp;|&nbsp;
  <a href="https://cadence-flipbook.vercel.app">Flipbook</a> &nbsp;|&nbsp;
  <a href="presentation/Cadence_G17_Final_Presentation.pdf">Presentation</a> &nbsp;|&nbsp;
  <a href="https://github.com/mchartt/G17-MULCA-Server">Server repository</a>
</p>

<p align="center">
  <a href="https://github.com/mchartt/G17-MULCA-Project/actions/workflows/ci.yml"><img src="https://github.com/mchartt/G17-MULCA-Project/actions/workflows/ci.yml/badge.svg?branch=gitlab-dev" alt="CI status"></a>
</p>

# Cadence

Cadence is a coordinator for student project groups that have no leader. It sits in the group's chat, on the web, on Discord or on Slack, and notices what slips through: a task that everybody agreed on and nobody took, work that waits on other work, a choice that keeps coming back. It then posts one short card with a proposal and the reason for it.

**The agent proposes. The team decides.** Nothing in the plan changes until a member confirms.

Cadence is the project of Group 17, Ctrl+Alt+Design, for the Advanced User Interfaces course at Politecnico di Milano (2026–27).

> The live app runs on free hosting that sleeps after fifteen minutes without visits, so the first page can take a while to open.

## What it does

### It steps in on its own

| When the group… | Cadence proposes | It stays silent when |
|---|---|---|
| agrees on a piece of work and moves on | an **owner and a date**, from the members' skills and free hours | someone already said "I'll do it" |
| plans work that needs something not ready | a question about the **dependency**, with ways around it | the plan already records the link |
| keeps coming back to the same choice | one button per **option**, with the members' own arguments | fewer than two members discussed it |
| argues again about a closed decision | **keep or reopen** it, with the reason saved at the time | someone only mentions the decision |
| discusses a small job at length | that **one person takes it**, without naming anybody | the job is not small, or is taken |
| lacks a public fact the work depends on | a **sourced answer** from the web | somebody answers, or offers to look it up |
| does not know how to go on | **one idea**, easy to refuse | somebody is already proposing something |

It also asks a task's owner how it is going, about a day before the date, and checks the plan for work that is late or at risk.

### It answers when called

Write "Cadence, …" or mention it, in Italian or English:

- **Start a project.** Paste the assignment and get a charter with goal, deliverables and milestones. List the tasks and get a proposed owner for each.
- **Ask.** "What is still open before Wednesday?", "Why did we choose Google Slides?". Answers come from the saved plan and the decision log.
- **Share files.** PDF, Word, PowerPoint, Excel, text and photos, a whiteboard included. What changes the plan comes back as cards to confirm.
- **Catch up.** Decisions, tasks and messages since your last visit.
- **Ask for quiet.** "Cadence, stay quiet for a bit" stops everything unsolicited for two hours.

On Discord it can also join the voice call: it listens, transcribes and never speaks.

### The rules it follows

They are checked by code, not left to a prompt:

- **Every change needs a click.** The first valid click wins and is saved in one transaction.
- **Every card explains itself.** _Why?_ shows the chat lines behind it.
- **It speaks rarely.** At least 10 messages and 5 minutes pass between unsolicited cards. For a need the group has just stated the gap is shorter: 4 messages and 2 minutes, or 2 messages and 60 seconds for a blocker.
- **It lets people answer first.** A card waits for 8 seconds of silence.
- **It can be put off.** _Not now_ silences that topic for 30 minutes.
- **It never scores people.** The weekly reflection is about the group, and no per-person figure is computed.

## Screens

Screens of the current web app. The group, its messages and the text of the cards are written for the pictures.

<p align="center"><img src="documentation/assets/readme/mac-dependencies.png" alt="The dependencies page: the tasks of the plan as notes, with arrows from each task to the work it waits for" width="100%"></p>
<p align="center"><b>Dependencies.</b> What waits on what. Links that Cadence only suspects stay dashed until a member confirms them.</p>

<table>
  <tr>
    <td width="50%"><img src="documentation/assets/readme/mac-owner-and-date.png" alt="A card in the group chat that proposes an owner and a date for a task, with Confirm, I'll take it and Reject"><br><b>Give work an owner.</b> A member confirms, takes the task or rejects the card.</td>
    <td width="50%"><img src="documentation/assets/readme/mac-decision.png" alt="A decision card in the group chat with one button for each option"><br><b>Close a decision.</b> The options and arguments are the ones members wrote.</td>
  </tr>
  <tr>
    <td width="50%"><img src="documentation/assets/readme/mac-web-sources.png" alt="An answer from the web in the group chat, with the panel of its sources open"><br><b>Look up a fact.</b> Each statement links to the page it comes from.</td>
    <td width="50%"><img src="documentation/assets/readme/mac-tasks.png" alt="The tasks page with owners and dates"><br><b>Tasks.</b> Owner, date and progress of what the group confirmed.</td>
  </tr>
  <tr>
    <td width="50%"><img src="documentation/assets/readme/mac-library.png" alt="The library with the documents of the project"><br><b>Library.</b> The group's files, with who added them and when.</td>
    <td width="50%"><img src="documentation/assets/readme/mac-reflection.png" alt="The weekly reflection with figures about the whole group"><br><b>Reflection.</b> The week of the group: done, decided, slipped.</td>
  </tr>
</table>

### On Discord and Slack

Paste the space's invite link in a channel and the channel joins the same project. A card confirmed on Slack is confirmed on Discord and on the web too. These two are the same check-in on the team's own server and workspace, on 10 December 2026.

<p align="center">
  <img src="documentation/assets/screenshots/live-channels/discord-checkin-cadence-avatar.png" alt="A Cadence check-in card on Discord" width="100%">
  <img src="documentation/assets/screenshots/live-channels/slack-checkin-cadence-avatar.png" alt="The same check-in card on Slack" width="100%">
</p>

## How it works

<p align="center"><img src="documentation/diagrams/v2/architecture.png" alt="Architecture: web app, Discord and Slack reach MUCA-Server through the channel adapters. Judge, proactive bridge, card writer and confirm gate follow each other, and only the confirm gate writes to the store." width="760"></p>

1. **The adapters** (MULCA, this repository) turn the messages of each channel into the same events, and Cadence's cards into native ones.
2. **The judge**, a fast model, reads each turn and picks one strategy or silence. Most turns end in silence.
3. **The proactive bridge** applies fifteen rules in code: spacing, pauses, topics put aside, things the plan already records.
4. **The writer**, a stronger model, drafts the card in a strict JSON format. The server checks that every quoted line, person and task exists. An invalid draft gets one retry, then silence.
5. **The confirm gate** is the only part that writes to the plan. It checks who clicked and whether the change still fits.

| Part | Technology |
|---|---|
| Web app | React 19, TypeScript, Vite |
| Adapters | Python 3.11, FastAPI, discord.py, slack_sdk |
| Server | Python 3.11, FastAPI, WebSocket, pydantic, SQLite |
| Models online | Azure OpenAI: `gpt-realtime-2.1` (judge), `gpt-6.2-sol` (writer and web search), `gpt-6-luna` (summaries), `gpt-4o-transcribe` (voice) |
| Hosting | One Docker container on Render, built by GitHub Actions; data copied to Supabase Storage |

Cadence extends [MUCA-Server](https://github.com/rivaPolimi/MUCA-Server) and [MULCA](https://github.com/tmschoegje/MULCA), the multi-user agent of the course lab. With `MUCA_COORDINATOR_ENABLED` off, the server behaves like the lab's original, and a test checks it.

## Run it

You need an API key of OpenAI or Azure OpenAI. To look around without one, use the [offline demo](#offline-demo).

### With Docker

The image holds the web app, the adapters and the server:

```bash
docker run -p 8080:8080 -e PORT=8080 \
  -e OPENAI_API_KEY=<your key> \
  -e MUCA_COORDINATOR_ENABLED=true \
  -v cadence-data:/data \
  ghcr.io/mchartt/g17-mulca-project:gitlab-dev
```

Open <http://localhost:8080>, create a space and send the invite link to the group.

### From source

You need Python 3.11 and Node 22. The two repositories must sit side by side, and the server's folder must be called `MUCA-Server`.

```bash
git clone https://github.com/mchartt/G17-MULCA-Project.git
git clone https://github.com/mchartt/G17-MULCA-Server.git MUCA-Server

python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -e "./MUCA-Server[server,openai,storage,dev]"

cd G17-MULCA-Project/prototype
pip install -r requirements-dev.txt
cd webapp
npm ci
npm run build
```

Create `MUCA-Server/.env`:

```ini
OPENAI_API_KEY=<your key>
MUCA_COORDINATOR_ENABLED=true
```

Then start the two processes, each in its own terminal with the environment active:

```bash
cd MUCA-Server && python -m muca_server.run_server
```

```bash
cd G17-MULCA-Project/prototype && python -m mulca_discord.web
```

The app is at <http://127.0.0.1:8080>. While working on the interface, `npm run dev` in `prototype/webapp` adds hot reload on port 5173.

### Offline demo

After the installation above, this starts everything in one process, without a key and at no cost. The model is replaced by scripted answers; rules, cards and confirmation are the real code.

```bash
cd G17-MULCA-Project/prototype && python webapp/e2e/fake_stack.py
```

The app is at <http://127.0.0.1:8090>.

### Settings

| Variable | What it does |
|---|---|
| `MUCA_COORDINATOR_ENABLED` | Turns Cadence on. Off by default. |
| `OPENAI_API_KEY` | Key for OpenAI. |
| `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY` | Use Azure OpenAI instead; both are needed. Deployments must have the names of the models ([guide](vendor/muca-server/docs/coordinator/AZURE_SETUP.md)). |
| `MUCA_COORDINATOR_MODEL` | Model that writes the cards. Default `gpt-4o`; the live app uses `gpt-6.2-sol`. |
| `MUCA_INTERVENTION_MODEL` | Model of the judge. Default `gpt-realtime-2.1-mini`; the live app uses `gpt-realtime-2.1`. |
| `MUCA_COORDINATOR_WEB_RESEARCH` | Lets Cadence look up public facts. Off by default. |
| `MUCA_COORDINATOR_CHECKIN_HOURS` | Hours between automatic check-ins. None by default. |
| `DISCORD_BOT_TOKEN` | Starts the Discord bot in the container. |
| `SLACK_APP_TOKEN`, `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET` | Start the Slack app in the container. |

[`render.yaml`](render.yaml) lists every variable of the live app. The guides for [Discord](prototype/TRYING_ON_DISCORD.md) and [Slack](prototype/SLACK_SETUP.md) cover the channels.

### Deployment

Every merge into `gitlab-dev` runs the tests, builds the image, checks that it starts, publishes it and puts it online. The steps to set it up are at the top of [`render.yaml`](render.yaml). The image uses the copy of the server in `vendor/muca-server`, which [`update-vendor.sh`](deploy/render/update-vendor.sh) refreshes.

## Tests and evaluation

| Suite | Command | Result |
|---|---|---|
| Server | `cd MUCA-Server && python -m pytest` | 1,077 passed, 1 failed |
| Web, Discord and Slack adapters | `cd prototype && python -m pytest` | 565 passed, 1 skipped |
| Web app | `cd prototype/webapp && npm test` | 216 passed |
| Browser, on the offline demo | `cd prototype/webapp && npm run e2e` | 28 passed |

Run on 23 December 2026, commit `a3dcc99`, with Python 3.11 and Node 22. The failing server test is a timing test of the lab's voice assistant, which the CI leaves out. The CI runs the first three suites; the browser one is run by hand and needs `npx playwright install chromium` once.

These suites use scripted model answers. The behaviour of the real models was measured apart, on written cases:

| What was measured | Result |
|---|---|
| Dependency cards where one was expected (`gpt-6.1-sol`, 27 November) | 22 of 22 runs |
| Dependency cards where none was expected, before and after the new instructions (same runs) | 5 of 26, then 1 of 26 |
| Facts from the web that are correct (`gpt-6.2-sol`, 22 December, 40 unseen scenarios) | 84 of 88 |
| The same facts backed by the page they cite | 51 of 63, below the target of 95% |
| Live app, agreed work with no owner (22 December, simulated groups): card within a minute | 17 of 19 |

Chapter 6 of the [documentation](documentation/output/documentation.pdf) gives methods, failures and the protocol of the next study. So far only the team has used Cadence as a group. Other course groups try it on 13 January 2027.

## Limits

- **Answers from the web are slow**: 18.8 seconds at the median.
- **The judge reads one channel at a time.** A gap that shows only by reading Discord and Slack together is missed.
- **Voice works on Discord only**, and was tried live by one person. Slack does not let bots join huddles.
- **The live app is a demo set-up.** It shares one model quota among all groups, and a sudden stop can lose the last minute of data.
- **Messages go to the model provider.** To write a card, the last 20 messages of the channel and the plan are sent to Azure OpenAI.

## Repository

```text
prototype/
  mulca_discord/       channel adapters: web/, slack/, voice/, coordinator/ (cards and commands)
  webapp/              the web app, with its browser tests in e2e/
  tests/               tests of the adapters
vendor/muca-server/    copy of MUCA-Server used online; the coordinator is in
                       muca_server/cognition/coordination/
deploy/                Render image and start-up; the lab's Docker Swarm set-up
documentation/         final document, diagrams, evaluation data, flipbook
presentation/          final slides and their source
BLUEPRINT.md           design of the lab's MULCA agent
```

| To learn about | Read |
|---|---|
| The whole project: needs, design, evaluation | [Documentation](documentation/output/documentation.pdf) |
| The coordinator, file by file | [`coordination/INDICE.md`](vendor/muca-server/muca_server/cognition/coordination/INDICE.md) |
| The messages between adapters and server | [`PROTOCOL.md`](vendor/muca-server/docs/PROTOCOL.md) |
| Evaluation logs of the real models | [`docs/coordinator/`](vendor/muca-server/docs/coordinator/INDICE.md) |
| The lab's Discord bot and its commands | [`prototype/README.md`](prototype/README.md) |
| New strategies, personas and tasks | [`CONTRIBUTING.md`](prototype/CONTRIBUTING.md) |

Changes to the server go to [G17-MULCA-Server](https://github.com/mchartt/G17-MULCA-Server) first, then into the copy.

## Team

**Ctrl+Alt+Design**: Matteo Cesandri, Francesco Giuseppe Orlando, Matias Chialva and Gabriele Nicolò.

Course of Prof. Franca Garzotto, tutor Thomas Schoegje. Cadence is built on MUCA-Server and MULCA by the i3Lab of Politecnico di Milano.
