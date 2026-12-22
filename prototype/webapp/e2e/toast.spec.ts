// Cadence's short answers sit in the bar of the page: never over its title,
// its buttons or the page's own, and never wider than the screen.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signUp } from "./account.mjs";

if (process.env.SHOT_DIR) test.use({ deviceScaleFactor: 2 });

/** The buttons and titles the notice touches (none, while it is closed). */
const covered = (page: Page) => page.evaluate(() => {
  const box = document.querySelector(".toast")!.getBoundingClientRect();
  return [...document.querySelectorAll<HTMLElement>(".console__title, .console__tools button, .page__head h3, .page__actions button, .composer")]
    .filter((el) => el.offsetParent !== null)
    .filter((el) => { const b = el.getBoundingClientRect(); return b.left < box.right && b.right > box.left && b.top < box.bottom && b.bottom > box.top; })
    .map((el) => el.innerText || el.className);
});

test("a notice says what kind it is and covers no button", async ({ page }) => {
  const shot = async (name: string) => { if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/toast-${name}.png` }); };
  const toast = page.locator(".toast");
  const still = () => toast.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const say = async (text: string) => { await page.locator("#composer-input").fill(text); await page.locator("#composer-input").press("Enter"); };
  const go = async (name: string) => page.getByRole("list", { name: "Pages" }).getByRole("button", { name }).click();
  const close = async () => { await toast.getByRole("button", { name: "Dismiss" }).click(); await expect(toast).toHaveCount(0); };
  const newTask = async (name: string) => {
    await page.getByRole("button", { name: "New task", exact: true }).first().click();
    await page.locator("dialog[open]").getByLabel("Name").fill(name);
    await page.locator("dialog[open]").getByRole("button", { name: "Add task" }).click();
    await expect(page.locator(".toast--done .toast__text")).toHaveText("Task added"); // the name is on the page already
    await still();
  };
  // The scripted stack repeats the question in its answer: a long answer, which a notice cuts to one line.
  const long = "/ask who books the room for the test on Friday, who brings the consent forms and who writes down what the three students say while they try the prototype?";

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  await signUp(page, "Ada");
  await page.getByRole("button", { name: "New project" }).click();
  await page.locator("#c-project").fill("Group Notice");
  await page.getByRole("button", { name: "Create the space" }).click();

  for (const width of [1440, 1100, 900]) {
    await page.setViewportSize({ width, height: 900 });
    await go("Dependencies");
    await newTask(`Book the room ${width}`);
    expect(await covered(page), `short, ${width}`).toEqual([]);
    await shot(`short-${width}`);
    await go("Chat");
    await say(long);
    await expect(page.locator(".toast--answer")).toBeVisible();
    await go("Dependencies");
    await still();
    expect(await covered(page), `long, ${width}`).toEqual([]);
    await shot(`long-${width}`);
    await toast.getByRole("button", { name: "Read all" }).click();
    await shot(`open-${width}`);
    await close();
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await go("Chat");
  await say("/help");
  await expect(page.locator(".toast__text")).toHaveText('Type "/" to see the commands');
  await still();
  await shot("help");
  await close();
  await say("/task 99 done");
  await expect(page.locator(".toast--problem")).toBeVisible();
  await still();
  await shot("problem");
  const scan = await new AxeBuilder({ page }).include(".toast").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(scan.violations.map((v) => v.id)).toEqual([]);
  await close();

  await page.setViewportSize({ width: 390, height: 844 });
  await say(long);
  await expect(toast).toBeVisible();
  await still();
  await shot("phone");
  expect(await covered(page), "phone").toEqual([]);
  const box = (await toast.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
});
