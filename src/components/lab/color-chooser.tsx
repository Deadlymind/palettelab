"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useState } from "react";
import { parseColor } from "@/lib/color/convert";
import { cn } from "@/lib/utils";
import { ColorPopover } from "./color-picker";

/** A swatch that opens the picker, a hex field and quick picks from the current palette. */
export function ColorChooser({
  label,
  value,
  onChange,
  palette,
  className,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  palette: string[];
  className?: string;
}) {
  const lang = useLocale();
  const [draft, setDraft] = useState<string | null>(null);
  const id = `chooser-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <ColorPopover value={value} onChange={onChange} align="start">
          <button
            type="button"
            aria-label={t("Edit {label} ({hex})", {
              label: lang === "en" ? label.toLowerCase() : t(label),
              hex: value.toUpperCase(),
            })}
            className="size-10 shrink-0 rounded-lg border border-foreground/15 outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
            style={{ background: value }}
          />
        </ColorPopover>
        <input
          id={id}
          dir="ltr"
          value={draft ?? value.toUpperCase()}
          spellCheck={false}
          autoComplete="off"
          onFocus={(e) => {
            setDraft(value.toUpperCase());
            e.target.select();
          }}
          onChange={(e) => {
            setDraft(e.target.value);
            const hex = parseColor(e.target.value);
            if (hex) onChange(hex);
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          className="h-10 w-full min-w-0 rounded-lg border border-input bg-background px-3 font-mono text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
        />
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${label}: pick from palette`}>
        {palette.map((hex, i) => (
          <button
            key={`${hex}-${i}`}
            type="button"
            aria-label={t("Use palette colour {index}, {hex}", { index: i + 1, hex: hex.toUpperCase() })}
            aria-pressed={hex === value}
            title={hex.toUpperCase()}
            onClick={() => onChange(hex)}
            className={cn(
              "size-7 rounded-md border border-foreground/15 outline-none transition-transform hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/60",
              hex === value && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
            )}
            style={{ background: hex }}
          />
        ))}
      </div>
    </div>
  );
}
