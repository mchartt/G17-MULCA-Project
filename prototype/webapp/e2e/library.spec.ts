// The Library in the left rail: documents added there land on the shelf six a
// page, a day narrows them, and one is removed after a second click.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signUp } from "./account.mjs";

const NAMES = ["Course brief.pdf", "Interview notes.docx", "Budget.xlsx", "Pitch deck.pptx", "Meeting of 14 December with the whole group.docx", "Risks.md", "Sources.txt", "Survey.csv"];

if (process.env.SHOT_DIR) test.use({ deviceScaleFactor: 2 });

test("the library shows six documents a page and filters them by date", async ({ page }) => {
  const shot = async (name: string) => { if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` }); };
  const accessible = async () => {
    const scan = await new AxeBuilder({ page }).include(".library").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(scan.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  };
  // The reading of real Office files has its own tests: here every file answers with its name and a line of text.
  await page.route("**/api/extract*", async (route) => {
    const name = decodeURIComponent(route.request().headers()["x-file-name"]);
    await route.fulfill({ json: { name, text: `Text of ${name}`, truncated: false } });
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  await signUp(page, "Ada");
  await page.getByRole("button", { name: "New project" }).click();
  await page.locator("#c-project").fill("Group shelf");
  await page.getByRole("button", { name: "Create the space" }).click();
  await page.getByRole("list", { name: "Pages" }).getByRole("button", { name: "Library" }).click();
  await expect(page.getByText("The shelf is empty")).toBeVisible();
  await accessible();
  await shot("library-empty");

  await page.getByTestId("library-files").setInputFiles(NAMES.map((name) => ({ name, mimeType: "text/plain", buffer: Buffer.from(name) })));
  await expect(page.getByText("8 documents")).toBeVisible();
  const cards = page.getByRole("list", { name: "Documents" }).getByRole("listitem");
  await expect(cards).toHaveCount(6);
  await expect(cards.first()).toContainText("Today");
  await accessible();
  await shot("library");

  await page.getByRole("button", { name: "Next page" }).click();
  await expect(cards).toHaveCount(2);
  await page.getByLabel("Added on this day").fill("2026-01-05");
  await expect(page.getByText("No documents from these dates")).toBeVisible();
  await shot("library-nothing");
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(cards).toHaveCount(6);

  await page.getByRole("button", { name: "Remove Survey.csv" }).click();
  await shot("library-remove");
  await cards.first().getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByText("7 documents")).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await accessible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shot("library-phone");
});
