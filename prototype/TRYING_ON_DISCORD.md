# Trying MULCA on Discord

> **Cadence (the group coordinator), for a group, no setup:**
> 1. In the web app, *Connect Slack or Discord* → **Add Cadence to Discord**,
>    pick your server, *Authorize*. Cadence says in the server how to start.
> 2. **Paste the web space's invite link** in the group's text channel.
>    Cadence answers "Linked to the web space".
> 3. **Voice:** in the same answer Cadence asks whether to listen to your
>    calls: press the button (one voice channel) or pick the channel in the
>    menu (several). It joins when someone is in the call, transcribes every
>    turn (`gpt-4o-transcribe`), shows it on the web as "Discord voice", and
>    turns decisions and tasks said aloud into cards. It speaks only when
>    called by name. `/coordinator voice` still works, e.g. after a restart.
>
> **Once, for whoever runs the server:** one Discord application for
> everyone. Set `DISCORD_BOT_TOKEN` (Bot page, *Reset Token*); the button reads the bot id from it (`DISCORD_CLIENT_ID` only to override:
> General Information, *Application ID*) in Render; turn
> on **Message Content Intent** and **Server Members Intent**. The web app's
> button is the bot's invite address with the permissions the coordinator
> and the voice call need (`mulca_discord/web/connect_routes.py`).
> NOT VERIFIED: voice on the Render server, which uses Azure
> (MUCA-Server `docs/coordinator/AZURE_SETUP.md`).
>
> **One conversation, everyone themselves (30/11):** messages written on the
> web or on Slack show in the Discord channel under their author's name and
> picture ("Ada Rossi · web"), through one webhook Cadence makes in the
> channel. It needs the **Manage Webhooks** permission, which the button now
> asks for. A server that added Cadence before: re-open *Add Cadence to
> Discord* once and authorize again (or give the Cadence role Manage
> Webhooks in that channel); until then copies stay one line by Cadence.
> Each member then presses **Connect Discord** in their profile on the web
> app: set `DISCORD_CLIENT_SECRET` (OAuth2 page, *Client Secret*) in Render
> and add the redirect `<CADENCE_PUBLIC_URL>/api/me/accounts/discord/callback`
> on the OAuth2 page.
>
> **Cadence's picture** is set by the bot itself when it starts.
>
> **Name and description, in one command:** `python -m mulca_discord.brand` shows
> what it would change, `python -m mulca_discord.brand --apply` sets the bot's
> name, picture and the application's description and icon (`mulca_discord/brand.py`).
>
> **Bot avatar (by hand, if you prefer):** Developer portal → your application → *General Information*
> → App Icon: upload `webapp/public/brand/cadence-bot.png`; on the *Bot*
> page set the username to **Cadence**.
>
> `/coordinator help` repeats this in Discord. The rest of this guide is the
> lab's MULCA voice setup and checks.

This guide takes you from nothing to MULCA talking in a Discord voice channel. It uses a private test server, linked to your own bot from Discord, so nobody else's setup is touched.

## 1. One-time setup (about 15 min)

1. **Create a test server.** In Discord, choose *Add a Server* → *Create My Own*. In it, create a text channel `#mulca-test` and a voice channel `MULCA voice`.
2. **Create the bot.** Go to <https://discord.com/developers/applications> and choose *New Application*.
   - On the **Bot** page, choose *Reset Token* and copy the token.
   - On the same page, turn on **Message Content Intent** and **Server Members Intent**.
3. **Invite the bot.** Go to **OAuth2 → URL Generator**.
   - Scopes: `bot` and `applications.commands` (for `/restart` and `/mulca`).
   - Permissions: View Channels, Send Messages, Read Message History, Connect, Speak, Use Voice Activity.
   - Open the generated URL and add the bot to the test server.
4. **Optional:** a second person, or a second account in a browser, for the multi-person steps.

## 2. Configuration

Create `.env`:

```bash
DISCORD_BOT_TOKEN=...
MULCA_VOICE_DEBUG_DIR=voice-debug
```

