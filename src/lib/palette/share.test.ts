import { describe, expect, it } from "vitest";
import { decodePalette, encodePalette, shareUrl } from "./share";

describe("links", () => {
  it("bring back the same palette", () => {
    const colors = ["#0f6e74", "#ffe9f0", "#3d1145"];
    expect(encodePalette(colors)).toBe("#p=0f6e74-ffe9f0-3d1145");
    expect(decodePalette(encodePalette(colors))).toEqual(colors);
    expect(shareUrl(colors, "https://example.test")).toBe("https://example.test/generator/#p=0f6e74-ffe9f0-3d1145");
    expect(shareUrl(colors, "https://example.test", "de")).toBe("https://example.test/generator/?lang=de#p=0f6e74-ffe9f0-3d1145");
  });
  it("may be written by hand", () => {
    expect(decodePalette("#p=abc,000")).toEqual(["#aabbcc", "#000000"]);
    expect(decodePalette("#p=abc-zzz-000-fff")).toEqual(["#aabbcc", "#000000", "#ffffff"]);
  });
  it("without a palette give none", () => {
    for (const hash of ["", "#", "#p=", "#p=abc", "#faq", "#x=1"]) expect(decodePalette(hash), hash).toBeNull();
  });
});
