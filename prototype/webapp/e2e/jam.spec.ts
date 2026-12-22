// The jam board of Dependencies: Ctrl + wheel zooms the board around the
// pointer and never the page, the board keeps one size, and it can take the
// whole window, with its popups above it.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signUp } from "./account.mjs";

if (process.env.SHOT_DIR) test.use({ deviceScaleFactor: 2 });

const TASKS: [string, string[]][] = [
  ["Write the interview questions", []],
  ["Interview three students", ["Write the interview questions"]],
  ["Draw the user flows", ["Interview three students"]],
  ["Build the prototype", ["Draw the user flows"]],
  ["Book the room", []],
  ["Prepare the slides", ["Draw the user flows"]],
];

test("the board zooms by itself, keeps its size and opens over the whole window", async ({ page }) => {
  const shot = async (name: string) => { if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` }); };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  await signUp(page, "Ada");
  await page.getByRole("button", { name: "New project" }).click();
  await page.locator("#c-project").fill("Group Jam");
  await page.getByRole("button", { name: "Create the space" }).click();
  const rail = page.getByRole("list", { name: "Pages" });
  const popup = page.locator("dialog[open]");
  const board = page.locator(".jam");
  await rail.getByRole("button", { name: "Dependencies" }).click();
  let height = 0;
  for (const [name, needs] of TASKS) {
    await page.getByRole("button", { name: "New task", exact: true }).click();
    await popup.getByLabel("Name").fill(name);
    for (const need of needs) await popup.getByLabel(need, { exact: true }).check();
    await popup.getByRole("button", { name: "Add task" }).click();
    await expect(page.locator(`.note[title="${name}"]`)).toBeVisible();
    height ||= (await board.boundingBox())!.height;
    expect((await board.boundingBox())!.height).toBe(height); // one size, whatever is on it
  }
  await page.locator(".toast").getByRole("button").last().click();
  await expect(page.locator(".toast")).toHaveCount(0);
  await shot("jam");

  // Ctrl + wheel: the browser is told not to zoom the page, on the notes, the controls and at the limit.
  await page.evaluate(() => addEventListener("wheel", (e) => { document.body.dataset.wheel = String(e.defaultPrevented); }));
  const note = page.locator('.note[title="Draw the user flows"]');
  const middle = async () => { const b = (await note.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const before = await middle();
  const zoom = async () => Number((await page.locator(".jam__zoom").innerText()).replace("%", ""));
  const start = await zoom();
  await page.mouse.move(before.x, before.y);
  await page.keyboard.down("Control");
  for (let n = 0; n < 3; n++) await page.mouse.wheel(0, -100);
  await expect(page.locator("body")).toHaveAttribute("data-wheel", "true");
  await expect.poll(zoom).toBeGreaterThan(start);
  const after = await middle();
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(6); // it grew under the pointer
  for (let n = 0; n < 20; n++) await page.mouse.wheel(0, 100);
  await expect.poll(zoom).toBe(25);
  await page.evaluate(() => { document.body.dataset.wheel = ""; });
  await page.getByRole("button", { name: "Zoom in" }).hover();
  await page.mouse.wheel(0, 100);
  await expect(page.locator("body")).toHaveAttribute("data-wheel", "true");
  await page.keyboard.up("Control");
  // Without Ctrl the wheel is the page's.
  await page.mouse.move(before.x, before.y);
  await page.mouse.wheel(0, 40);
  await expect(page.locator("body")).toHaveAttribute("data-wheel", "false");
  expect(await zoom()).toBe(25);

  // The board cannot be dragged out of sight, and Center brings every note back.
  const box = (await board.boundingBox())!;
  for (let n = 0; n < 2; n++) {
    await page.mouse.move(box.x + 12, box.y + 12);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 12, box.y + box.height - 80, { steps: 4 });
    await page.mouse.up();
  }
  await page.getByRole("button", { name: "Center" }).click();
  for (const [name] of TASKS) await expect(page.locator(`.note[title="${name}"]`)).toBeInViewport({ ratio: 1 });

  // The whole window: a note still opens its links above the board; Escape closes the popup, then the view.
  await page.getByRole("button", { name: "Full view", exact: true }).click();
  await expect.poll(async () => (await board.boundingBox())!.height).toBe(900);
  await page.waitForTimeout(350);
  await shot("jam-large");
  await note.click();
  await expect(popup).toBeVisible();
  await popup.getByRole("button", { name: "Cancel" }).click();
  await expect(popup).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await board.boundingBox())!.height).toBe(height);
  const scan = await new AxeBuilder({ page }).include(".jam").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(scan.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

  // A phone: two fingers zoom the board.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  await shot("jam-phone");
  const phone = await zoom();
  await page.locator(".jam__board").evaluate((el) => {
    const { left, top } = el.getBoundingClientRect();
    const finger = (type: string, id: number, x: number) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", bubbles: true, cancelable: true, clientX: left + x, clientY: top + 200 }));
    const capture = el.setPointerCapture;
    el.setPointerCapture = () => {}; // made-up fingers cannot be captured
    finger("pointerdown", 11, 120); finger("pointerdown", 12, 180);
    finger("pointermove", 11, 100); finger("pointermove", 12, 200);
    finger("pointerup", 11, 100); finger("pointerup", 12, 200);
    el.setPointerCapture = capture;
  });
  await expect.poll(zoom).toBeGreaterThan(phone * 1.4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a note goes wherever it is dropped, and stays there", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  await signUp(page, "Bea");
  await page.getByRole("button", { name: "New project" }).click();
  await page.locator("#c-project").fill("Group Free");
  await page.getByRole("button", { name: "Create the space" }).click();
  await page.getByRole("list", { name: "Pages" }).getByRole("button", { name: "Dependencies" }).click();
  const popup = page.locator("dialog[open]");
  const add = async (name: string, need?: string) => {
    await page.getByRole("button", { name: "New task", exact: true }).click();
    await popup.getByLabel("Name").fill(name);
    if (need) await popup.getByLabel(need, { exact: true }).check();
    await popup.getByRole("button", { name: "Add task" }).click();
    await expect(page.locator(`.note[title="${name}"]`)).toBeVisible();
  };
  const note = page.locator('.note[title="Book the room"]');
  const middle = async () => { const b = (await note.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const drop = async (x: number, y: number) => {
    const from = await middle();
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 8 });
    await page.mouse.up();
  };
  const lands = async (x: number, y: number) => {
    await drop(x, y);
    await expect.poll(async () => { const at = await middle(); return Math.hypot(at.x - x, at.y - y); }).toBeLessThan(6);
  };
  await add("Book the room");
  const box = (await page.locator(".jam").boundingBox())!;
  // The four corners: the board opens with the only note in its middle, and it used to stop just left and above of there.
  await lands(box.x + 110, box.y + 80);
  await lands(box.x + box.width - 110, box.y + 80);
  await lands(box.x + 110, box.y + box.height - 80);
  await lands(box.x + box.width / 2, box.y + box.height / 2);

  // Dropped outside, it stops at the edge, where it can still be taken back.
  await drop(box.x - 200, box.y - 100);
  const edge = await middle();
  expect(Math.abs(edge.x - box.x)).toBeLessThan(6);
  expect(Math.abs(edge.y - box.y)).toBeLessThan(6);
  await page.mouse.move(box.x + 30, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 150, box.y + 110, { steps: 6 });
  await page.mouse.up();

  // With an arrow: the line follows the note, and the place is kept after a reload.
  await add("Print the poster", "Book the room");
  await lands(box.x + 130, box.y + 90);
  const arrow = (await page.locator(".jam__wire").first().boundingBox())!;
  expect(arrow.width + arrow.height).toBeGreaterThan(40);
  // Where the notes are on the canvas, whatever the view.
  const places = () => page.locator(".note").evaluateAll((all) => all.map((n) => [(n as HTMLElement).title, Math.round(parseFloat((n as HTMLElement).style.left)), Math.round(parseFloat((n as HTMLElement).style.top))]));
  const kept = await places();

  // Dragged away until notes leave the board, "Center" lights up and brings them all back.
  const center = page.getByRole("button", { name: "Center", exact: true });
  await expect(center).not.toHaveClass(/adrift/);
  await page.mouse.move(box.x + box.width / 2, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 30, box.y + 30, { steps: 6 });
  await page.mouse.up();
  await expect(center).toHaveClass(/adrift/);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/jam-adrift.png` });
  await center.click();
  await expect(center).not.toHaveClass(/adrift/);
  for (const name of ["Book the room", "Print the poster"]) await expect(page.locator(`.note[title="${name}"]`)).toBeInViewport({ ratio: 1 });
  expect(await places()).toEqual(kept); // only the view moved, not the notes
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/jam-free.png` });
  await page.reload();
  await page.getByRole("list", { name: "Pages" }).getByRole("button", { name: "Dependencies" }).click();
  await expect(note).toBeVisible();
  expect((await places()).find((n) => n[0] === "Book the room")).toEqual(kept.find((n) => n[0] === "Book the room"));
});
