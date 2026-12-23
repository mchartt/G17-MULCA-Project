// Captures authentic screenshots of the current Cadence web app for the book.
// Runs against doc_stack.py (real app + real server rules, scripted model text).
// Run from prototype/webapp, where Playwright is installed:
//   node ../../documentation/scripts/capture/capture.mjs <outDir>   (CHROME and BASE env vars)
// DOCS is the folder made by sample_documents.py: its files go in the Library.
// The browser takes its clock from the stack, which runs on the day of the story.
import { createRequire } from "node:module";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(`${process.cwd()}/`)("@playwright/test");

const out = process.argv[2];
mkdirSync(out, { recursive: true });
const BASE = process.env.BASE ?? "http://127.0.0.1:8190";
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const log = [];
const vp = { width: 1440, height: 900 };
let n = 0;
async function ctx(viewport = vp) {
  const c = await browser.newContext({ viewport, deviceScaleFactor: 2, reducedMotion: "reduce", locale: "en-GB", timezoneId: "Europe/Rome" });
  await c.clock.install({ time: new Date((await fetch(BASE)).headers.get("date")) });
  c.setDefaultTimeout(10000);
  return c.newPage();
}
async function shot(page, name, opts = {}) {
  await page.waitForTimeout(opts.wait ?? 700);
  const path = `${out}/${name}.png`;
  if (opts.locator) await opts.locator.screenshot({ path });
  else await page.screenshot({ path, fullPage: !!opts.full });
  log.push({ name, url: page.url(), at: new Date().toISOString() });
  console.log("shot", name);
}
// The same screen, as tall as the browser window of the laptop mockup (devices_v2/make.py).
async function fit(page, name, target) {
  await page.setViewportSize({ width: 1440, height: 858 });
  await page.waitForTimeout(500);
  if (target) await target.scrollIntoViewIfNeeded();
  await shot(page, `${name}-fit`);
  await page.setViewportSize(vp);
  await page.waitForTimeout(500);
}
async function step(label, fn) {
  try { await fn(); } catch (e) { console.log("STEP FAILED", label, String(e).split("\n").slice(0, 3).join(" ")); log.push({ failed: label, error: String(e).split("\n")[0] }); }
}
let counter = 0;
async function signUp(page, name, { skip = true } = {}) {
  counter += 1;
  await page.getByRole("tab", { name: "Create an account" }).click();
  await page.locator("#a-name").fill(name);
  await page.locator("#a-email").fill(`${name.toLowerCase()}-${Date.now()}-${counter}@example.org`);
  await page.locator("#a-password").fill("correct horse battery");
  await page.getByLabel("I have read this and I agree").check();
  await page.getByRole("button", { name: "Create my account" }).click();
  if (skip) {
    await page.getByRole("button", { name: "Skip for now" }).click();
    await page.getByRole("button", { name: "New project" }).waitFor();
    await page.evaluate(() => localStorage.setItem("cadence:tour", "done"));
  }
}
async function say(page, text) {
  await page.getByLabel("Message to the group").fill(text);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(350);
}
async function quick(page, label) {
  const t = page.getByRole("button", { name: "Quick access", exact: true });
  if ((await t.getAttribute("aria-expanded")) !== "true") await t.click();
  await page.getByRole("complementary", { name: "Quick access" }).getByRole("button", { name: new RegExp(`^${label}`) }).click();
}
async function showPage(page, name) {
  await page.getByRole("list", { name: "Pages" }).getByRole("button", { name, exact: true }).click();
}
async function profile(page, discipline, skills, hours) {
  await page.getByRole("button", { name: /profile/i }).first().click().catch(() => {});
}

