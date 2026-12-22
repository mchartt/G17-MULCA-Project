// The Library in the left rail: documents added there land on the shelf six a
// page, a day narrows them, and one is removed after a second click.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signUp } from "./account.mjs";

const FILES: Record<string, string> = {
  "Course brief.pdf": "Advanced User Interfaces\nDesign and evaluate a conversational agent that helps a group work together.\nDeliverables: a working prototype, a report and a short talk.",
  "Interview notes.docx": "Interview notes\nThree students, 30 minutes each.\nNobody remembers who said they would book the room.\nThey look for old decisions by scrolling the chat.",
  "Budget.xlsx": "Item, Cost, Paid by\nPosters, 24, Ada\nRoom, 0, nobody\nPrinting, 18, Ada",
  "Pitch deck.pptx": "Less coordinating, more making\nGroups lose time deciding who does what.\nCadence notices, proposes, and the group decides.",
  "Meeting of 14 December with the whole group.docx": "Meeting of 14 December\nThe demo is on 13 January.\nAda prepares the script, the others try it on Friday.\nOpen point: which room.",
  "Risks.md": "Risks\nThe room is not booked yet.\nTwo exams fall in the week of the demo.\nWe have only one projector.",
  "Sources.txt": "Sources\nKirschner and others, on collaborative cognitive load.\nHadwin and others, on shared regulation of learning.",
  "Survey.csv": "Question, Mean, Answers\nI knew what to do next, 3.9, 21\nCadence spoke at the right time, 3.6, 21",
};
const NAMES = Object.keys(FILES);

if (process.env.SHOT_DIR) test.use({ deviceScaleFactor: 2 });

test("the library shows six documents a page and filters them by date", async ({ page }) => {
  const shot = async (name: string) => { if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` }); };
  const accessible = async () => {
    const scan = await new AxeBuilder({ page }).include(".library").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(scan.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  };
  // The reading of real Office files has its own tests: here every file goes up as plain text under its own name.
  await page.route("**/api/extract*", async (route) => {
    const headers = route.request().headers();
    const read = await route.fetch({ headers: { ...headers, "x-file-name": "any.txt" } });
    await route.fulfill({ json: { ...(await read.json()), name: decodeURIComponent(headers["x-file-name"]) } });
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

  await page.getByRole("button", { name: "Add a document" }).click();
  const popup = page.getByRole("dialog", { name: "Add documents" });
  await expect(popup).toBeVisible();
  await popup.evaluate((d) => Promise.all(d.getAnimations({ subtree: true }).map((a) => a.finished)));
  await accessible();
  await shot("add-empty");
  const phone = async (name: string) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(name);
    await page.setViewportSize({ width: 1440, height: 900 });
  };
  await phone("add-empty-phone");
  // One type Cadence cannot read, refused at once; the server says no to another, once.
  await page.getByTestId("add-documents").setInputFiles({ name: "Logo.sketch", mimeType: "text/plain", buffer: Buffer.from("x") });
  await expect(popup.getByText("Cadence can't read this type of file.")).toBeVisible();
  let refuse = true;
  await page.route("**/api/extract*", async (route) => {
    if (refuse && decodeURIComponent(route.request().headers()["x-file-name"]!) === "Risks.md") {
      refuse = false;
      await route.fulfill({ status: 422, json: { detail: "No text could be read in this file." } });
    } else {
      await new Promise((done) => setTimeout(done, 150));
      await route.fallback();
    }
  });
  await page.getByTestId("add-documents").setInputFiles(NAMES.map((name) => ({ name, mimeType: "text/plain", buffer: Buffer.from(FILES[name]!) })));
  await expect(popup.getByText("Reading…")).toBeVisible();
  await shot("add-reading");
  await expect(popup.getByText("7 files added, 2 files not added")).toBeVisible();
  await popup.getByRole("list").evaluate((list) => list.scrollTo(0, 0));
  await accessible();
  await shot("add-done");
  await phone("add-done-phone");
  await popup.getByRole("button", { name: "Try again: Risks.md" }).click();
  await expect(popup.getByText("8 files added, 1 file not added")).toBeVisible();
  await popup.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("8 documents")).toBeVisible();
  const cards = page.getByRole("list", { name: "Documents" }).getByRole("listitem");
  await expect(cards).toHaveCount(6);
  await expect(cards.first()).toContainText("Today");
  await accessible();
  await expect(cards.nth(1)).toContainText("I knew what to do next");
  await cards.nth(2).hover();
  await shot("library");

  // The original again, in a tab of its own as plain text, and saved on the computer.
  const [tab] = await Promise.all([page.waitForEvent("popup"), page.getByRole("button", { name: "Open Sources.txt" }).click()]);
  await expect(tab.locator("body")).toContainText("Hadwin and others");
  await tab.close();
  await cards.nth(2).hover();
  const [saved] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download Sources.txt" }).click()]);
  expect(saved.suggestedFilename()).toBe("Sources.txt");

  await page.getByRole("button", { name: "Next page" }).click();
  await expect(cards).toHaveCount(2);
  // The chip opens the browser's own calendar, which Playwright cannot click: it must open without an error.
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.getByRole("button", { name: "Pick a day" }).click();
  await page.keyboard.press("Escape");
  expect(errors).toEqual([]);
  await page.getByLabel("Added on this day").fill("2026-01-05");
  await expect(page.getByText("No documents from these dates")).toBeVisible();
  await expect(page.getByRole("button", { name: "Monday 5 January", exact: true })).toHaveAttribute("aria-pressed", "true");
  await shot("library-nothing");
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(cards).toHaveCount(6);

  await page.getByRole("button", { name: "Remove Survey.csv" }).click();
  await shot("library-remove");
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByText("7 documents")).toBeVisible();

  // A phone: nothing hovers there, so the button to remove is always in sight.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(cards.first().getByRole("button", { name: /^Remove/ })).toHaveCSS("opacity", "1");
  await accessible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shot("library-phone");
});

test("a document kept only as text opens and is saved as a text file", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  await signUp(page, "Bea");
  await page.getByRole("button", { name: "New project" }).click();
  await page.locator("#c-project").fill("Group words");
  await page.locator("#c-description").fill("How we get to school: a survey for civic education. Perché è utile: 40 answers. We also need to book the projector room.");
  await page.getByRole("button", { name: "Create the space" }).click();
  await page.getByRole("list", { name: "Pages" }).getByRole("button", { name: "Library" }).click();
  const card = page.getByRole("list", { name: "Documents" }).getByRole("listitem");
  await expect(card).toContainText("Text only");
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/library-text.png` });
  // Anywhere on the card, its name too.
  const name = (await card.getByText("Project description").first().boundingBox())!;
  const [tab] = await Promise.all([page.waitForEvent("popup"), page.mouse.click(name.x + 5, name.y + 5)]);
  await expect(tab.locator("body")).toContainText("Perché è utile: 40 answers. We also need to book the projector room.");
  await tab.close();
  const [saved] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download Project description" }).click()]);
  expect(saved.suggestedFilename()).toBe("Project description.txt");
});
