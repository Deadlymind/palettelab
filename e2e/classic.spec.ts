// Palettes that people make in one design and look for in the other. Runs with both designs behind the real web server.
import { expect, type Page, test } from "@playwright/test";
import { button, home, listen, open, press, shows, stored } from "./both/steps";

/** What everybody starts with in the new design. */
const POOL = ["#0F6E74", "#FFE9F0", "#3D1145", "#FFD34D", "#E8607F"];

/** The colours on screen in either design: the new one writes them down, the classic one also says them. */
const colours = (page: Page) =>
  page
    .getByRole("list", { name: "Palette colours" })
    .getByRole("listitem")
    .evaluateAll((all) => all.map((one) => /#[\dA-F]{6}/.exec(`${one.getAttribute("aria-label")} ${one.textContent}`)?.[0] ?? ""));
/** What the classic design keeps, letter by letter. */
const classicSaves = async (page: Page) => Object.fromEntries(Object.entries(await stored(page)).filter(([name]) => /^local palettelab:(current|saved):v1$/.test(name)));

/** Another palette. Gives back its colours. */
const another = async (page: Page, press: "Generate" | "New palette") => {
  const before = await colours(page);
  await page.getByRole("button", { name: press }).first().click();
  await expect.poll(() => colours(page)).not.toEqual(before);
  return colours(page);
};
/** Saves the palette on screen in the classic design. */
const keep = async (page: Page, name: string) => {
  await page.getByRole("button", { name: /^Saved palettes \(/ }).click();
  await page.getByRole("textbox", { name: "Name for the current palette" }).fill(name);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: `Load ${name} (5 colours)` })).toBeVisible();
};
const closeSheet = async (page: Page) => {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
};
/** With work open in the classic design, its button opens the new one in a tab beside it. */
const beside = async (page: Page) => {
  const opened = page.context().waitForEvent("page");
  await button(page, "classic").filter({ visible: true }).first().click();
  const next = await opened;
  await shows(next, "new");
  await shows(page, "classic");
  return next;
};

const drawer = (page: Page) => page.locator("section.drawer");
/** The names in the library of the new design, the newest first. */
const shelf = async (page: Page, ...names: string[]) => {
  // A drawer that the address asks for is there once the page is awake.
  await page.waitForFunction(() => document.documentElement.dataset.loadout === "ready");
  if (!(await drawer(page).isVisible())) await page.getByRole("navigation", { name: "Tools" }).getByRole("button", { name: "Library", exact: true }).click();
  await expect.poll(() => drawer(page).getByRole("button", { name: /^Load / }).evaluateAll((all) => all.map((one) => one.getAttribute("aria-label")))).toEqual(names.map((name) => `Load ${name} (5 colours)`));
};
const message = (page: Page, text: string) => page.locator(".k-toast").filter({ hasText: text });
const offer = (page: Page) => message(page, "You also changed this in the classic design.");
const arrival = (page: Page) => message(page, "This palette comes from the classic design.");

test("what was made and saved in the classic design is there in the new one, and stays as it is", async ({ page }) => {
  test.setTimeout(90_000);
  const faults = listen(page);
  await open(page, "/generator/", "classic");
  const sunrise = await another(page, "Generate");
  await keep(page, "Sunrise");
  await closeSheet(page);
  const first = await classicSaves(page);
  expect(first["local palettelab:current:v1"]?.toUpperCase()).toBe(JSON.stringify(sunrise));
  expect(first["local palettelab:saved:v1"]).toContain("Sunrise");

  const fresh = await beside(page);
  const faultsThere = listen(fresh);
  await expect.poll(() => colours(fresh)).toEqual(sunrise);
  await expect(fresh).toHaveURL((address) => address.pathname === "/generator/" && !address.searchParams.has("look"));
  await shelf(fresh, "Sunrise");
  await expect(fresh.locator(".k-toast")).toHaveCount(0);
  const harbour = await another(fresh, "New palette");
  await drawer(fresh).getByLabel("Name", { exact: true }).fill("Harbour");
  await fresh.keyboard.press("Enter");
  await shelf(fresh, "Harbour", "Sunrise");
  expect(await classicSaves(fresh)).toEqual(first);

  // The classic design is still open in its own tab. What is saved and renamed there arrives here by itself.
  const lantern = await another(page, "Generate");
  await keep(page, "Lantern");
  await page.getByRole("textbox", { name: "Rename Sunrise" }).fill("Dawn");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Load Dawn (5 colours)" })).toBeVisible();
  await closeSheet(page);
  await shelf(fresh, "Lantern", "Harbour", "Dawn");
  expect(await colours(fresh)).toEqual(harbour);
  const second = await classicSaves(page);

  // There is work of its own here now, so the palette from there is offered, and taking it can be undone.
  await fresh.reload();
  await expect(offer(fresh)).toBeVisible();
  expect(await colours(fresh)).toEqual(harbour);
  await offer(fresh).getByRole("button", { name: "Open that version" }).click();
  await expect.poll(() => colours(fresh)).toEqual(lantern);
  await fresh.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect.poll(() => colours(fresh)).toEqual(harbour);
  await fresh.reload();
  await shelf(fresh, "Lantern", "Harbour", "Dawn");
  expect(await colours(fresh)).toEqual(harbour);
  await expect(offer(fresh)).toHaveCount(0);

  // On the way back the classic design opens its own palette, not the one from here.
  await press(fresh, "new");
  await expect.poll(() => colours(fresh)).toEqual(lantern);
  expect(await classicSaves(fresh)).toEqual(second);
  // It writes that palette into its address, and the address goes along to the new design.
  await expect(fresh).toHaveURL((address) => address.hash.includes(lantern[0].slice(1).toLowerCase()));
  await press(fresh, "classic");
  await expect.poll(() => colours(fresh)).toEqual(lantern);
  await arrival(fresh).getByRole("button", { name: "Back to mine" }).click();
  await expect.poll(() => colours(fresh)).toEqual(harbour);
  await shelf(fresh, "Lantern", "Harbour", "Dawn");
  expect(await classicSaves(fresh)).toEqual(second);
  expect(faults).toEqual([]);
  expect(faultsThere).toEqual([]);
});

