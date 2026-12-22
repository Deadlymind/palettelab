"use client";
import { Lock, LockOpen } from "lucide-react";
import { type CSSProperties, useRef } from "react";
import { t } from "@/i18n";
import { copy, toast, useCommands } from "@/kit";
import { colorName } from "@/lib/color/names";
import { palette, usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";

/**
 * The columns of the first screen, as something to press. The colours themselves are painted by the
 * field behind them: here are only the words and the buttons, one column per colour.
 */
export function Columns() {
  useLocale();
  const { swatches, locks } = usePalette();
  /** The column under the pointer or with the focus: that is the one "L" means. */
  const near = useRef<string | null>(null);

  useCommands([
    {
      id: "lock",
      title: t("Lock or unlock the colour under the pointer"),
      group: t("Palette"),
      keys: "l",
      run: () => {
        if (near.current && palette.get().swatches.some(({ id }) => id === near.current)) palette.toggleLock(near.current);
        else toast(t("Point at a colour first, then press L."), { id: "lock" });
      },
    },
  ]);

  return (
    <ul className="cols" aria-label={t("Palette colours")}>
      {swatches.map(({ id, hex }, index) => {
        const locked = locks.has(id);
        const value = hex.toUpperCase();
        return (
          <li
            key={id}
            style={{ "--here": `var(--i${index})`, "--under": `var(--c${index})` } as CSSProperties}
            onPointerEnter={() => {
              near.current = id;
            }}
            onPointerLeave={() => {
              near.current = null;
            }}
            onFocus={() => {
              near.current = id;
            }}
          >
            <p className="col-label">
              <span className="hex" translate="no">
                {value}
              </span>
              <span className="col-name" data-user-content="">
                {colorName(hex)}
              </span>
            </p>
            <button
              type="button"
              className="col-copy"
              aria-label={t("Copy {hex}", { hex: value })}
              onClick={(event) => {
                void copy(value, t("Copied {hex}", { hex: value }));
                // After a click with the mouse, Space should make the next palette and not copy once more.
                if (event.detail > 0) event.currentTarget.blur();
              }}
            />
            <button
              type="button"
              className="col-lock"
              aria-pressed={locked}
              aria-label={t("Lock {hex}", { hex: value })}
              onClick={(event) => {
                palette.toggleLock(id);
                if (event.detail > 0) event.currentTarget.blur();
              }}
            >
              {locked ? <Lock size={20} aria-hidden="true" /> : <LockOpen size={20} aria-hidden="true" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