Which channels MULCA serves is set from Discord once the bot runs (step 3), and kept in `data/mulca.db` (git-ignored).

## 3. Start

1. **Start MUCA-Server.** It needs `OPENAI_API_KEY` in its environment or in `MUCA-Server/.env`:

   ```bash
   cd ../../MUCA-Server && python -m muca_server.run_server
   ```

2. **Start the bot:**

   ```bash
   python -m mulca_discord
   ```

3. **Link the channels.** In `#mulca-test`, type `/mulca link`, set `voice` to `MULCA voice` and `transcripts` to True (to see what MULCA says out loud), and send it. Only you see the reply.

4. **Optional: run the preflight check.** Stop the bot (Ctrl+C) first, since both would use the same bot account. Then, while you sit in `MULCA voice`:

   ```bash
   python -m mulca_discord.preflight --voice-test 10
   ```

   Every line should say PASS. Talk while it records, then listen to `voice-test/<your id>.wav`. **If it isn't clearly your voice, stop here** and see [Troubleshooting](#5-troubleshooting). Then start the bot again.

## 4. What to try

Watch the MUCA-Server terminal. For every turn it logs who spoke (the trigger variables) and the intervention decision.

| # | Do | Expect |
|---|---|---|
| 1 | Type `@mainllm say hi` in `#mulca-test` | A text reply. This is the forced path, which skips the intervention agent's judgement. |
| 2 | Join `MULCA voice` | The bot joins within about 1–2 s. |
| 3 | Talk for about 5 s about anything | The bot's log shows packet counters rising every 10 s, with `dave_failed=0`. `voice-debug/*.wav` sounds like you. MUCA-Server logs a turn under your name, and MULCA most likely stays quiet. |
| 4 | Say "Hey MULCA, what's the capital of France?" | A spoken answer within about 2–3 s. Its transcript appears in `#mulca-test`. |
| 5 | Say "MULCA, tell me a long story", then talk over it | MULCA stops within about 0.5 s. |
| 6 | Say a fact out loud, then type `@mainllm` and ask about it | The text reply knows the fact, because text and voice share one memory. |
| 7 | With a second person, take turns, then let one person dominate | Each turn is logged under the right name. Eventually `participation_equality` fires. |
| 8 | DM the bot: "what did we talk about in voice?" | "I don't take direct messages here": DMs are off by default. |
| 9 | In `#mulca-test`, run `/mulca dms enabled:True`, then DM the same question | A private reply that knows the group's recent talk. |
| 10 | Stop MUCA-Server with Ctrl+C, restart it, and keep talking | The bot reconnects and still remembers the fact from step 6. |
| 11 | Everyone leaves the voice channel | The bot leaves too. |

## 5. Troubleshooting

| Symptom | Likely cause | Look at |
|---|---|---|
| The preflight says intents are missing | A toggle on the portal's Bot page is off | Developer portal → Bot |
| The voice-test WAV is noise | DAVE frames were decoded without being decrypted | The `dave_failed` and `dave_passthrough` counters; `voice/capture.py` `_undo_dave` |
| The voice-test WAV is silent and `packets=0` | Voice receive isn't working | Run with `logging.DEBUG`; check the `discord-ext-voice-recv` version |
| MUCA-Server never logs a voice turn | The floor was never taken, or the provider's VAD never fired | Loudness of `voice-debug/*.wav` and its `.floor.txt`; `voice/synchronizer.py` threshold |
| A turn is logged, but MULCA doesn't answer | The intervention agent decided to say nothing | The "intervention decision" line; address MULCA by name |
| MULCA stopped answering, by text and voice | Its OpenAI connection ended and the session didn't recover | Type `/restart` in its channel; `/mulca status` shows the session; MUCA-Server's log |
| MULCA answers but can't be heard | The bot lacks Speak permission, or playback didn't start | Preflight permissions; `voice/bridge.py` `_ensure_playing` |
