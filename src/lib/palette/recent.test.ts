import { describe, expect, it } from "vitest";
import { cleanColors, MOST_RECENT, noteRecent, readRecent, type Recent } from "./recent";

const A = ["#000000", "#ffffff"];
const B = ["#111111", "#eeeeee"];
const C = ["#222222", "#dddddd"];
const D = ["#333333", "#cccccc"];

/** A tab that notes what it does. */
function tab(start: Recent[] = []) {
  let list = start;
  let own: string | null = null;
  let count = 0;
  return {
    note(from: string[], to: string[], how: "new" | "edit") {
      count += 1;
      const next = noteRecent(list, { from, to, how, own, at: count, id: () => `id${count}${Math.random()}` });
      list = next.list;
      own = next.own;
      return this;
    },
    /** Another tab puts something in front. */
    interrupt(colors: string[]) {
      list = [{ id: "other", colors, at: 99 }, ...list];
      return this;
    },
    get list() {
      return list;
    },
    get shown() {
      return list.map(({ colors }) => colors[0]);
    },
  };
}

describe("the strip of recent palettes", () => {
  it("begins with the palette somebody came from", () => {
    expect(tab().note(A, B, "new").shown).toEqual([B[0], A[0]]);
  });

  it("gives a new palette a place, and changes it in place while somebody works on it", () => {
    expect(tab().note(A, B, "new").note(B, C, "edit").note(C, D, "edit").shown).toEqual([D[0], A[0]]);
  });

  it("also when another tab puts something in front meanwhile", () => {
    expect(tab().note(A, B, "new").interrupt(["#777777", "#ffffff"]).note(B, C, "edit").note(C, D, "edit").shown).toEqual(["#777777", D[0], A[0]]);
  });

  it("never changes an older palette: work on it becomes a new one", () => {
    // Back to A, and then a change of it.
    expect(tab().note(A, B, "new").note(B, A, "new").note(A, C, "edit").note(C, D, "edit").shown).toEqual([D[0], B[0], A[0]]);
  });

  it("does not repeat a palette that is still in it", () => {
    expect(tab().note(A, B, "new").note(B, A, "new").shown).toEqual([B[0], A[0]]);
  });

  it("keeps the last twenty", () => {
    const strip = tab();
    let from = A;
    for (let i = 0; i < 40; i++) {
      const to = [`#0000${(16 + i).toString(16)}`, "#ffffff"];
      strip.note(from, to, "new");
      from = to;
    }
    expect(strip.list).toHaveLength(MOST_RECENT);
    expect(strip.shown[0]).toBe("#000037");
  });

  it("reads only what is whole", () => {
    expect(readRecent(null)).toEqual([]);
    expect(readRecent("{")).toEqual([]);
    expect(readRecent('{"id":1}')).toEqual([]);
    expect(readRecent('[null, 5, {"id":"a","colors":["#000"]}, {"id":"b","colors":["#000","fff"]}, {"colors":["#000","#fff"]}]')).toEqual([{ id: "b", colors: ["#000000", "#ffffff"], at: 0 }]);
    expect(cleanColors(["red", "#12", 7, "#abc", "#abd"])).toEqual(["#aabbcc", "#aabbdd"]);
  });
});
