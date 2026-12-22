import { describe, expect, it } from "vitest";
import { opening } from "./paint";
import { encodePalette, shareUrl } from "./share";

describe("links", () => {
  it("bring back the same palette", () => {
    const colors = ["#0f6e74", "#ffe9f0", "#3d1145"];
    expect(encodePalette(colors)).toBe("#p=0f6e74-ffe9f0-3d1145");
    expect(opening(encodePalette(colors), null, null)).toEqual(colors);
  });
  it("carry the language along, unless it is English", () => {
    expect(shareUrl(["#000000", "#ffffff"], "https://example.test")).toBe("https://example.test/generator/#p=000000-ffffff");
    expect(shareUrl(["#000000", "#ffffff"], "https://example.test", "de")).toBe("https://example.test/generator/?lang=de#p=000000-ffffff");
  });
});
