// Automatic web research, on the offline stack: the model and the search are
// SCRIPTED (fake_stack.py). It checks what the group sees, not how good a
// model's answer is.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signUp } from "./account.mjs";

async function openSpace(page: Page, name: string) {
  await page.goto("/");
  await page.getByRole("link", { name: "Open your space" }).click();
  await signUp(page, "Ada");
  await page.getByRole("button", { name: "New project" }).click();
  await page.locator("#c-project").fill(name);
  await page.getByRole("button", { name: "Create the space" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

async function say(page: Page, text: string) {
  await page.getByLabel("Message to the group").fill(text);
  await page.keyboard.press("Enter");
}

// A bubble fades in for 500 ms: measured halfway, its colours are not the ones people read.
async function noViolations(page: Page) {
  await page.waitForFunction(() => [...document.querySelectorAll(".msg")].every((m) => getComputedStyle(m).opacity === "1"));
  const scan = await new AxeBuilder({ page }).include(".chat").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(scan.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

test("a question that needs the web is searched by itself: the line, then the answer with its page", async ({ page }) => {
  await openSpace(page, "Web research ask");
  await say(page, "Cadence, il piano gratis di Render regge la demo o si addormenta?");
  await expect(page.getByTestId("thinking")).toContainText("searching the web");
  await noViolations(page);
  const page1 = page.locator("a.websources", { hasText: "Render FAQ" });
  await expect(page1).toHaveAttribute("href", "https://render.com/docs/faq");
  await expect(page.getByTestId("thinking")).toHaveCount(0);
  await expect(page.locator(".cite").first()).toBeVisible();
  await noViolations(page);
  // A reload rebuilds the same answer from the history.
  await page.reload();
  await expect(page1).toBeVisible();
});

test("a fact nobody knows is looked up unasked, and Cadence says why", async ({ page }) => {
  await openSpace(page, "Web research unasked");
  await say(page, "il piano gratuito di Figma basta per tutto il gruppo?");
  await say(page, "boh, non lo so");
  await expect(page.getByTestId("thinking")).toContainText("searching the web");
  await expect(page.locator(".msg__why")).toContainText("Intervengo perché");
  // Three pages take one line in the chat: the list opens in a column beside it and covers no message.
  const pill = page.getByRole("button", { name: "3 fonti web" });
  await pill.click();
  const list = page.getByRole("complementary", { name: "Fonti web" });
  await expect(list.getByRole("link")).toHaveCount(3);
  await expect(list).toContainText("La cartella del team contiene al massimo 3 file"); // what the page backs up
  await page.waitForTimeout(500); // the opening animation
  const scan = await new AxeBuilder({ page }).include(".webpages").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(scan.violations.map((v) => v.id)).toEqual([]);
  const chat = (await page.locator(".talk").boundingBox())!;
  expect((await list.boundingBox())!.x).toBeGreaterThanOrEqual(chat.x + chat.width);
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(pill).toBeFocused();
  await expect(page.locator(".card")).toHaveCount(0); // nothing to confirm
  await expect(page.getByTestId("thinking")).toHaveCount(0);
});

test("a question about the project shows no search", async ({ page }) => {
  await openSpace(page, "No web research");
  await say(page, "Cadence, who does the slides?");
  await expect(page.locator(".chat")).toContainText("SCRIPTED answer to:");
  await expect(page.locator(".websources")).toHaveCount(0);
});

test("on a phone the sources wrap and nothing overflows", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
  await openSpace(page, "Web research phone");
  await say(page, "Cadence, il piano gratis di Render regge la demo o si addormenta?");
  await expect(page.locator(".websources")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const box = (await page.locator(".websources").boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
});
