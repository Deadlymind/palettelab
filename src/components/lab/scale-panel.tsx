"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { contrastRatio, formatRatio, readableOn } from "@/lib/color/contrast";
import { hexToOklch } from "@/lib/color/convert";
import { scaleToExport } from "@/lib/color/export";
import { slugify } from "@/lib/color/names";
import { generateScale } from "@/lib/color/scale";
import { CodeExport } from "./code-export";
import { ColorChooser } from "./color-chooser";
import { copyText } from "./helpers";

/** The most colourful palette entry makes the most useful starting point for a scale. */
const mostChromatic = (colors: string[]) =>
  colors.reduce((best, c) => (hexToOklch(c).c > hexToOklch(best).c ? c : best), colors[0]);

export function ScalePanel({ colors, onUsePalette }: { colors: string[]; onUsePalette: (colors: string[]) => void }) {
  const lang = useLocale();
  const [base, setBase] = useState(() => mostChromatic(colors));
  const [name, setName] = useState("brand");
  const scale = useMemo(() => generateScale(base), [base]);
  const slug = slugify(name, "brand");
  const exportColors = useMemo(() => scaleToExport(scale, slug), [scale, slug]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Scale generator</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Turn one colour into a 50–950 tint and shade scale. Lightness is stepped evenly in OKLCH, the hue is held, and
          your base colour keeps its exact value on the closest step.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <ColorChooser label="Base colour" value={base} onChange={setBase} palette={colors} />
        <div className="flex flex-col gap-2">
          <label htmlFor="scale-name" className="text-sm font-medium">
            Scale name
          </label>
          <input
            id="scale-name"
            dir="ltr"
            value={name}
            maxLength={32}
            spellCheck={false}
            onChange={(e) => setName(e.target.value)}
            className="h-10 w-full max-w-64 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
          />
          <p className="text-xs text-muted-foreground">
            Used for variable names, for example <code dir="ltr" className="font-mono">--{slug}-500</code>.
          </p>
        </div>
      </div>

      <div>
        <ul className="grid grid-cols-1 overflow-hidden rounded-2xl border border-foreground/10 sm:grid-cols-11" aria-label={t("{name} scale", { name: slug })}>
          {scale.map((s) => {
            const fg = readableOn(s.hex);
            return (
              <li key={s.step} className="min-w-0">
                <button
                  type="button"
                  onClick={() => copyText(s.hex.toUpperCase(), "Copied {hex}", { hex: s.hex.toUpperCase() })}
                  aria-label={t("{name} {step}: {hex}{base}. Contrast {ratio} to 1 on white. Copy.", {
                    name: slug,
                    step: s.step,
                    hex: s.hex.toUpperCase(),
                    base: s.isBase ? " " + t("(base colour)") : "",
                    ratio: formatRatio(contrastRatio(s.hex, "#ffffff"), lang),
                  })}
                  title="Click to copy"
                  className="relative flex h-14 w-full items-center justify-between gap-2 px-4 text-start outline-none focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset sm:h-36 sm:flex-col sm:items-start sm:justify-end sm:px-2.5 sm:pb-2.5"
                  style={{ background: s.hex, color: fg }}
                >
                  {s.isBase && (
                    <span
                      className="rounded-full px-1.5 py-px text-[10px] font-semibold tracking-wide uppercase sm:absolute sm:top-2.5 sm:start-2.5 sm:max-w-full sm:truncate"
                      style={{ background: fg, color: s.hex }}
                    >
                      Base
                    </span>
                  )}
                  <span className="text-sm font-semibold tabular">{s.step}</span>
                  <span className="font-mono text-[11px] opacity-85">{s.hex.slice(1).toUpperCase()}</span>
                  <span className="font-mono text-[10px] opacity-70 tabular">{formatRatio(contrastRatio(s.hex, "#ffffff"), lang)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          The small number under each hex code is its contrast ratio against white. Click a step to copy it.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() => onUsePalette([100, 300, 500, 700, 900].map((step) => scale.find((s) => s.step === step)!.hex))}
        >
          <ArrowUpRight /> Use 5 steps as the palette
        </Button>
      </div>

      <section aria-labelledby="scale-export-title">
        <h3 id="scale-export-title" className="mb-3 text-base font-semibold">
          Export the scale
        </h3>
        <CodeExport colors={exportColors} title={slug} filename={`${slug}-scale`} />
      </section>
    </div>
  );
}
