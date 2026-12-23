"use client";
import type { CSSProperties } from "react";
import { t } from "@/i18n";
import { usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";
import { ColumnLabel, CopyColumn, LockColumn, useNearColumn } from "./column";

/** The colours are painted by the field behind these columns: here are only the words and the buttons. */
export function Columns() {
  useLocale();
  const { swatches, locks } = usePalette();
  const near = useNearColumn();
  return (
    <ul className="cols" aria-label={t("Palette colours")}>
      {swatches.map(({ id, hex }, index) => (
        <li key={id} style={{ "--here": `var(--i${index})`, "--under": `var(--c${index})`, "--at": index } as CSSProperties} {...near(id)}>
          <ColumnLabel hex={hex} />
          <CopyColumn hex={hex} />
          <LockColumn id={id} hex={hex} locked={locks.has(id)} />
        </li>
      ))}
    </ul>
  );
}
