import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

/** The values of a shorthand, with `calc(1rem - 2px)` in one piece. */
const values = (text: string) => text.match(/(?:[^\s()]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))+/g) ?? [];

it("gives languages that run from right to left the same distances, mirrored", () => {
  const here = new URL("./", import.meta.url);
  const files = readdirSync(here).filter((name) => name.endsWith(".css"));
  expect(files.length).toBeGreaterThan(5);
  const sided = files.flatMap((name) =>
    [...readFileSync(new URL(name, here), "utf8").matchAll(/^\s*(padding|margin|inset|border-width|(?:(?:padding|margin|border)-)?(?:left|right)): (.+);$/gm)]
      .filter(([, property, value]) => {
        const [, right, , left = right] = values(value);
        return /left|right/.test(property) || left !== right;
      })
      .map(([line]) => `${name}: ${line.trim()}`),
  );
  expect(sided).toEqual([]);
});
