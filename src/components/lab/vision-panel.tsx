"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { readableOn } from "@/lib/color/contrast";
import { deltaE } from "@/lib/color/convert";
import { simulate, VISIONS, type VisionId } from "@/lib/color/cvd";

/** OKLab distance below which two swatches are easy to mistake for one another. */
const CONFUSION_THRESHOLD = 0.07;

function confusedPairs(colors: string[], vision: VisionId): [number, number][] {
  const sim = colors.map((c) => simulate(c, vision));
  const pairs: [number, number][] = [];
  for (let i = 0; i < sim.length; i++) {
    for (let j = i + 1; j < sim.length; j++) {
      if (deltaE(sim[i], sim[j]) < CONFUSION_THRESHOLD) pairs.push([i, j]);
    }
  }
  return pairs;
}

export function VisionPanel({ colors }: { colors: string[] }) {
  useLocale();
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Colour-blindness simulation</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          How the palette roughly appears with each type of colour vision deficiency. Colours that end up looking alike
          should not be the only thing separating two meanings: add labels, icons or patterns.
        </p>
      </div>
      <div className="flex flex-col gap-4">
        {VISIONS.map((v) => {
          const pairs = confusedPairs(colors, v.id);
          return (
            <section key={v.id} aria-label={v.label} className="rounded-2xl border bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="text-base font-semibold">{v.label}</h3>
                <p className="text-sm text-muted-foreground">{v.description}</p>
              </div>
              <div className="mt-3 flex h-20 overflow-hidden rounded-xl border border-foreground/10">
                {colors.map((c, i) => {
                  const shown = simulate(c, v.id);
                  return (
                    <div
                      key={`${c}-${i}`}
                      className="flex min-w-0 flex-1 flex-col items-center justify-end pb-2"
                      style={{ background: shown, color: readableOn(shown) }}
                      title={t("{original} appears as {simulated}", { original: c.toUpperCase(), simulated: shown.toUpperCase() })}
                    >
                      <span className="text-[10px] opacity-70">{i + 1}</span>
                      <span className="max-w-full truncate px-1 font-mono text-[11px] font-medium">{shown.slice(1).toUpperCase()}</span>
                    </div>
                  );
                })}
              </div>
              {pairs.length > 0 ? (
                <p className="mt-3 flex items-start gap-2 text-sm">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-fail" />
                  <span>
                    Hard to tell apart:{" "}
                    {pairs.map(([a, b], k) => (
                      <span key={`${a}-${b}`}>
                        {k > 0 && ", "}
                        <strong className="font-semibold">
                          {a + 1} and {b + 1}
                        </strong>
                      </span>
                    ))}
                    .
                  </span>
                </p>
              ) : (
                <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="size-4 shrink-0 text-pass" /> All colours stay distinguishable.
                </p>
              )}
            </section>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Simulation uses the Machado, Oliveira and Fernandes (2009) model for full dichromacy. It is an approximation, not
        a medical tool.
      </p>
    </div>
  );
}
