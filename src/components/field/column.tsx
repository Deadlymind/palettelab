"use client";
import { Lock, LockOpen } from "lucide-react";
import { useRef } from "react";
import { t } from "@/i18n";
import { copy, toast, useCommands } from "@/kit";
import { single } from "@/lib/clicks";
import { colorName } from "@/lib/color/names";
import { palette } from "@/lib/palette/store";
import { written } from "@/lib/words";

export function ColumnLabel({ hex }: { hex: string }) {
  return (
    <p className="col-label">
      <span className="hex" translate="no">
        {hex.toUpperCase()}
      </span>
      <span className="col-name" data-user-content="">
        {colorName(hex)}
      </span>
    </p>
  );
}

/** The whole column is the button that copies it. `onMix` takes its place while another colour is being mixed. */
export function CopyColumn({ hex, onMix }: { hex: string; onMix?: () => void }) {
  return (
    <button
      type="button"
      className="col-copy"
      data-mix={onMix ? "" : undefined}
      aria-label={onMix ? t("Edit {hex}", { hex: written(hex) }) : t("Copy {hex}", { hex: written(hex) })}
      onClick={onMix ?? (() => void copy(hex.toUpperCase(), t("Copied {hex}", { hex: written(hex) })))}
    />
  );
}

export function LockColumn({ id, hex, locked }: { id: string; hex: string; locked: boolean }) {
  return (
    <button
      type="button"
      className="col-lock"
      aria-pressed={locked}
      aria-label={t("Lock {hex}", { hex: written(hex) })}
      onClick={single(() => palette.toggleLock(id))}
    >
      {locked ? <Lock size={20} aria-hidden="true" /> : <LockOpen size={20} aria-hidden="true" />}
    </button>
  );
}

/** Knows the column under the pointer or with the focus: that is the one the key L means. */
export function useNearColumn() {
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
  const follow = (id: string | null) => () => {
    near.current = id;
  };
  return (id: string) => ({ onPointerEnter: follow(id), onPointerLeave: follow(null), onFocus: follow(id) });
}
