"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { contrastRatio, formatRatio, readableOn } from "@/lib/color/contrast";
import { generatePalette, HARMONIES } from "@/lib/color/harmony";
import { colorName } from "@/lib/color/names";
import { encodePalette } from "@/lib/share";
import { DEFAULT_PALETTE } from "@/lib/site";

/** A small working generator for the landing page. It starts from a fixed palette so the static HTML is stable. */
export function HeroPalette() {
  const lang = useLocale();
  const [colors, setColors] = useState(DEFAULT_PALETTE);
  const [mode, setMode] = useState("Hand-picked");

  const shuffle = () => {
    const harmony = HARMONIES[Math.floor(Math.random() * HARMONIES.length)];
    setColors(
      generatePalette(
        harmony.id,
        colors.map((hex) => ({ hex, locked: false })),
      ),
    );
    setMode(harmony.label);
  };

  return (
    <div className="rounded-[1.75rem] border bg-card p-2.5 shadow-[0_30px_80px_-40px_rgb(40_30_90/0.45)]">
      <div className="flex h-64 overflow-hidden rounded-[1.25rem] sm:h-80" aria-label={t("Example palette: {colors}", { colors: colors.join(", ") })} role="img">
        {colors.map((c, i) => {
          const fg = readableOn(c);
          const name = colorName(c);
          return (
            <div
              key={i}
              className="flex min-w-0 flex-1 flex-col justify-end gap-0.5 p-2.5 transition-colors duration-300 sm:p-4"
              style={{ background: c, color: fg }}
            >
              <span className="truncate font-mono text-[11px] font-semibold sm:text-sm xl:text-base">{c.slice(1).toUpperCase()}</span>
              <span translate="no" title={name} className="hidden truncate text-xs opacity-75 sm:block">{name}</span>
              <span dir="ltr" className="hidden truncate font-mono text-[11px] opacity-75 sm:block">{formatRatio(contrastRatio(c, fg), lang)}:1</span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2 px-1.5 pt-2.5 pb-0.5">
        <Button onClick={shuffle} className="rounded-full bg-brand px-4 text-brand-foreground hover:bg-brand/85">
          <Shuffle /> Generate
        </Button>
        <span className="text-sm text-muted-foreground" translate="no" aria-live="polite">
          {t(mode)}
        </span>
        <Button asChild variant="ghost" className="ms-auto">
          <Link href={`/generator/#${encodePalette(colors)}`}>
            Edit this palette <ArrowUpRight />
          </Link>
        </Button>
      </div>
    </div>
  );
}
