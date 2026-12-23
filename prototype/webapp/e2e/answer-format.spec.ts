// How a long answer is laid out: steps, a formula and a table, on a computer
// and on a phone. The answer is SCRIPTED (fake_stack.py). With SHOTS=<folder>
// it also saves the pictures people look at.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signUp } from "./account.mjs";

test.use({ deviceScaleFactor: 2 });

test("an answer with steps, a formula and a table stays inside the chat at every width", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Open your space" }).click();
  await signUp(page, "Ada");
  await page.getByRole("button", { name: "New project" }).click();
  await page.locator("#c-project").fill("Usability test");
  await page.getByRole("button", { name: "Create the space" }).click();
  await page.getByRole("button", { name: "Hide", exact: true }).click();
  await page.getByLabel("Message to the group").fill("Cadence, how do we work out the SUS score?");
  await page.keyboard.press("Enter");

  const answer = page.locator(".msg", { hasText: "better than average" });
  await expect(answer.locator("ol > li")).toHaveCount(3);
  await expect(answer.getByRole("columnheader", { name: "Score" })).toBeVisible();
  await expect(answer.getByRole("row")).toHaveCount(4);
  await expect(answer.locator(".katex-display")).toBeVisible();
  await expect(answer).not.toContainText("$");
  await expect(answer).not.toContainText("**");

  for (const [name, width, height] of [["desktop", 1440, 900], ["phone", 390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => [...document.querySelectorAll(".msg")].every((m) => getComputedStyle(m).opacity === "1"));
    const box = (await answer.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const scan = await new AxeBuilder({ page }).include(".chat").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(scan.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/answer-${name}.png` });
  }
});
