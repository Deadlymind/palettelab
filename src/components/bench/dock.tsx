"use client";
import { useEffect, useRef } from "react";
import { t } from "@/i18n";
import { removeColour } from "@/lib/bench/actions";
import { openTool, TOOLS, useTool } from "@/lib/bench/tool";
import { HARMONIES, type HarmonyId, MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";
import { palette, usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";
import { Stepper } from "./fields";

/** Everything that is always at hand: a new palette on one side, the export on the other, the tools between them. */
export function Dock() {
  useLocale();
  const tool = useTool();
  const { swatches, locks, mode } = usePalette();
  const byPointer = useRef(false);
  const row = useRef<HTMLElement>(null);

  // On a phone the row is wider than the screen: the open tool comes into view.
  useEffect(() => {
    const [box, frame] = [row.current?.querySelector("[aria-expanded=true]")?.getBoundingClientRect(), row.current?.getBoundingClientRect()];
    if (box && frame) row.current?.scrollBy({ left: box.left + box.width / 2 - frame.left - frame.width / 2 });
  }, [tool]);

  /** The last colour that is not locked goes first. */
  const less = () => {
    const last = swatches.findLast(({ id }) => !locks.has(id)) ?? swatches[swatches.length - 1];
    removeColour(last.id, last.hex);
  };

  return (
    <div className="dock">
      <div className="dock-make">
        <button type="button" className="btn" onClick={palette.generate}>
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
          <button key={id} type="button" aria-expanded={tool === id} onClick={() => openTool(tool === id ? null : id)}>
            {label}
          </button>
        ))}
      </nav>
      <button type="button" className="btn dock-export" aria-expanded={tool === "export"} onClick={() => openTool(tool === "export" ? null : "export")}>
        Export
      </button>
    </div>
  );
}
