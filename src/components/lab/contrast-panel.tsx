"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useState } from "react";
import { ArrowLeftRight, Check, Wand2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { contrastRatio, formatRatio, readableOn, WCAG, wcag, wcagLevel, type WcagLevel } from "@/lib/color/contrast";
import { hexToOklch, oklchToHex } from "@/lib/color/convert";
import { cn } from "@/lib/utils";
import { ColorChooser } from "./color-chooser";

/** Nearest lightness change (in OKLCH, hue and chroma kept) that makes `fg` reach `target` against `bg`. */
function suggestForeground(fg: string, bg: string, target: number): string | null {
  const base = hexToOklch(fg);
  let best: { hex: string; delta: number } | null = null;
  for (let l = 0; l <= 1.0001; l += 0.005) {
    const hex = oklchToHex({ ...base, l });
    if (contrastRatio(hex, bg) < target) continue;
    const delta = Math.abs(l - base.l);
    if (!best || delta < best.delta) best = { hex, delta };
  }
  return best && best.hex !== fg ? best.hex : null;
}

function Verdict({ label, detail, pass }: { label: string; detail: string; pass: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
      <div className="min-w-0">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{detail}</div>
      </div>
      <span
        className={cn(
          "flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
          pass ? "bg-pass/12 text-pass" : "bg-fail/12 text-fail",
        )}
      >
        {pass ? <Check className="size-3.5" /> : <X className="size-3.5" />}
        {pass ? "Pass" : "Fail"}
      </span>
    </div>
  );
}

const LEVEL_SHORT: Record<WcagLevel, string> = { AAA: "AAA", AA: "AA", "AA Large": "AA18", Fail: "✕" };

function pickDefaults(colors: string[]): { fg: string; bg: string } {
  let best = { fg: colors[0], bg: colors[colors.length - 1], ratio: 0 };
  for (const a of colors) {
    for (const b of colors) {
      const r = contrastRatio(a, b);
      if (r > best.ratio) best = { fg: a, bg: b, ratio: r };
    }
  }
  // Prefer dark text on a light background when the best pair is found.
  return contrastRatio(best.fg, "#ffffff") >= contrastRatio(best.bg, "#ffffff")
    ? { fg: best.fg, bg: best.bg }
    : { fg: best.bg, bg: best.fg };
}

export function ContrastPanel({ colors }: { colors: string[] }) {
  const lang = useLocale();
  const [pair, setPair] = useState(() => pickDefaults(colors));
  const { fg, bg } = pair;
  const result = wcag(fg, bg);
  const suggestion = result.aaNormal ? null : suggestForeground(fg, bg, WCAG.aaNormal);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-8 sm:px-6">
      <section aria-labelledby="checker-title">
        <h2 id="checker-title" className="text-2xl font-semibold tracking-tight">
          Contrast checker
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          WCAG 2 contrast ratio for a text and background pair. Large text means at least 24px, or 18.66px bold.
        </p>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <div className="flex flex-col gap-5">
            <ColorChooser label="Text colour" value={fg} onChange={(hex) => setPair((p) => ({ ...p, fg: hex }))} palette={colors} />
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => setPair((p) => ({ fg: p.bg, bg: p.fg }))}
            >
              <ArrowLeftRight /> Swap colours
            </Button>
            <ColorChooser label="Background colour" value={bg} onChange={(hex) => setPair((p) => ({ ...p, bg: hex }))} palette={colors} />
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <div className="overflow-hidden rounded-2xl border">
              <div className="p-6 sm:p-8" style={{ background: bg, color: fg }}>
                <p className="font-display text-3xl font-semibold tracking-tight">Large text reads like this</p>
                <p className="mt-3 max-w-prose text-base leading-relaxed">
                  Body text at 16px. Good contrast keeps words legible for people with low vision, on dim screens and in
                  bright sunlight.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3 text-sm font-medium">
                  <span className="rounded-full px-4 py-2" style={{ background: fg, color: bg }}>
                    Filled button
                  </span>
                  <span className="rounded-full border-2 px-4 py-1.5" style={{ borderColor: fg }}>
                    Outline button
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-end justify-between gap-4 border-t bg-card px-6 py-5">
                <div aria-live="polite">
                  <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Contrast ratio</div>
                  <div className="font-display text-5xl font-semibold tracking-tight tabular" dir="ltr" data-testid="contrast-ratio">
                    {formatRatio(result.ratio, lang)}
                    <span className="text-2xl text-muted-foreground">:1</span>
                  </div>
                </div>
                <span
                  className={cn(
                    "rounded-full px-3 py-1.5 text-sm font-semibold",
                    result.aaLarge ? "bg-pass/12 text-pass" : "bg-fail/12 text-fail",
                  )}
                >
                  {wcagLevel(result.ratio) === "Fail" ? "Fails WCAG" : `Best level: ${wcagLevel(result.ratio)}`}
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Verdict label="AA · normal text" detail="Needs 4.5:1" pass={result.aaNormal} />
              <Verdict label="AA · large text" detail="Needs 3:1" pass={result.aaLarge} />
              <Verdict label="AAA · normal text" detail="Needs 7:1" pass={result.aaaNormal} />
              <Verdict label="AAA · large text" detail="Needs 4.5:1" pass={result.aaaLarge} />
              <Verdict label="UI components & graphics" detail="Needs 3:1 (WCAG 1.4.11)" pass={result.ui} />
            </div>

            {suggestion && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand/30 bg-brand-soft/60 px-4 py-3 text-sm">
                <Wand2 className="size-4 shrink-0 text-brand" />
                <span className="flex flex-wrap items-center gap-2">
                  Closest text colour that passes AA:
                  <span className="inline-block size-5 rounded border border-foreground/15" style={{ background: suggestion }} />
                  <code className="font-mono font-semibold">{suggestion.toUpperCase()}</code>
                  <span dir="ltr" className="text-muted-foreground">({formatRatio(contrastRatio(suggestion, bg), lang)}:1)</span>
                </span>
                <Button size="sm" className="ms-auto" onClick={() => setPair((p) => ({ ...p, fg: suggestion }))}>
                  Use it
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="matrix-title">
        <h2 id="matrix-title" className="text-2xl font-semibold tracking-tight">
          Contrast matrix
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Every palette colour as text (columns) on every other as background (rows). Select a cell to load the pair into
          the checker.
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span><strong className="text-foreground">AAA</strong> 7:1 and up</span>
          <span><strong className="text-foreground">AA</strong> 4.5:1 and up</span>
          <span><strong className="text-foreground">AA18</strong> 3:1 and up, large text only</span>
          <span><strong className="text-foreground">✕</strong> below 3:1</span>
        </div>
        <div className="mt-5 overflow-x-auto rounded-2xl border">
          <table className="w-full border-collapse text-center text-xs">
            <thead>
              <tr>
                <th scope="col" className="w-20 bg-muted/50 p-2 text-start font-medium text-muted-foreground">
                  Bg ↓ / Text →
                </th>
                {colors.map((c, i) => (
                  <th key={`${c}-${i}`} scope="col" className="min-w-[4.5rem] bg-muted/50 p-2 font-mono font-medium">
                    <span className="mx-auto mb-1 block size-5 rounded border border-foreground/15" style={{ background: c }} />
                    {c.slice(1).toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {colors.map((rowBg, r) => (
                <tr key={`${rowBg}-${r}`}>
                  <th scope="row" className="bg-muted/50 p-2 font-mono font-medium">
                    <span className="mx-auto mb-1 block size-5 rounded border border-foreground/15" style={{ background: rowBg }} />
                    {rowBg.slice(1).toUpperCase()}
                  </th>
                  {colors.map((colFg, c) => {
                    if (r === c) {
                      return <td key={c} className="bg-muted/30 text-muted-foreground" aria-hidden="true">—</td>;
                    }
                    const ratio = contrastRatio(colFg, rowBg);
                    const level = wcagLevel(ratio);
                    const selected = colFg === fg && rowBg === bg;
                    return (
                      <td key={c} className="p-0">
                        <button
                          type="button"
                          onClick={() => {
                            setPair({ fg: colFg, bg: rowBg });
                            document.getElementById("checker-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
                          }}
                          aria-label={t("Text {fg} on background {bg}: {ratio} to 1, {level}", {
                            fg: colFg.toUpperCase(),
                            bg: rowBg.toUpperCase(),
                            ratio: formatRatio(ratio, lang),
                            level: level === "Fail" ? (lang === "en" ? "fails" : t("Fails")) : t(level),
                          })}
                          aria-pressed={selected}
                          className={cn(
                            "relative flex h-16 w-full flex-col items-center justify-center gap-0.5 outline-none focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring",
                            selected && "z-[5] ring-2 ring-foreground ring-inset",
                          )}
                          style={{ background: rowBg, color: colFg }}
                        >
                          <span dir="ltr" className="font-mono text-sm font-semibold tabular">{formatRatio(ratio, lang)}</span>
                          <span
                            className="rounded-full px-1.5 text-[10px] font-semibold"
                            style={{ background: readableOn(rowBg), color: rowBg, opacity: level === "Fail" ? 0.55 : 0.9 }}
                          >
                            {LEVEL_SHORT[level]}
                          </span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
