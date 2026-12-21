// Files attached in the chat (21/12): read by the adapter, shown as chips,
// sent with the message; Cadence keeps them as documents and proposes a card
// (SCRIPTED model on the offline stack: a "To do: ..." line is a new task).
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signUp } from "./account.mjs";

test("a file attached in the chat becomes a document and a card to confirm", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Open your space" }).click();
  await signUp(page, "Ada");
  await page.getByRole("button", { name: "New project" }).click();
  await page.locator("#c-project").fill("Group files");
  await page.getByRole("button", { name: "Create the space" }).click();
  await expect(page.getByRole("heading", { name: "Group files" })).toBeVisible();

  const picker = page.getByTestId("chat-files");
  await picker.setInputFiles({ name: "photo.txt", mimeType: "text/plain", buffer: Buffer.from("  ") });
  await expect(page.getByText(/photo\.txt: This file could not be read/)).toBeVisible();

  await picker.setInputFiles({ name: "minutes.txt", mimeType: "text/plain", buffer: Buffer.from("Meeting\nTo do: Book the room\nTo do: Print the posters") });
  await expect(page.getByRole("list", { name: "Attached files" })).toContainText("minutes.txt");
  const scan = await new AxeBuilder({ page }).include(".chat").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(scan.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/attach.png` });

  await page.getByLabel("Message to the group").fill("Here are the minutes");
  await page.keyboard.press("Enter");
  const chat = page.locator(".chat");
  const shared = chat.getByRole("list", { name: "Files", exact: true });
  await expect(shared.first()).toContainText("minutes.txt");
  await expect(shared.first()).toContainText("In the project's documents");
  await expect(chat).toContainText("“minutes.txt” is now in the project's documents.");
  await expect(page.getByRole("list", { name: "Attached files" })).toHaveCount(0);
  await expect(chat.locator(".card")).toContainText("Book the room");
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/card.png` });

  // A screenshot: a small picture on the chip, and what it says is kept as a document.
  await picker.setInputFiles({ name: "board.png", mimeType: "image/png", buffer: await page.screenshot() });
  await expect(page.getByRole("list", { name: "Attached files" }).locator("img")).toBeVisible();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/photo.png` });
  await page.getByRole("button", { name: "Send" }).click();
  await expect(chat).toContainText("“board.png” is now in the project's documents.");

  await chat.locator(".card").first().getByRole("button", { name: /confirm/i }).click();
  await page.getByRole("button", { name: /^Tasks/ }).first().click();
  await expect(page.getByText("Print the posters").first()).toBeVisible();
});