// ---------- 1. Public pages ----------
const sara = await ctx();
await step("landing", async () => {
  await sara.goto(BASE + "/");
  await sara.waitForTimeout(2500);
  await shot(sara, "01-landing-hero");
});
await step("login", async () => {
  await sara.goto(BASE + "/login");
  await sara.waitForTimeout(800);
  await shot(sara, "02-login");
  await sara.getByRole("tab", { name: "Create an account" }).click();
  await shot(sara, "03-create-account");
});
await step("signup-guided", async () => {
  await signUp(sara, "Sara", { skip: false });
  await sara.waitForTimeout(1200);
  await shot(sara, "04-guided-setup");
  await sara.getByRole("button", { name: "Skip for now" }).click();
  await sara.getByRole("button", { name: "New project" }).waitFor();
  await sara.evaluate(() => localStorage.setItem("cadence:tour", "done"));
  await shot(sara, "05-home");
});
let code = "";
await step("create space", async () => {
  await sara.getByRole("button", { name: "New project" }).click();
  await sara.waitForTimeout(600);
  await shot(sara, "06-new-project");
  await sara.locator("#c-project").fill("HCI oral exam");
  await sara.getByRole("button", { name: "Create the space" }).click();
  await sara.getByRole("heading", { name: "HCI oral exam" }).waitFor();
  code = (await sara.locator(".invite code").textContent()).trim();
  await shot(sara, "07-new-space-setup");
});
// Sara's profile from the setup steps
await step("sara profile", async () => {
  const steps = sara.locator(".setup");
  await steps.getByRole("button", { name: "I'll do it later" }).click();
  await steps.getByRole("button", { name: "Add my profile" }).click();
  await sara.locator("#p-discipline").fill("Computer Science and Engineering");
  await sara.locator("#p-skills").fill("literature reviews, academic writing, statistics");
  await sara.locator("#p-hours").fill("8");
  await shot(sara, "08-profile-form");
  await sara.getByRole("button", { name: "Save profile" }).click();
  await sara.getByRole("button", { name: "Close" }).click();
});
// ---------- 2. Members join ----------
const luca = await ctx();
const giulia = await ctx();
for (const [p, name, disc, skills, hours] of [[luca, "Luca", "Product design", "slide design, Figma, storytelling", "6"], [giulia, "Giulia", "Computer Science and Engineering", "React, TypeScript, live demos", "7"]]) {
  await step("join " + name, async () => {
    await p.goto(`${BASE}/?code=${code}`);
    await p.waitForTimeout(800);
    if (name === "Luca") await shot(p, "09-join-invite");
    await signUp(p, name);
    await p.getByRole("button", { name: "Join the space" }).click();
    await p.locator(".members").waitFor();
    await p.waitForTimeout(600);
    const steps = p.locator(".setup");
    if (await steps.count()) {
      const later = steps.getByRole("button", { name: "I'll do it later" });
      if (await later.count()) await later.click();
      const add = steps.getByRole("button", { name: "Add my profile" });
      if (await add.count()) {
        await add.click();
        await p.locator("#p-discipline").fill(disc);
        await p.locator("#p-skills").fill(skills);
        await p.locator("#p-hours").fill(hours);
        await p.getByRole("button", { name: "Save profile" }).click();
        await p.getByRole("button", { name: "Close" }).click();
      }
    }
  });
}
// ---------- 3. Kickoff: brief -> charter ----------
await step("brief", async () => {
  await sara.waitForTimeout(800);
  await shot(sara, "10-console-members");
  const steps = sara.locator(".setup");
  await steps.getByRole("button", { name: /Paste the brief or upload the file/ }).click();
  await sara.locator("#kickoff-text").fill("Course: Human-Computer Interaction. Oral exam, group of three. Prepare a 20-minute presentation on collaborative cognitive load theory with a live demo of your study app, a slide deck (max 15 slides) and a one-page handout with references. Presentations on 18 December 2026; slides draft to the tutor by 15 December.");
  await shot(sara, "11-brief-dialog");
  await sara.locator("dialog[open] button[type=submit]").click();
  await sara.waitForTimeout(1500);
  const card = sara.locator(".card", { hasText: "Project charter" }).first();
  await card.scrollIntoViewIfNeeded();
  await shot(sara, "12-charter-card");
  await shot(sara, "12b-charter-card-crop", { locator: card });
  await luca.locator(".card", { hasText: "Project charter" }).first().getByRole("button", { name: "Confirm" }).click();
  await sara.waitForTimeout(1200);
  await shot(sara, "13-charter-confirmed-crop", { locator: card });
  await shot(sara, "13b-after-charter");
});
// ---------- 4. Plan: tasks -> owners ----------
await step("plan", async () => {
  await sara.getByLabel("Message to the group").fill("/planning Literature review on collaborative cognitive load; Slides deck; Live demo of the study app; Handout with references; Full rehearsal");
  await shot(sara, "14-planning-command");
  await sara.keyboard.press("Enter");
  await sara.waitForTimeout(2000);
  const card = sara.locator(".card", { hasText: "who does what" }).last();
  await card.scrollIntoViewIfNeeded();
  await shot(sara, "15-plan-card");
  await shot(sara, "15b-plan-card-crop", { locator: card });
  await giulia.locator(".card", { hasText: "who does what" }).last().getByRole("button", { name: "Confirm" }).click();
  await sara.waitForTimeout(1200);
  await shot(sara, "15c-plan-confirmed-crop", { locator: card });
});
// ---------- 5. Proactive cards ----------
await step("cs5", async () => {
  await sara.waitForTimeout(25000); // let the plan opener window close (R8)
  await say(luca, "For the theory slide we need two or three solid sources");
  await say(giulia, "Agreed, the examiners always ask where the claims come from");
  await say(luca, "Ok so that part is agreed, but nobody has taken it yet");
  await sara.waitForTimeout(2000);
  const card = sara.locator(".card", { hasText: "Collect the sources" }).last();
  await card.scrollIntoViewIfNeeded();
  await shot(sara, "16-cs5-owner-card");
  await fit(sara, "16-cs5-owner-card", card);
  await sara.setViewportSize({ width: 390, height: 844 });
  await sara.waitForTimeout(800);
  await sara.locator(".card", { hasText: "Collect the sources" }).last().scrollIntoViewIfNeeded();
  await sara.evaluate(() => window.scrollBy(0, 0));
  await shot(sara, "m-cs5-card");
  await sara.setViewportSize(vp);
  await sara.waitForTimeout(800);
  await card.getByRole("button", { name: "Why?" }).click();
  await sara.waitForTimeout(500);
  await shot(sara, "17-cs5-why-crop", { locator: card });
  await sara.locator(".card", { hasText: "Collect the sources" }).last().getByRole("button", { name: "Confirm" }).click().catch(async () => {
    await card.getByRole("button", { name: "I'll take it" }).click();
  });
  await sara.waitForTimeout(1000);
  await shot(sara, "18-cs5-confirmed-crop", { locator: card });
});
await step("cs7", async () => {
  await say(luca, "Sources are in, thanks Sara");
  await say(giulia, "Nice. Let's lock the rehearsal too");
  await sara.waitForTimeout(3500);
  await say(giulia, "I'll book room B4 for the rehearsal on Wednesday afternoon");
  await say(sara, "Perfect, Wednesday works for me");
  await sara.waitForTimeout(2500);
  const card = sara.locator(".card", { hasText: "Possible dependency" }).last();
  await card.scrollIntoViewIfNeeded();
  await shot(sara, "19-cs7-dependency-card");
  await sara.setViewportSize({ width: 390, height: 844 });
  await sara.waitForTimeout(800);
  await sara.locator(".card", { hasText: "Possible dependency" }).last().scrollIntoViewIfNeeded();
  await shot(sara, "m-cs7-card");
  await sara.setViewportSize(vp);
  await sara.waitForTimeout(800);
  await shot(sara, "19b-cs7-crop", { locator: card });
  await card.getByRole("button", { name: "Yes, it depends" }).click();
  await sara.waitForTimeout(1200);
  await shot(sara, "19c-cs7-confirmed-crop", { locator: sara.locator(".card").last() });
});
await step("cs3", async () => {
  await say(luca, "Google Slides or Keynote for the deck?");
  await say(giulia, "Google Slides, so we can all edit at the same time");
  await say(luca, "Keynote has smoother animations for the demo part");
  await say(sara, "But only you have a Mac, Luca. We keep coming back to Keynote");
  await sara.waitForTimeout(2500);
  const card = sara.locator(".card", { hasText: "Close the decision" }).last();
  await card.scrollIntoViewIfNeeded();
  await shot(sara, "20-cs3-decision-card");
  await shot(sara, "20b-cs3-crop", { locator: card });
  await giulia.locator(".card", { hasText: "Close the decision" }).last().getByRole("button", { name: "Google Slides" }).click();
  await sara.waitForTimeout(1200);
  await shot(sara, "21-cs3-confirmed-crop", { locator: card });
});
await step("cs2", async () => {
  await say(giulia, "What font size for the captions, 14 or 16?");
  await say(luca, "And the font size of the titles?");
  await say(sara, "Let's check the template");
  await sara.waitForTimeout(2500);
  const card = sara.locator(".card", { hasText: "One person can do this" }).last();
  await card.scrollIntoViewIfNeeded();
  await shot(sara, "22-cs2-delegation");
  await shot(sara, "22b-cs2-crop", { locator: card });
  await luca.locator(".card", { hasText: "One person can do this" }).last().getByRole("button", { name: "Not now" }).click();
  await sara.waitForTimeout(1000);
  await shot(sara, "23-cs2-notnow-crop", { locator: card });
});
// ---------- 6. A fact from the web, looked up unasked (CS8), and a formatted answer ----------
await step("cs8", async () => {
  await sara.waitForTimeout(4000);
  await say(luca, "For the mockups in the demo: is the free Figma plan enough for the three of us?");
  await say(giulia, "No idea, and I can't start the mockups until we know");
  await sara.getByText("searching the web").waitFor({ timeout: 15000 });
  await shot(sara, "40-web-searching", { wait: 200 });
  const pill = sara.getByRole("button", { name: /3 web sources/ });
  await pill.waitFor();
  const answer = sara.locator(".msg", { has: pill });
  await shot(sara, "41-web-answer");
  await shot(sara, "41b-web-answer-crop", { locator: answer });
  await pill.click();
  await shot(sara, "42-web-sources");
  await fit(sara, "42-web-sources", answer);
  await sara.keyboard.press("Escape");
  await sara.setViewportSize({ width: 390, height: 844 });
  await sara.waitForTimeout(800);
  await answer.scrollIntoViewIfNeeded();
  await sara.evaluate(() => document.activeElement?.blur());
  await shot(sara, "m-web-answer");
  await sara.setViewportSize(vp);
});
await step("formatted answer", async () => {
  await say(giulia, "Cadence, how do we work out the SUS score?");
  const answer = sara.locator(".msg", { hasText: "better than average" });
  await answer.waitFor({ timeout: 15000 });
  await shot(sara, "43-formatted-answer");
  await shot(sara, "43b-formatted-answer-crop", { locator: answer });
});
// ---------- 7. The plan a few days on, by hand, and the Library ----------
async function edit(page, title, { status, progress, about }) {
  await page.locator(".task-card", { hasText: title }).locator(".task-card__main").click();
  const sheet = page.locator("dialog[open]");
  await sheet.getByLabel("Description").fill(about);
  await sheet.getByLabel("Status").selectOption(status);
  if (progress) await sheet.getByLabel(/^Progress/).fill(String(progress));
  await sheet.getByRole("button", { name: "Save" }).click();
  await page.waitForTimeout(900);
}
async function link(page, task, needs) {
  await page.getByRole("button", { name: "Link tasks" }).click();
  const popup = page.locator("dialog[open]");
  await popup.getByRole("combobox").first().selectOption({ label: task });
  for (const need of needs) await popup.getByLabel(need, { exact: true }).check();
  await popup.getByRole("button", { name: "Save" }).click();
  await page.waitForTimeout(900);
}
await step("plan by hand", async () => {
  await showPage(sara, "Dependencies");
  await link(sara, "Slides deck", ["Literature review on collaborative cognitive load"]);
  await link(sara, "Handout with references", ["Collect the sources for the theory slide"]);
  await link(sara, "Full rehearsal", ["Slides deck"]);
  await sara.getByRole("button", { name: "Tidy up" }).click();
  await showPage(sara, "Tasks");
  await sara.getByRole("tab", { name: /^To do/ }).click();
  await edit(sara, "Handout with references", { status: "todo", about: "One page, printed for the examiners." });
  await edit(sara, "Full rehearsal", { status: "todo", about: "Room B4, Wednesday afternoon, 20 minutes on the clock." });
  await edit(sara, "Live demo of the study app", { status: "doing", progress: 30, about: "Three screens, no login step." });
  await edit(sara, "Slides deck", { status: "doing", progress: 40, about: "15 slides at most, one idea each." });
  await edit(sara, "Literature review", { status: "doing", progress: 70, about: "Eight papers read, notes in the Library." });
  await edit(sara, "Collect the sources", { status: "done", about: "Two papers and one book chapter." });
});
await step("library", async () => {
  const docs = process.env.DOCS;
  await showPage(sara, "Library");
  await sara.getByRole("button", { name: "Add a document" }).click();
  const popup = sara.getByRole("dialog", { name: "Add documents" });
  await sara.getByTestId("add-documents").setInputFiles(readdirSync(docs).map((name) => `${docs}/${name}`));
  await popup.getByText(/files added/).waitFor();
  await popup.getByRole("button", { name: "Done" }).click();
  await sara.waitForTimeout(6000); // the banners go away
  await shot(sara, "44-page-library");
});
// ---------- 8. Pages ----------
for (const [pg, name] of [["Tasks", "24-page-tasks"], ["Dependencies", "25-page-dependencies"], ["Milestones", "26-page-milestones"], ["Decisions", "27-page-decisions"], ["Reflection", "28-page-reflection"]]) {
  await step("page " + pg, async () => {
    await showPage(sara, pg);
    await sara.waitForTimeout(1200);
    if (pg === "Tasks") await sara.getByRole("tab", { name: /^Due soon/ }).click();
    await shot(sara, name);
  });
}
await step("dependencies full", async () => { await showPage(sara, "Dependencies"); await shot(sara, "25b-page-dependencies-full", { full: true }); });
await step("checkin", async () => {
  await showPage(sara, "Chat");
  await quick(sara, "Check-in");
  await sara.waitForTimeout(2000);
  const card = sara.locator(".card", { hasText: "late or at risk" }).last();
  if (await card.count()) { await card.scrollIntoViewIfNeeded(); await shot(sara, "29-checkin-card"); await shot(sara, "29b-checkin-crop", { locator: card }); }
  else await shot(sara, "29-checkin-ontrack");
});
await step("catchup", async () => {
  await quick(giulia, "Catch up");
  await giulia.waitForTimeout(2000);
  await shot(giulia, "30-catchup");
});
await step("quick panel", async () => {
  const t = sara.getByRole("button", { name: "Quick access", exact: true });
  if ((await t.getAttribute("aria-expanded")) !== "true") await t.click();
  await sara.waitForTimeout(500);
  await shot(sara, "31-quick-access");
});
await step("connect dialog", async () => {
  await sara.getByRole("button", { name: "Connect Slack or Discord" }).first().click();
  await sara.waitForTimeout(800);
  await shot(sara, "32-connect-channels");
  await sara.keyboard.press("Escape");
});
// ---------- 9. Mobile ----------
await step("mobile", async () => {
  const m = await ctx({ width: 390, height: 844 });
  await m.goto(BASE + "/");
  await m.waitForTimeout(2000);
  await shot(m, "33-mobile-landing");
  await m.goto(`${BASE}/?code=${code}`);
  await signUp(m, "Omar");
  await m.getByRole("button", { name: "Join the space" }).click();
  await m.waitForTimeout(2000);
  await shot(m, "34-mobile-console");
});
writeFileSync(`${out}/capture-log.json`, JSON.stringify(log, null, 2));
await browser.close();
