// The journeys people come for, from the first palette to the file they take away.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Locator, type Page, test } from "@playwright/test";
import { png } from "./samples";
import { covered, overflow, settle, shoot, sizes, watch } from "./site";

/** A palette of the visitor's own, as a link brings it. */
const OWN = ["#101820", "#f2aa4c", "#e8e4d9", "#2f6690", "#d1495b"];
const linkTo = (colors: readonly string[], tab = "") => `/generator/${tab && `?tab=${tab}`}#p=${colors.map((hex) => hex.slice(1)).join("-")}`;
const upper = (colors: readonly string[]) => colors.map((hex) => hex.toUpperCase());

const columns = (page: Page) => page.getByRole("list", { name: "Palette colours" }).getByRole("listitem");
const colours = (page: Page) => columns(page).locator(".col-label .hex").allTextContents();
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const drawer = (page: Page) => page.locator("section.drawer");
const openTool = async (page: Page, name: string) => {
  await page.getByRole("navigation", { name: "Tools" }).getByRole("button", { name, exact: true }).click();
  await expect(drawer(page)).toBeVisible();
};
/** The boxes themselves are out of sight: people press what is around them. */
const choose = async (scope: Locator, name: string | RegExp, role: "radio" | "checkbox" = "radio") => {
  await scope.getByRole(role, { name, exact: typeof name === "string" }).locator("xpath=ancestor::label").click();
};
const message = (page: Page, about: string) => page.locator(".k-toast").filter({ hasText: about });
const undoInMessage = (page: Page, about = "") => message(page, about).getByRole("button", { name: "Undo" }).click();
/** What the page itself wears, whatever the labels say. */
const worn = (page: Page, count: number) => page.evaluate((many) => Array.from({ length: many }, (_, i) => document.documentElement.style.getPropertyValue(`--c${i}`)), count);
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

const start = async (page: Page, address: string) => {
  const problems = watch(page);
  await page.goto(address);
  await settle(page);
  return problems;
};
const save = async (page: Page, press: () => Promise<void>) => {
  const [download] = await Promise.all([page.waitForEvent("download"), press()]);
  return { name: download.suggestedFilename(), data: readFileSync(await download.path()) };
};
const serious = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.filter(({ impact }) => impact === "serious" || impact === "critical").flatMap(({ id, nodes }) => nodes.slice(0, 3).map((node) => `${id}: ${node.target.join(" ")} ${node.any[0]?.message ?? ""}`));
};

test("Space makes a new palette, a locked colour stays, and the generator goes on with it", async ({ page }) => {
  const problems = await start(page, "/");
  const first = await colours(page);
  expect(first).toHaveLength(5);

  await columns(page).nth(1).hover();
  await page.keyboard.press("l");
  await expect(columns(page).nth(1).getByRole("button", { name: /^Lock/ })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect.poll(() => colours(page)).not.toEqual(first);
  const second = await colours(page);
  expect(second.filter((hex, at) => hex === first[at])).toEqual([first[1]]);
  expect(upper(await worn(page, 5))).toEqual(second);
  await settle(page, 700);
  await shoot(page, "palettelab-home-next");

  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => colours(page)).toEqual(first);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect.poll(() => colours(page)).toEqual(second);

  await page.getByRole("link", { name: "Open in the generator" }).first().click();
  await expect(page).toHaveURL(/\/generator\//);
  await expect.poll(() => colours(page)).toEqual(second);
  await expect(columns(page).nth(1).getByRole("button", { name: /^Lock/ })).toHaveAttribute("aria-pressed", "true");
  await button(page, "Undo").click();
  await expect.poll(() => colours(page)).toEqual(first);
  expect(problems).toEqual([]);
});

test("wears the visitor's own palette before any script file has loaded", async ({ page }) => {
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto(linkTo(OWN), { waitUntil: "domcontentloaded" });
  expect(await worn(page, 5)).toEqual(OWN);
  await page.goto("/#p=not-a-palette", { waitUntil: "domcontentloaded" });
  expect(await worn(page, 1)).toEqual([""]);
});

test("a link takes the place of the own palette and gives it back", async ({ page }) => {
  await start(page, "/generator/");
  await page.keyboard.press("Space");
  const mine = await colours(page);
  await expect.poll(() => page.url()).toContain(mine[0].slice(1).toLowerCase());
  await page.goto("/faq/");
  await start(page, linkTo(OWN));
  await expect.poll(() => colours(page)).toEqual(upper(OWN));
  // The way back leads there from anywhere, not only one step.
  await page.keyboard.press("Space");
  await expect.poll(() => colours(page)).not.toEqual(upper(OWN));
  await page.getByRole("button", { name: "Back to mine" }).click();
  await expect.poll(() => colours(page)).toEqual(mine);
});

test("the palette can be sorted, extended, cut and copied", async ({ page }) => {
  const problems = await start(page, linkTo(OWN));
  const [a, b, c, d, e] = upper(OWN);

  // With the mouse: the first column goes to the third place.
  const grip = columns(page).nth(0).getByRole("button", { name: /^Reorder/ });
  const from = await grip.boundingBox();
  const width = (page.viewportSize()?.width ?? 0) / 5;
  if (!from) throw new Error("no grip");
  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 10 + width, from.y + 14, { steps: 4 });
  await page.mouse.move(from.x + 10 + width * 2, from.y + 14, { steps: 4 });
  await shoot(page, "palettelab-dragging");
  await page.mouse.up();
  await expect.poll(() => colours(page)).toEqual([b, c, a, d, e]);
  // The others are where they belong at once, so the next press takes what it is on.
  const places = () => columns(page).evaluateAll((all) => all.map((column) => Math.round(column.getBoundingClientRect().left)));
  expect(await places()).toEqual([0, 1, 2, 3, 4].map((at) => Math.round(at * width)));
  // Escape lets go without a change.
  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 10 + width * 3, from.y + 14, { steps: 4 });
  const held = page.locator("[data-held]");
  await expect(held).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(held).toHaveCount(0);
  await page.mouse.up();
  expect(await colours(page)).toEqual([b, c, a, d, e]);
  // With the keyboard: the focus goes along.
  await columns(page).nth(2).getByRole("button", { name: /^Reorder/ }).focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => colours(page)).toEqual([a, b, c, d, e]);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => colours(page)).toEqual([b, c, a, d, e]);
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => colours(page)).toEqual([a, b, c, d, e]);

  await columns(page).nth(1).getByRole("button", { name: `Remove ${b}` }).click();
  await expect.poll(() => colours(page)).toEqual([a, c, d, e]);
  await undoInMessage(page);
  await expect.poll(() => colours(page)).toEqual([a, b, c, d, e]);

  await button(page, `Copy ${a}`).click();
  await expect.poll(() => clipboard(page)).toBe(a);
  await button(page, "Copy rgb(16 24 32)").click();
  await expect.poll(() => clipboard(page)).toBe("rgb(16 24 32)");
  await button(page, "Share").click();
  // Whoever gets the link sees it in this design.
  await expect.poll(() => clipboard(page)).toMatch(/\/generator\/\?look=new#p=101820-f2aa4c-e8e4d9-2f6690-d1495b$/);

  await columns(page).nth(1).hover();
  await button(page, "Add a colour between 1 and 2").click();
  await expect(columns(page)).toHaveCount(6);
  const [, added] = await colours(page);
  expect([a, b, c, d, e]).not.toContain(added);
  expect(problems).toEqual([]);
});