test("a palette from the new design opens in a classic one that has none of its own", async ({ page }) => {
  await open(page, "/generator/", "new");
  const mine = await another(page, "New palette");
  await expect(page).toHaveURL((address) => address.hash.includes(mine[0].slice(1).toLowerCase()));
  await press(page, "new");
  await expect.poll(() => colours(page)).toEqual(mine);
  await press(page, "classic");
  await expect.poll(() => colours(page)).toEqual(mine);
  await page.waitForTimeout(500);
  await expect(page.locator(".k-toast")).toHaveCount(0);
});

test("a classic generator that was only looked at brings nothing along", async ({ page }) => {
  await open(page, "/generator/", "classic");
  // It keeps its own first palette and writes it into the address as soon as it is opened.
  await expect.poll(async () => Object.keys(await classicSaves(page))).toEqual(["local palettelab:current:v1"]);
  await expect(page).toHaveURL(/#p=1f2a44-/);
  await press(page, "classic");
  await expect.poll(() => colours(page)).toEqual(POOL);
  await page.waitForTimeout(500);
  expect(await colours(page)).toEqual(POOL);
  await expect(page.locator(".k-toast")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Undo", exact: true }).first()).toBeDisabled();
  await open(page, "/privacy/", "new");
  await expect(page.getByText("No palettes yet.", { exact: false })).toBeVisible();
});

test("a place in the address goes along, however long somebody looked, and gives way to a palette", async ({ page }) => {
  await page.goto("/generator/#part");
  await shows(page, "classic");
  await expect.poll(async () => Object.keys(await classicSaves(page))).toEqual(["local palettelab:current:v1"]);
  // The classic generator writes its palette into the address a quarter of a second after a change.
  await page.waitForTimeout(600);
  await expect(page).toHaveURL(/\/generator\/#part$/);
  await press(page, "classic");
  await expect(page).toHaveURL(/\/generator\/#part$/);
  await expect.poll(() => colours(page)).toEqual(POOL);

  await page.goto("/generator/?look=classic#part");
  await shows(page, "classic");
  const made = await another(page, "Generate");
  await expect(page).toHaveURL((address) => address.hash === `#p=${made.map((hex) => hex.slice(1).toLowerCase()).join("-")}`);
});

test("the privacy page of the new design deletes in both, says so, and gives everything back", async ({ page }) => {
  await open(page, "/generator/", "classic");
  const sunrise = await another(page, "Generate");
  await keep(page, "Sunrise");
  const before = await classicSaves(page);
  await open(page, "/privacy/", "new");
  const kept = page.getByRole("region", { name: "Saved in this browser" });
  await expect(kept.getByText("The palette that is open in the classic design")).toBeVisible();
  await expect(kept.getByText("1 palette saved in the classic design")).toBeVisible();
  await expect(kept.getByText("1 palette in your library")).toBeVisible();
  await kept.getByRole("button", { name: "Clear saved work" }).click();
  await kept.getByRole("button", { name: "Delete the library" }).click();
  await expect(message(page, "Also in the classic design.")).toHaveCount(2);
  await expect(kept.getByText("No palettes yet.", { exact: false })).toBeVisible();
  expect(await classicSaves(page)).toEqual({});
  await message(page, "Deleted 1 palette from your library").getByRole("button", { name: "Undo" }).click();
  await message(page, "Cleared the saved work").getByRole("button", { name: "Undo" }).click();
  await expect(kept.getByText("1 palette saved in the classic design")).toBeVisible();
  await expect(kept.getByText("1 palette in your library")).toBeVisible();
  expect(await classicSaves(page)).toEqual(before);
  await open(page, "/generator/", "classic");
  await expect.poll(() => colours(page)).toEqual(sunrise);
});

test("a link opens in the design that made it, and an old one in both", async ({ browser }) => {
  const visitor = async () => {
    const context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
    return { context, page: await context.newPage() };
  };
  const link = async (page: Page, name: string) => {
    await page.getByRole("button", { name, exact: true }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("#p=");
    return page.evaluate(() => navigator.clipboard.readText());
  };
  const maker = await visitor();
  await open(maker.page, "/generator/", "new");
  const mine = await another(maker.page, "New palette");
  const fresh = await link(maker.page, "Share");
  expect(fresh.startsWith(`${home}/generator/?look=new#p=`)).toBe(true);
  await maker.context.close();
  const classic = await visitor();
  await open(classic.page, "/generator/", "classic");
  const theirs = await another(classic.page, "Generate");
  const old = await link(classic.page, "Copy share link");
  expect(old).not.toContain("look=");
  await classic.context.close();

  const guest = await visitor();
  await guest.page.goto(fresh);
  await shows(guest.page, "new");
  await expect.poll(() => colours(guest.page)).toEqual(mine);
  await expect(guest.page).toHaveURL((address) => address.pathname === "/generator/" && !address.searchParams.has("look"));
  await guest.context.close();

  for (const design of ["classic", "new"] as const) {
    const { context, page } = await visitor();
    if (design === "new") await open(page, "/", "new");
    await page.goto(old);
    await shows(page, design);
    await expect.poll(() => colours(page)).toEqual(theirs);
    await context.close();
  }
});
