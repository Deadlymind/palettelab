"use client";
import { type RefObject, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { removeColour } from "@/lib/bench/actions";
import { openTool, TOOLS, useTool } from "@/lib/bench/tool";
import { HARMONIES, type HarmonyId, MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";
import { single } from "@/lib/clicks";
import { newPalette } from "@/lib/palette/generate";
import { palette, usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";
import { Stepper } from "./fields";

/** Whether the tools need a row of their own. How much room they take depends on the language. */
function useTwoRows(dock: RefObject<HTMLElement | null>): boolean {
  const [two, setTwo] = useState(false);
  useEffect(() => {
    const own = dock.current;
    if (!own) return;
    const [make, tools, out] = Array.from(own.children);
    const words = Array.from(tools.children);
    const width = (part: Element) => part.getBoundingClientRect().width;
    const observer = new ResizeObserver(() => {
      const { paddingInlineStart, paddingInlineEnd, columnGap } = getComputedStyle(own);
      const room = width(own) - Number.parseFloat(paddingInlineStart) - Number.parseFloat(paddingInlineEnd) - 2 * Number.parseFloat(columnGap);
      setTwo(words.reduce((sum, word) => sum + width(word), width(make) + width(out)) > room);
    });
    for (const part of [own, make, out, ...words]) observer.observe(part);
    return () => observer.disconnect();
  }, [dock]);
  return two;
}

/** Everything that is always at hand: a new palette on one side, the export on the other, the tools between them. */
export function Dock() {
  useLocale();
  const tool = useTool();
  const { swatches, locks, mode } = usePalette();
  const byPointer = useRef(false);
  const row = useRef<HTMLElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const two = useTwoRows(dock);

  // In a narrow window the row is wider than the screen: the open tool comes into view, again when the words change with the language.
  useEffect(() => {
    const own = row.current;
    const open = own?.querySelector("[aria-expanded=true]");
    if (!own || !open) return;
    const observer = new ResizeObserver(() => {
      const [box, frame] = [open.getBoundingClientRect(), own.getBoundingClientRect()];
      own.scrollBy({ left: box.left + box.width / 2 - frame.left - frame.width / 2 });
    });
    for (const part of [own, ...own.children]) observer.observe(part);
    return () => observer.disconnect();
  }, [tool]);

  /** The last colour that is not locked goes first. */
  const less = () => {
    const last = swatches.findLast(({ id }) => !locks.has(id)) ?? swatches[swatches.length - 1];
    removeColour(last.id, last.hex);
  };

  return (
    <div ref={dock} className="dock" data-two={two ? "" : undefined}>
      <div className="dock-make">
        <button type="button" className="btn" onClick={newPalette}>
          <span>New palette</span>
          <kbd>Space</kbd>
        </button>
        <select
          className="entry"
          aria-label={t("Harmony mode")}
          title={t(HARMONIES.find(({ id }) => id === mode)?.hint ?? "")}
          value={mode}
          onPointerDown={() => {
            byPointer.current = true;
          }}
          onKeyDown={() => {
            byPointer.current = false;
          }}
          onChange={(event) => {
            palette.setMode(event.target.value as HarmonyId);
            // Chosen with the mouse, the list lets go of the keyboard, and Space makes a palette with it.
            if (byPointer.current) event.target.blur();
          }}
        >
          {HARMONIES.map(({ id, label }) => (
            <option key={id} value={id}>
              {t(label)}
            </option>
          ))}
        </select>
        <Stepper label={t("Colours")} value={swatches.length} min={MIN_COLORS} max={MAX_COLORS} less={t("Remove a colour")} more={t("Add a colour")} onLess={less} onMore={() => palette.insert(swatches.length)} />
      </div>
      <nav ref={row} className="tools-row" aria-label="Tools">
        {TOOLS.map(({ id, label }) => (
          <button key={id} type="button" aria-expanded={tool === id} onClick={single(() => openTool(tool === id ? null : id))}>
            {label}
          </button>
        ))}
      </nav>
      <button type="button" className="btn dock-export" aria-expanded={tool === "export"} onClick={single(() => openTool(tool === "export" ? null : "export"))}>
        Export
      </button>
    </div>
  );
}