test("a colour is mixed by number, by slider and by name, and one Undo takes back one move", async ({ page }) => {
  const problems = await start(page, linkTo(OWN));
  await button(page, `Edit ${OWN[1].toUpperCase()}`).click();
  const mixer = drawer(page);
  await mixer.getByLabel("HEX").fill("teal");
  await expect.poll(async () => (await colours(page))[1]).toBe("#008080");
  await mixer.getByLabel("HEX").press("Enter");
  await expect(mixer.getByLabel("HEX")).toHaveValue("#008080");
  await expect(mixer.getByLabel("RGB")).toHaveValue("rgb(0 128 128)");
  // While the mixer is open, a click on another column goes on with that colour.
  const top = { position: { x: 120, y: 85 } };
  await columns(page).nth(3).locator(".col-copy").click(top);
  await expect(mixer.getByLabel("HEX")).toHaveValue(OWN[3].toUpperCase());
  await columns(page).nth(1).locator(".col-copy").click(top);
  await expect(mixer.getByLabel("HEX")).toHaveValue("#008080");

  // A half-typed colour changes nothing, and says why.
  await mixer.getByLabel("HEX").fill("#12");
  await expect(mixer.getByText("Not a colour yet.", { exact: false })).toBeVisible();
  expect((await colours(page))[1]).toBe("#008080");
  await mixer.getByLabel("HEX").blur();

  // Hue survives a trip through grey, and a comma is as good as a point.
  const second = async () => (await colours(page))[1];
  const hue = mixer.getByRole("textbox", { name: "Hue" });
  const chroma = mixer.getByRole("textbox", { name: "Chroma" });
  const before = await hue.inputValue();
  const strong = await chroma.inputValue();
  await chroma.fill("0");
  await expect.poll(second).toMatch(/^#(\w\w)\1\1$/);
  expect(await hue.inputValue()).toBe(before);
  // More than there is: the field says how far it goes.
  await hue.fill("400");
  await expect(mixer.getByText("A number from 0 to 360")).toBeVisible();
  await hue.fill(before);
  await chroma.fill(strong.replace(".", ","));
  await expect.poll(second).toMatch(/^#0\w(7[EF]|8[0-2]){2}$/);
  await chroma.blur();
  const here = await second();

  // One drag over the slider is one step back.
  await page.waitForTimeout(1200);
  const slider = mixer.getByRole("slider", { name: "Lightness", exact: true });
  const box = await slider.boundingBox();
  if (!box) throw new Error("no slider");
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(second).not.toBe(here);
  await shoot(page, "palettelab-mixer");
  await button(page, "Undo").click();
  await expect.poll(second).toBe(here);
  await page.keyboard.press("Escape");
  await expect(mixer).toBeHidden();

  // What was typed last is there after a reload.
  await page.reload();
  await settle(page);
  expect(await second()).toBe(here);
  expect(problems).toEqual([]);
});

test("finds the colours of a picture, and lets go of nothing", async ({ page }) => {
  const problems = await start(page, linkTo(OWN, "image"));
  const areas = ["#c81e1e", "#1e7ac8", "#f0d232"];
  // Larger than the canvas it is read from, so its edges get soft. What only exists there is no colour of the picture.
  const flag = png(1000, 667, (x) => {
    const hex = areas[Math.min(2, Math.floor((x * 3) / 1000))];
    return [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)).concat(255) as [number, number, number, number];
  }, "Kite over the lido.png");
  await page.locator("input[type=file]").setInputFiles(flag);
  const found = page.getByRole("list", { name: "Extracted colours" }).getByRole("listitem");
  await expect(found).toHaveCount(3);
  await button(page, "Find one colour more").click();
  await expect(drawer(page).getByText("Only 3 different colours were found in this picture.")).toBeVisible();
  expect((await found.locator(".hex").allTextContents()).sort()).toEqual(upper(areas).sort());
  await settle(page, 400);
  await shoot(page, "palettelab-image");

  // The point on the red area moves to the yellow one.
  const point = button(page, /^Sample point \d: #C81E1E/);
  const stage = await page.locator(".image-stage img").boundingBox();
  const from = await point.boundingBox();
  if (!stage || !from) throw new Error("no picture");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(stage.x + stage.width * 0.9, stage.y + stage.height * 0.3, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await found.locator(".hex").allTextContents()).filter((hex) => hex === "#F0D232")).toHaveLength(2);
  // What somebody has placed by hand is a click away, also after another picture.
  const yellows = async () => (await found.locator(".hex").allTextContents()).filter((hex) => hex === "#F0D232").length;
  await button(page, "Reset points").click();
  await expect.poll(async () => (await found.locator(".hex").allTextContents()).sort()).toEqual(upper(areas).sort());
  await undoInMessage(page, "The points are where they were found.");
  await expect.poll(yellows).toBe(2);
  await page.locator("input[type=file]").setInputFiles(png(40, 40, (x) => (x < 20 ? [10, 90, 60, 255] : [250, 240, 200, 255]), "Moss.png"));
  await expect(found).toHaveCount(2);
  await undoInMessage(page, "This took the place of the picture before.");
  await expect(page.getByAltText("Kite over the lido.png", { exact: true })).toBeVisible();
  await expect.poll(yellows).toBe(2);
  await button(page, "Reset points").click();
  await expect.poll(async () => (await found.locator(".hex").allTextContents()).sort()).toEqual(upper(areas).sort());

  // The second click of a double click does not take the way back away.
  const taken = await found.locator(".hex").allTextContents();
  await button(page, "Use as palette").dblclick();
  await expect.poll(() => colours(page)).toEqual(taken);
  await undoInMessage(page, "Image colours loaded");
  await expect.poll(() => colours(page)).toEqual(upper(OWN));
  expect(problems).toEqual([]);
});

test("collects colours from pasted text, wherever it is pasted", async ({ page }) => {
  const problems = await start(page, linkTo(OWN));
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData("text/plain", "/* was #ff0000 */ .a{color:#0b7285;border:1px solid teal}.b{background:rgba(11, 114, 133, .5);fill:hsl(340 82% 52%)}");
    document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(drawer(page).getByRole("heading", { name: "Colours from any text" })).toBeVisible();
  await expect(drawer(page).getByText("3 colours found")).toBeVisible();
  await expect(drawer(page).getByText("1 place was see-through.", { exact: false })).toBeVisible();
  await expect(drawer(page).getByText("1 place does not count: it is in a comment or fully transparent.")).toBeVisible();
  await expect(drawer(page).getByRole("checkbox", { name: /^#0B7285, .+, 2 times$/ })).toBeChecked();
  await shoot(page, "palettelab-text");
  // Where this button was, another one fills in a sample: a double click must not reach it.
  await button(page, "Clear the text").dblclick();
  await expect(button(page, "Try a sample")).toBeVisible();
  await expect(drawer(page).getByText("The colours appear here, the most frequent first.")).toBeVisible();
  await undoInMessage(page, "Cleared the text");
  await expect(drawer(page).getByText("3 colours found")).toBeVisible();
  await choose(drawer(page), /^#008080/, "checkbox");
  await button(page, "Use these 2 colours").dblclick();
  await expect.poll(() => colours(page)).toEqual(["#0B7285", "#E92063"]);
  await undoInMessage(page, "Colours loaded into the palette");
  await expect.poll(() => colours(page)).toEqual(upper(OWN));
  expect(problems).toEqual([]);
});

test("repairs a pair that cannot be read, and takes it back", async ({ page }) => {
  const problems = await start(page, linkTo(OWN));
  const tool = drawer(page);
  // Every column shows what can be written on it, and leads to that pair.
  await expect(columns(page).nth(3).locator(".col-pairs button")).toHaveCount(1);
  await columns(page).nth(0).getByRole("button", { name: /^Text #F2AA4C on background #101820/ }).click();
  await expect(tool.locator(".ratio")).toContainText("9.05");
  await expect(tool.locator(".verdict").filter({ hasText: "Pass" })).toHaveCount(5);
  await tool.getByRole("button", { name: /^Text #D1495B on background #2F6690/ }).click();
  await expect(tool.locator(".ratio")).toContainText("1.40");
  await expect(tool.locator(".ratio")).toBeInViewport();
  await expect(tool.locator(".verdict").filter({ hasText: "Fail" })).toHaveCount(5);
  await shoot(page, "palettelab-contrast");
  await tool.getByRole("button", { name: /Change the text/ }).click();
  await expect.poll(async () => Number.parseFloat((await tool.locator(".ratio b").textContent()) ?? "")).toBeGreaterThanOrEqual(4.5);
  await expect(tool.getByText("There is nothing to repair.", { exact: false })).toBeVisible();
  expect((await colours(page)).slice(0, 4)).toEqual(upper(OWN).slice(0, 4));
  await undoInMessage(page);
  await expect.poll(() => colours(page)).toEqual(upper(OWN));
  // A colour that was only typed here is repaired as well, and the palette stays as it is.
  const typed = tool.getByRole("textbox", { name: "Text colour" });
  await typed.fill("#7a7a7a");
  await tool.getByRole("button", { name: /Change the text/ }).click();
  await expect(typed).not.toHaveValue("#7A7A7A");
  // Grey has no hue, so it stays grey.
  await expect(typed).toHaveValue(/^#(\w\w)\1\1$/);
  await undoInMessage(page, "is now");
  await expect(typed).toHaveValue("#7A7A7A");
  expect(await colours(page)).toEqual(upper(OWN));
  expect(problems).toEqual([]);
});

test("a chosen pair gives way to one that is there when another palette comes", async ({ page }) => {
  const problems = await start(page, linkTo(OWN, "contrast"));
  const tool = drawer(page);
  await tool.getByRole("button", { name: /^Text #D1495B on background #2F6690/ }).click();
  await tool.getByLabel("Repair to").selectOption("7");
  await page.locator("input[type=file]").setInputFiles({ name: "towels.gpl", mimeType: "text/plain", buffer: Buffer.from("GIMP Palette\nName: Towels\n#\n 15 110 116\tTeal\n232  96 127\tRose\n255 233 240\tFoam\n") });
  await expect.poll(() => colours(page)).toEqual(["#0F6E74", "#E8607F", "#FFE9F0"]);
  await expect(tool.getByLabel("Repair to")).toHaveValue("7");
  // What a repair promises is what it does to the palette.
  const fix = tool.getByRole("button", { name: /Change the (text|background)/ }).first();
  const [, next] = /becomes (#\w{6})/.exec((await fix.textContent()) ?? "") ?? [];
  expect(next).toBeTruthy();
  await fix.click();
  await expect.poll(() => colours(page)).toContain(next);
  await expect(tool.getByText("There is nothing to repair.", { exact: false })).toBeVisible();
  expect(problems).toEqual([]);
});

test("says why nothing changes when every colour is locked, and unlocks them", async ({ page }) => {
  await start(page, linkTo(OWN));
  for (const hex of upper(OWN)) await button(page, `Lock ${hex}`).click();
  // The button lets go of the keyboard a moment after the click. Nobody presses Space that fast, but this test did.
  await expect.poll(() => page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await page.keyboard.press("Space");
  await expect(message(page, "Every colour is locked")).toBeVisible();
  expect(await colours(page)).toEqual(upper(OWN));
  await expect(button(page, "Undo")).toBeDisabled();
  await message(page, "Every colour is locked").getByRole("button", { name: "Unlock all" }).click();
  await page.keyboard.press("Space");
  await expect.poll(() => colours(page)).not.toEqual(upper(OWN));
});

test("what is said about a file goes when the next one opens", async ({ page }) => {
  await start(page, linkTo(OWN));
  const open = (name: string, text: string) => page.locator("input[type=file]").setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
  for (const name of ["shopping.txt", "letter.txt"]) {
    await open(name, "Bread, milk and a towel");
    await expect(message(page, "There are no colours in this file.")).toHaveCount(1);
  }
  await open("towels.txt", "teal and #FFE9F0");
  await expect(drawer(page).getByText("2 colours found")).toBeVisible();
  await expect(message(page, "There are no colours in this file.")).toHaveCount(0);
});

test("the home page repairs the weakest pair, keeps it in view, and takes it back", async ({ page }) => {
  const problems = await start(page, "/");
  const section = page.getByRole("region", { name: "Every pair, tested as text" });
  const pair = section.getByRole("heading", { level: 3 });
  const changes = section.getByRole("button", { name: /^Change the (text|background) to #/ });
  const before = await colours(page);
  const weak = await pair.textContent();
  await expect(changes).toHaveCount(2);
  // What the repair costs stands beside it.
  await expect(section.getByText("#B4204F would no longer pass with Deep Magenta.", { exact: false })).toBeVisible();
  // Two clicks repair one pair, not the next one as well.
  await changes.first().dblclick();
  await expect(section.getByText(/^This pair reaches (4\.[5-9]|[5-9]|\d\d)/)).toBeVisible();
  await page.waitForTimeout(200);
  const after = await colours(page);
  expect(after.filter((hex, at) => hex !== before[at])).toHaveLength(1);
  await button(page, "Show the next weak pair").click();
  await expect(changes.first()).toBeVisible();
  await expect(pair).not.toHaveText(weak ?? "");
  await undoInMessage(page, "is now");
  await expect.poll(() => colours(page)).toEqual(before);
  expect(problems).toEqual([]);
});

test("exports every format, and what is shown is what is saved", async ({ page }) => {
  const problems = await start(page, linkTo(OWN, "export"));
  const tool = drawer(page);
  await tool.getByLabel("Palette name").fill("Moonrise № 1");
  await tool.getByLabel("Variable prefix").fill("Lido");
  await expect(tool.locator("pre")).toContainText("--lido-1: #101820;");
  await choose(tool, "OKLCH");
  await expect(tool.locator("pre")).toContainText("--lido-1: oklch(");
  await choose(tool, "HEX");
  await shoot(page, "palettelab-export");

  const formats: [string, RegExp, (data: Buffer, text: string) => void][] = [
    ["CSS variables", /\.css$/, (_, text) => expect(text).toContain("--lido-5: #D1495B;")],
    ["Tailwind CSS", /\.css$/, (_, text) => expect(text).toContain("@theme {")],
    ["SCSS", /\.scss$/, (_, text) => expect(text).toContain("$lido-2: #F2AA4C;")],
    ["JSON", /\.json$/, (_, text) => expect(JSON.parse(text).colors[3].hex).toBe("#2F6690")],
    ["Design tokens", /\.json$/, (_, text) => expect(JSON.parse(text).lido["lido-1"].$value.hex).toBe("#101820")],
    ["GIMP palette", /\.gpl$/, (_, text) => expect(text).toMatch(/^GIMP Palette\nName: Moonrise № 1\n[\s\S]*\n *16 +24 +32\t/)],
    ["Adobe swatches", /\.ase$/, (data) => expect([data.toString("latin1", 0, 4), data.readUInt32BE(8)]).toEqual(["ASEF", 7])],
    ["SVG sheet", /\.svg$/, (_, text) => expect(text).toMatch(/^<svg [\s\S]*#101820[\s\S]*<\/svg>\s*$/)],
    ["PNG sheet", /\.png$/, (data) => expect([data.toString("latin1", 1, 4), data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual(["PNG", 2400, 1260])],
  ];
  for (const [name, ending, check] of formats) {
    await choose(tool, name);
    const { name: file, data } = await save(page, () => tool.getByRole("button", { name: "Download" }).click());
    expect(file).toMatch(ending);
    check(data, data.toString("utf8"));
    if (!(await tool.locator("pre").count())) continue;
    const shown = await tool.locator("pre").textContent();
    expect(data.toString("utf8")).toBe(shown);
    await tool.getByRole("button", { name: "Copy", exact: true }).click();
    await expect.poll(() => clipboard(page)).toBe(shown);
  }
  expect(problems).toEqual([]);
});

test("a swatch file that was saved here opens again with its name", async ({ page }) => {
  await start(page, linkTo(OWN, "export"));
  await drawer(page).getByLabel("Palette name").fill("Night shift");
  const files: { name: string; data: Buffer }[] = [];
  for (const name of ["Adobe swatches", "GIMP palette"]) {
    await choose(drawer(page), name);
    files.push(await save(page, () => drawer(page).getByRole("button", { name: "Download" }).click()));
  }
  for (const { name, data } of files) {
    await page.keyboard.press("Escape");
    await button(page, /^New palette/).click();
    await expect.poll(() => colours(page)).not.toEqual(upper(OWN));
    await page.locator("input[type=file]").setInputFiles({ name: name.replace("Night shift", "download (3)"), mimeType: "application/octet-stream", buffer: data });
    await expect.poll(() => colours(page)).toEqual(upper(OWN));
    await openTool(page, "Library");
    await expect(drawer(page).getByLabel("Name", { exact: true })).toHaveValue("Night shift");
  }
  // Design tokens hold numbers beside every value, and words that are names of colours as well.
  await start(page, linkTo(OWN, "export"));
  await choose(drawer(page), "Design tokens");
  const { name, data } = await save(page, () => drawer(page).getByRole("button", { name: "Download" }).click());
  await page.locator("input[type=file]").setInputFiles({ name, mimeType: "application/json", buffer: data });
  await expect(drawer(page).getByText("5 colours found")).toBeVisible();
  await expect(drawer(page).getByRole("checkbox", { checked: true })).toHaveCount(5);
});

test("the library keeps names and tags, finds them, and travels as one file", async ({ page }) => {
  const problems = await start(page, linkTo(OWN, "library"));
  const tool = drawer(page);
  await tool.getByLabel("Name", { exact: true }).fill("Harbour at six");
  await tool.getByLabel("Tags, with commas between them").fill("client, spring");
  await tool.getByRole("button", { name: "Save", exact: true }).click();
  await expect(tool.getByRole("button", { name: "Load Harbour at six (5 colours)" })).toBeVisible();
  await expect(tool.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await expect(tool.getByLabel("Name", { exact: true })).toHaveValue("Harbour at six");

  // The shortcut takes the tags along that stand in the field.
  await button(page, /^New palette/).click();
  await tool.getByLabel("Tags, with commas between them").fill("draft");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(tool.getByRole("button", { name: /^Load / })).toHaveCount(2);
  await shoot(page, "palettelab-library");
  // Saved in a hurry, and named afterwards.
  await tool.getByLabel("Name", { exact: true }).fill("Low tide");
  await tool.getByRole("button", { name: "Save", exact: true }).click();
  await expect(tool.getByRole("button", { name: "Load Low tide (5 colours)" })).toBeVisible();
  await expect(tool.getByRole("button", { name: /^Load / })).toHaveCount(2);
  await expect(tool.getByRole("button", { name: "Save", exact: true })).toBeDisabled();

  await tool.getByRole("searchbox").fill("spring harb");
  await expect(tool.getByRole("button", { name: /^Load / })).toHaveCount(1);
  await tool.getByRole("searchbox").fill("nothing like it");
  await expect(tool.getByText("No palette matches that.")).toBeVisible();
  await tool.getByRole("button", { name: "Show all palettes" }).click();
  await tool.getByRole("textbox", { name: "Rename Harbour at six" }).fill("Harbour at seven");
  await page.keyboard.press("Enter");
  await expect(tool.getByRole("button", { name: "Load Harbour at seven (5 colours)" })).toBeVisible();
  await undoInMessage(page, "Saved “Harbour at seven”");
  await expect(tool.getByRole("button", { name: "Load Harbour at six (5 colours)" })).toBeVisible();
  await tool.getByRole("textbox", { name: "Rename Harbour at six" }).fill("Harbour at seven");
  await page.keyboard.press("Enter");
  await expect(tool.getByRole("button", { name: "Load Harbour at seven (5 colours)" })).toBeVisible();

  const file = await save(page, () => tool.getByRole("button", { name: "Save all as one file" }).click());
  expect(file.name).toMatch(/^palettes \d{4}-\d\d-\d\d\.json$/);
  const { palettes } = JSON.parse(file.data.toString("utf8"));
  expect(palettes[0].tags).toEqual(["draft"]);
  expect(palettes[1]).toMatchObject({ name: "Harbour at seven", tags: ["client", "spring"], colors: OWN });

  // A double click takes one away, and the way back is there after more work on the palette.
  await tool.getByRole("button", { name: /^Delete / }).first().dblclick();
  await expect(tool.getByRole("button", { name: /^Load / })).toHaveCount(1);
  await page.keyboard.press("Space");
  await undoInMessage(page, "Deleted");
  await expect(tool.getByRole("button", { name: /^Load / })).toHaveCount(2);
  await tool.getByRole("button", { name: "Delete Harbour at seven" }).click();

  await page.locator("input[type=file]").setInputFiles({ name: "from-a-friend.json", mimeType: "application/json", buffer: file.data });
  await expect(message(page, "Added 1 palette to your library")).toContainText("1 palette was already there");
  const before = await colours(page);
  await tool.getByRole("button", { name: "Load Harbour at seven (5 colours)" }).dblclick();
  await expect.poll(() => colours(page)).toEqual(upper(OWN));
  await undoInMessage(page, "Loaded “Harbour at seven”");
  await expect.poll(() => colours(page)).toEqual(before);

  // A reload right after typing keeps what was typed.
  await tool.getByRole("textbox", { name: "Rename Harbour at seven" }).fill("Harbour at eight");
  await page.reload();
  await settle(page);
  await expect(drawer(page).getByRole("button", { name: /^Load / })).toHaveCount(2);
  await expect(drawer(page).getByRole("button", { name: "Load Harbour at eight (5 colours)" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("the library holds two hundred palettes and long names, also on the smallest phone", async ({ page }) => {
  const long = "Everything the night shift painted while the pool was closed";
  const many = Array.from({ length: 200 }, (_, at) => ({
    id: `old-${at}`,
    name: at ? `Lane ${at}` : long,
    tags: [`week ${at % 40}`, "pool"],
    colors: [0, 1, 2, 3, 4].map((step) => `#${(0x101010 * (step + 1) + at * 257).toString(16).padStart(6, "0")}`),
    createdAt: 1_760_000_000_000 + at,
  }));
  await page.addInitScript((list) => localStorage.setItem("palettelab:library:v1", JSON.stringify(list)), many);
  const problems = await start(page, linkTo(OWN, "library"));
  const tool = drawer(page);
  const rows = tool.getByRole("button", { name: /^Load / });
  await expect(rows).toHaveCount(200);
  await expect(tool.getByRole("button", { name: /^week / })).toHaveCount(23);
  await tool.getByRole("button", { name: "Show all 41 tags" }).click();
  await tool.getByRole("button", { name: /^week 39/ }).click();
  await expect(rows).toHaveCount(5);
  await tool.getByRole("searchbox").fill("lane 199");
  await expect(rows).toHaveCount(1);
  await tool.getByRole("searchbox").fill("painted");
  await expect(tool.getByText("No palette matches that.")).toBeVisible();
  await tool.getByRole("button", { name: "Show all palettes" }).click();
  await expect(tool.getByRole("textbox", { name: `Rename ${long}` })).toHaveValue(long);
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await overflow(page)).toEqual([]);
  await tool.getByRole("button", { name: `Delete ${long}` }).click();
  await expect(rows).toHaveCount(199);
  await expect(message(page, long)).toBeVisible();
  await shoot(page, "palettelab-library-phone");
  expect(problems).toEqual([]);
});

test("an Undo leaves alone what another tab has saved since", async ({ page, context }) => {
  await start(page, linkTo(OWN, "library"));
  const other = await context.newPage();
  await start(other, linkTo(["#0b3c49", "#ff7f51", "#ffe4b5"], "library"));
  const saved = (tab: Page) => drawer(tab).getByRole("button", { name: /^Load / });
  await button(page, "Save").last().click();
  await expect(saved(other)).toHaveCount(1);
  await button(other, "Save").last().click();
  await expect(saved(page)).toHaveCount(2);
  await undoInMessage(page, "Saved");
  await expect(saved(page)).toHaveCount(1);
  await expect(saved(other)).toHaveCount(1);
  await expect(saved(other)).toHaveAccessibleName(/\(3 colours\)$/);
});

test("the privacy page says what is kept, deletes it, and gives it back", async ({ page }) => {
  const problems = await start(page, "/");
  const kept = page.getByRole("region", { name: "Saved in this browser" });
  const visit = async () => {
    await page.goto("/privacy/");
    await settle(page);
  };
  await visit();
  await expect(kept.getByText("No palettes yet.", { exact: false })).toBeVisible();
  await expect(kept.getByRole("button", { name: "Clear saved work" })).toBeDisabled();
  // A lock is something to keep already. A double click does not open it again.
  await page.goto("/");
  await settle(page);
  await columns(page).nth(1).getByRole("button", { name: /^Lock/ }).dblclick();
  await visit();
  await expect(kept.getByText("The palette on screen, with its name and locks")).toBeVisible();

  await start(page, linkTo(OWN));
  await page.keyboard.press("ControlOrMeta+s");
  await button(page, /^New palette/).click();
  await expect.poll(() => colours(page)).not.toEqual(upper(OWN));
  const mine = await colours(page);
  await visit();
  await expect(kept.getByText("2 palettes in the strip of recent ones")).toBeVisible();
  await expect(kept.getByText("1 palette in your library")).toBeVisible();
  await kept.getByRole("button", { name: "Clear saved work" }).click();
  await kept.getByRole("button", { name: "Delete the library" }).click();
  await expect(kept.getByText("No palettes yet.", { exact: false })).toBeVisible();
  await expect.poll(async () => upper(await worn(page, 5))).not.toEqual(mine);
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toMatch(/101820|f2aa4c/i);
  await undoInMessage(page, "Cleared the saved work");
  await undoInMessage(page, "Deleted 1 palette from your library");
  await expect(kept.getByText("2 palettes in the strip of recent ones")).toBeVisible();
  await expect(kept.getByText("1 palette in your library")).toBeVisible();
  await expect.poll(async () => upper(await worn(page, 5))).toEqual(mine);
  await page.reload();
  await settle(page);
  await expect(kept.getByText("1 palette in your library")).toBeVisible();
  expect(upper(await worn(page, 5))).toEqual(mine);
  expect(problems).toEqual([]);
});

test("turns the palette into interface colours that pass every check", async ({ page }) => {
  const problems = await start(page, linkTo(OWN, "roles"));
  const tool = drawer(page);
  await expect(tool.getByText("28 of 28 checks pass")).toBeVisible();
  await expect(tool.locator("pre")).toContainText("--on-accent:");
  await expect(tool.locator("pre")).toContainText("prefers-color-scheme: dark");
  const accent = async () => /--accent: (#\w+)/.exec((await tool.locator("pre").textContent()) ?? "")?.[1];
  await choose(tool.getByRole("group", { name: "Accent, for main buttons and links" }), /^#101820/);
  await expect.poll(accent).toBe("#101820");
  await expect(tool.getByText("28 of 28 checks pass")).toBeVisible();
  await choose(tool, "Design tokens");
  const { name, data } = await save(page, () => tool.getByRole("button", { name: "Download" }).click());
  expect(name).toMatch(/\.tokens\.json$/);
  const tokens = JSON.parse(data.toString("utf8"));
  expect(Object.keys(tokens)).toEqual(["light", "dark"]);
  expect(tokens.light.accent.$value.hex).toBe("#101820");
  expect(problems).toEqual([]);
});

test("a scale keeps the colour it is made of", async ({ page }) => {
  const problems = await start(page, linkTo(OWN, "scale"));
  const tool = drawer(page);
  await choose(tool.getByRole("group", { name: "Base colour" }), /^#2F6690/);
  const steps = tool.locator(".scale").getByRole("button");
  await expect(steps).toHaveCount(11);
  await expect(steps.filter({ hasText: "Base" })).toContainText("#2F6690");
  await tool.getByLabel("Scale name").fill("Ocean");
  await expect(tool.locator("pre")).toContainText("--ocean-950:");
  await button(page, "Use 5 steps as the palette").dblclick();
  await expect.poll(() => colours(page)).not.toEqual(upper(OWN));
  await undoInMessage(page, "Scale steps loaded into the palette");
  await expect.poll(() => colours(page)).toEqual(upper(OWN));
  expect(problems).toEqual([]);
});

test("shows the palette to other eyes, and says so", async ({ page }) => {
  await start(page, linkTo(OWN));
  // A double click opens the drawer and does not close it again.
  await page.getByRole("navigation", { name: "Tools" }).getByRole("button", { name: "Vision" }).dblclick();
  await page.waitForTimeout(300);
  await expect(drawer(page)).toBeVisible();
  await drawer(page).getByText("Achromatopsia").click();
  const note = page.getByText("The columns are shown as with Achromatopsia");
  await expect(note).toBeVisible();
  const seen = await page.locator(".board").evaluate((board) => getComputedStyle(board).getPropertyValue("--c1").trim());
  expect(seen).toMatch(/^#(\w\w)\1\1$/);
  expect(await colours(page)).toEqual(upper(OWN));
  await shoot(page, "palettelab-vision");
  await button(page, "Show the real colours").click();
  await expect(note).toBeHidden();
});

test("in a contrast theme of the system the palette stays what it is, and what is chosen can be seen", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const problems = await start(page, linkTo(OWN, "scale"));
  const fill = (part: Locator) => part.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(await fill(drawer(page).locator(".pick-row label").first())).toBe("rgb(16, 24, 32)");
  const open = page.getByRole("navigation", { name: "Tools" }).getByRole("button", { name: "Scale", exact: true });
  expect(await fill(open)).not.toBe(await fill(page.locator("body")));
  expect(await serious(page)).toEqual([]);
  await shoot(page, "palettelab-contrast-theme");
  expect(problems).toEqual([]);
});

test("goes back to one of the last palettes", async ({ page }) => {
  await start(page, linkTo(OWN));
  for (let i = 0; i < 4; i += 1) {
    const before = await colours(page);
    await page.keyboard.press("Space");
    await expect.poll(() => colours(page)).not.toEqual(before);
  }
  const strip = page.getByRole("list", { name: "The last twenty palettes" }).getByRole("button");
  await expect(strip).toHaveCount(5);
  await settle(page, 700);
  await shoot(page, "palettelab-strip");
  await strip.last().click();
  await expect.poll(() => colours(page)).toEqual(upper(OWN));
});

test("works without a mouse", async ({ page }) => {
  await start(page, "/");
  const first = await colours(page);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect.poll(() => colours(page)).not.toEqual(first);
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => document.activeElement?.textContent?.trim() === "Open in the generator")) break;
  }
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/generator\//);
  await settle(page);
  const export_ = page.getByRole("button", { name: "Export", exact: true });
  await export_.focus();
  await page.keyboard.press("Enter");
  await expect(drawer(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toBeHidden();
  await expect(export_).toBeFocused();

  // What is taken away on the keyboard hands the focus on to its neighbour.
  const [a, b, c, d, e] = await colours(page);
  await columns(page).nth(1).getByRole("button", { name: /^Copy #/ }).first().focus();
  await page.keyboard.press("Delete");
  await expect.poll(() => colours(page)).toEqual([a, c, d, e]);
  await expect(columns(page).nth(1).getByRole("button", { name: `Copy ${c}` })).toBeFocused();
  await columns(page).nth(3).getByRole("button", { name: /^Remove/ }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => colours(page)).toEqual([a, c, d]);
  await expect(columns(page).nth(2).getByRole("button", { name: `Remove ${d}` })).toBeFocused();
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => colours(page)).toEqual([a, b, c, d, e]);
});

test("keeps header, labels and headline apart with any number of colours", async ({ page }) => {
  test.setTimeout(120_000);
  const found: string[] = [];
  for (const count of [2, 3, 4, 5, 6, 8, 10]) {
    const colors = Array.from({ length: count }, (_, at) => `#${[40, 110, 200].map((from) => ((from + at * 47) % 256).toString(16).padStart(2, "0")).join("")}`);
    for (const address of [`/${linkTo(colors).slice("/generator/".length)}`, linkTo(colors)]) {
      await page.goto("about:blank");
      await page.goto(address);
      await settle(page, 100);
      for (const width of [320, 360, 390, 760, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.waitForTimeout(60);
        const where = `${count} colours, ${width} px, ${address.split("#")[0]}: `;
        found.push(...(await overflow(page)).map((one) => where + one));
        const [labels, headline] = await page.evaluate(() => {
          const low = Math.max(...[...document.querySelectorAll(".hero :is(.col-label .hex, .col-lock svg)")].map((part) => part.getBoundingClientRect().bottom));
          return [low, document.querySelector(".hero h1 span")?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY];
        });
        if (labels > headline + 1) found.push(`${where}labels end at ${Math.round(labels)}, the headline begins at ${Math.round(headline)}`);
        // A column is a button down to the edge, behind the plate only as far as it is seen.
        const ends = await page.evaluate(async () => {
          // The height of the plate is measured in one frame and counts in the next.
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          const [hero, plate] = [".hero", ".intro"].map((name) => document.querySelector(name)?.getBoundingClientRect());
          if (!hero || !plate) return [];
          return [...document.querySelectorAll(".hero .col-copy")].flatMap((one) => {
            const { left, right, bottom } = one.getBoundingClientRect();
            const end = left < plate.right - 3 && right > plate.left + 3 ? plate.top : hero.bottom;
            return Math.abs(bottom - end) > 1 ? [`“${one.ariaLabel}” ends at ${Math.round(bottom)}, not at ${Math.round(end)}`] : [];
          });
        });
        found.push(...ends.map((one) => where + one));
      }
    }
  }
  expect(found).toEqual([]);
});

/** Many states side by side in one picture, for people to look at. */
async function sheet(browser: Browser, pictures: readonly string[], name: string, wide: number, high: number, across: number): Promise<void> {
  const board = await browser.newPage({ viewport: { width: across * (wide + 12), height: Math.ceil(pictures.length / across) * (high + 12) } });
  await board.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;gap:12px;background:#7a7f8a">${pictures.map((data) => `<img width="${wide}" src="data:image/jpeg;base64,${data}">`).join("")}</body>`);
  await shoot(board, name);
  await board.close();
}
const picture = async (page: Page) => (await page.screenshot({ type: "jpeg", quality: 82 })).toString("base64");

/** Names of colours that reach into the buttons below them or into the next column, and drawers that go on beyond the edge of the window. */
const crowded = (page: Page) =>
  page.evaluate(() => {
    const wide = [...document.querySelectorAll(".drawer-body")].filter((body) => body.scrollWidth > body.clientWidth + 1).map((body) => `the drawer needs ${body.scrollWidth} of ${body.clientWidth} px`);
    const near = [...document.querySelectorAll(".cols li")].flatMap((column) => {
      const [name, own] = [column.querySelector(".col-name"), column.getBoundingClientRect()];
      const parts = [...column.querySelectorAll(".col-lock, .col-tools button, .col-label .hex")].filter((part) => part.checkVisibility());
      const boxes = parts.map((part) => [part, part.getBoundingClientRect()] as const);
      const out = boxes.filter(([, box]) => box.left < own.left - 1 || box.right > own.right + 1).map(([part]) => `${part.className} is wider than its column`);
      if (!name?.checkVisibility()) return out;
      const text = name.getBoundingClientRect();
      const met = boxes.filter(([part, box]) => !part.matches(".hex") && text.bottom > box.top + 1 && text.top < box.bottom - 1 && text.right > box.left + 1 && text.left < box.right - 1);
      return [...out, ...met.map(([part]) => `“${name.textContent}” reaches into ${part.className || part.ariaLabel}`)];
    });
    return [...wide, ...near];
  });

const TOOLS = ["image", "text", "scale", "contrast", "vision", "preview", "roles", "library", "export"];
const POOL = ["#0f6e74", "#ffe9f0", "#3d1145", "#ffd34d", "#e8607f"];
/** As many colours as a palette can have. */
const FULL = [...POOL, "#1b4965", "#9bc1bc", "#f4f1bb", "#ed6a5a", "#5d576b"];
for (const [size, theme, wide, across] of [
  ["desktop", "light", 800, 4],
  ["desktop", "dark", 800, 4],
  ["tablet", "light", 480, 6],
  ["phone", "light", 390, 6],
  ["phone", "dark", 390, 6],
] as const)
  test(`every drawer opens from its address, fits and can be read, ${size}, ${theme}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const touch = size !== "desktop";
    const context = await browser.newContext({ viewport: sizes[size], colorScheme: theme, hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    const problems = watch(page);
    const found: string[] = [];
    const pictures: string[] = [];
    for (const [colors, tool] of [...TOOLS.map((tool) => [POOL, tool] as const), [FULL, ""], [FULL, "scale"], [FULL, "contrast"]] as const) {
      const place = `${tool || "generator"}, ${colors.length} colours`;
      await page.goto("about:blank");
      await page.goto(linkTo(colors, tool));
      await settle(page, 300);
      await expect(drawer(page)).toBeVisible({ visible: tool !== "" });
      if (tool === "image") {
        await button(page, "Try a sample image").click();
        await expect(button(page, "Use as palette")).toBeVisible();
      }
      if (tool === "text") await button(page, "Try a sample").click();
      await page.waitForTimeout(200);
      pictures.push(await picture(page));
      // A message lies over the page until it is closed.
      const close = page.locator(".k-toast .k-icon-button");
      if (await close.isVisible()) await close.click();
      await expect(page.locator(".k-toast")).toHaveCount(0);
      found.push(
        ...(await overflow(page)).map((one) => `${place}, too wide: ${one}`),
        ...(await crowded(page)).map((one) => `${place}: ${one}`),
        // A column goes on below the drawer. It is copied with a click above it.
        ...(await covered(page)).filter((one) => !one.includes("col-copy")).map((one) => `${place}: ${one}`),
        ...(await serious(page)).map((one) => `${place}: ${one}`),
      );
    }
    await sheet(browser, pictures, `palettelab-drawers.${size}.${theme}`, wide, Math.round((wide * sizes[size].height) / sizes[size].width), across);
    await context.close();
    expect(found).toEqual([]);
    expect(problems).toEqual([]);
  });

/** Makes every text that is still in English almost half as long again, as another language may. */
const stretch = (page: Page, lang: string) =>
  page.evaluate((known) => {
    const done = new Set(known);
    const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = words.nextNode(); node; node = words.nextNode()) {
      const text = node.nodeValue ?? "";
      // Codes such as AA and OKLCH are the same everywhere.
      if (!/\p{L}\p{Ll}/u.test(text) || done.has(text.trim()) || node.parentElement?.closest("[data-kit], [data-user-content], [translate=no], script, style, noscript, pre, kbd, svg, textarea, option, .hex, .mark")) continue;
      node.nodeValue = `${text} ${text.replace(/^\s+/, "").slice(0, Math.ceil(text.length * 0.42))}`;
    }
  }, Object.values(JSON.parse(readFileSync(`public/locales/${lang}.json`, "utf8")) as Record<string, string>));
/** Texts that stick out of the button or label they stand in. */
const outside = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main button, main label, main a, header button")].flatMap((part) => {
      const box = part.getBoundingClientRect();
      if (!box.width || !part.checkVisibility() || part.closest("[data-kit], [inert]")) return [];
      const range = document.createRange();
      return [...part.childNodes].flatMap((node) => {
        range.selectNodeContents(node);
        const words = range.getBoundingClientRect();
        const shown = node instanceof Element ? !node.matches(".unseen") && getComputedStyle(node).position !== "absolute" : true;
        return shown && words.width && (words.right > box.right + 1 || words.left < box.left - 1 || words.bottom > box.bottom + 1) ? [`${part.className || part.tagName} “${(part.textContent ?? "").slice(0, 40)}”`] : [];
      });
    }),
  );
/** Words in headings, buttons and labels that are broken in the middle. */
const broken = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main :is(h2, h3, button, label, .btn)")].flatMap((part) => {
      if (!part.checkVisibility() || part.closest("[data-kit], [inert]")) return [];
      const found: string[] = [];
      const texts = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      for (let node = texts.nextNode(); node; node = texts.nextNode()) {
        // Words that are only read aloud stand in a box of one pixel.
        if ((node.parentElement?.clientWidth ?? 0) === 1) continue;
        for (const match of (node.nodeValue ?? "").matchAll(/\p{L}+/gu)) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          if (new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1) found.push(`“${match[0]}” is broken`);
        }
      }
      return found;
    }),
  );
for (const [lang, width, height] of [
  ["de", 1280, 760],
  ["de", 320, 640],
  ["uk", 320, 640],
  ["ru", 744, 1133],
  ["ar", 1280, 760],
  ["ar", 320, 640],
] as const)
  test(`holds longer words and the other direction, ${lang}, ${width}`, async ({ page, browser }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height });
    const found: string[] = [];
    const pictures: string[] = [];
    const home: string[] = [];
    const pages: Record<string, string> = { home: "/", generator: linkTo(POOL), mixer: linkTo(POOL), faq: "/faq/", privacy: "/privacy/" };
    for (const place of ["home", "generator", "mixer", ...TOOLS, "faq", "privacy"]) {
      const [path, hash = ""] = (pages[place] ?? linkTo(POOL, place)).split("#");
      await page.goto("about:blank");
      await page.goto(`${path}${path.includes("?") ? "&" : "?"}lang=${lang}${hash && `#${hash}`}`);
      await page.waitForFunction((wanted) => document.documentElement.lang === wanted, lang);
      if (place === "mixer") await page.locator(".col-tools button[aria-expanded]").nth(1).click();
      await settle(page, 200);
      if (lang === "de" || lang === "ru") await stretch(page, lang);
      await page.waitForTimeout(100);
      pictures.push(await picture(page));
      // The tool that is open can be seen among the others, also once its words have become longer.
      const hidden = await page.evaluate(() => {
        const [box, row] = [document.querySelector(".tools-row [aria-expanded=true]")?.getBoundingClientRect(), document.querySelector(".tools-row")?.getBoundingClientRect()];
        return box && row && (box.left < row.left - 1 || box.right > row.right + 1) ? ["the open tool is out of sight"] : [];
      });
      // The shared styles for other languages change every link in a header: both plates still have to be as high as each other.
      const plates = await page.evaluate(() => [...document.querySelectorAll(".head > *")].map((plate) => `${Math.round(plate.getBoundingClientRect().height)} px high`));
      found.push(...[...(await overflow(page)), ...(await outside(page)), ...(await broken(page)), ...(await crowded(page)), ...hidden, ...(new Set(plates).size > 1 ? plates : [])].map((one) => `${place}: ${one}`));
      if (place !== "home") continue;
      for (let from = height, end = await page.evaluate(() => document.documentElement.scrollHeight); from < end; from += height) {
        await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), from);
        await page.waitForTimeout(120);
        home.push(await picture(page));
      }
    }
    const wide = { 320: 320, 744: 480, 1280: 800 }[width];
    const high = Math.round((wide * height) / width);
    await sheet(browser, pictures, `palettelab-words.${lang}.${width}`, wide, high, { 320: 7, 744: 7, 1280: 4 }[width]);
    await sheet(browser, home, `palettelab-words-home.${lang}.${width}`, wide, high, { 320: 8, 744: 5, 1280: 4 }[width]);
    expect(found).toEqual([]);
  });

test.describe("on a phone", () => {
  test.use({ viewport: sizes.phone, hasTouch: true, isMobile: true });

  test("the whole way from a new palette to a file", async ({ page }) => {
    const problems = await start(page, linkTo(OWN));
    await shoot(page, "palettelab-phone");
    await columns(page).nth(0).getByRole("button", { name: /^Lock/ }).tap();
    await button(page, "New palette").tap();
    await expect.poll(() => colours(page)).not.toEqual(upper(OWN));
    expect((await colours(page))[0]).toBe(OWN[0].toUpperCase());
    await button(page, "Undo").tap();
    await expect.poll(() => colours(page)).toEqual(upper(OWN));

    // Up and down here, because the columns are rows.
    const grip = await columns(page).nth(0).getByRole("button", { name: /^Reorder/ }).boundingBox();
    const row = await columns(page).nth(0).boundingBox();
    if (!grip || !row) throw new Error("no rows");
    await page.mouse.move(grip.x + 20, grip.y + 20);
    await page.mouse.down();
    await page.mouse.move(grip.x + 20, grip.y + 20 + row.height, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => (await colours(page)).slice(0, 2)).toEqual(upper([OWN[1], OWN[0]]));

    await button(page, `Edit ${OWN[2].toUpperCase()}`).tap();
    await expect(drawer(page).getByLabel("HEX")).toBeVisible();
    await settle(page, 300);
    await shoot(page, "palettelab-phone-mixer");
    await drawer(page).getByLabel("HEX").fill("#00aa88");
    await expect.poll(async () => (await colours(page))[2]).toBe("#00AA88");
    await drawer(page).getByRole("button", { name: "Close" }).tap();

    // The table is above the chosen pair here, so the pair has to come into sight.
    await page.getByRole("navigation", { name: "Tools" }).getByRole("button", { name: "Contrast" }).tap();
    await drawer(page).getByRole("button", { name: /^Text #00AA88 on background #D1495B/ }).tap();
    await expect(drawer(page).locator(".ratio b")).toBeInViewport({ ratio: 1 });
    await expect(drawer(page).getByText("Repair to")).toBeInViewport({ ratio: 1 });
    await shoot(page, "palettelab-phone-contrast");

    await button(page, "Export").tap();
    await expect(drawer(page).locator("pre")).toContainText("#00AA88");
    const { data } = await save(page, () => drawer(page).getByRole("button", { name: "Download" }).tap());
    expect(data.toString("utf8")).toContain("--palette-3: #00AA88;");
    await page.reload();
    await settle(page);
    expect((await colours(page))[2]).toBe("#00AA88");
    expect(problems).toEqual([]);
  });
});

for (const [width, height] of [
  [844, 390],
  [667, 375],
] as const)
  test.describe(`on a phone that is turned, ${width} by ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test("the palette fits with its buttons, and a tool has room", async ({ page }) => {
      const problems = await start(page, linkTo(OWN));
      const seen = (part: Locator) =>
        part.evaluate((element) => {
          const { top, bottom } = element.getBoundingClientRect();
          return Math.round(Math.min(bottom, innerHeight) - Math.max(top, 0));
        });
      const tools = page.getByRole("navigation", { name: "Tools" });
      await expect(button(page, "New palette")).toBeInViewport({ ratio: 1 });
      await expect(columns(page)).toHaveCount(5);
      // The columns stand here as they do on a desktop.
      const [first, second] = await columns(page).evaluateAll((all) => all.map((column) => column.getBoundingClientRect().left));
      expect(second).toBeGreaterThan(first);
      await shoot(page, `palettelab-turned.${width}`);
      // The plates of the header stand on the upper end of the columns. The code of each colour is free for a finger.
      for (const column of await columns(page).all()) await column.locator(".col-copy").tap({ trial: true, position: { x: 60, y: 82 } });
      const wrong = async () => [...(await overflow(page)), ...(await crowded(page)), ...(await covered(page)).filter((one) => !one.includes("col-copy"))];
      const found = await wrong();
      for (const name of ["Contrast", "Scale", "Image", "Export"]) {
        const press = name === "Export" ? button(page, name) : tools.getByRole("button", { name, exact: true });
        // The look for covered buttons has just scrolled everywhere.
        await settle(page, 200);
        await press.tap();
        await expect(press).toHaveAttribute("aria-expanded", "true");
        await expect.poll(() => seen(drawer(page)), name).toBeGreaterThan(200);
        await expect(press).toBeInViewport({ ratio: 1 });
        await settle(page, 200);
        await shoot(page, `palettelab-turned-${name.toLowerCase()}.${width}`);
        found.push(...(await wrong()).map((one) => `${name}: ${one}`));
      }
      await drawer(page).getByRole("button", { name: "Close" }).tap();
      await expect(drawer(page)).toBeHidden();
      await expect(button(page, "New palette")).toBeInViewport({ ratio: 1 });
      expect(found).toEqual([]);
      expect(problems).toEqual([]);
    });
  });
