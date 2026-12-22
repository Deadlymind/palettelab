"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useMemo, useState, type ReactNode } from "react";
import { Bell, Moon, Search, Shuffle, Sun, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { contrastRatio, readableOn, relativeLuminance } from "@/lib/color/contrast";
import { hexToOklch, mix } from "@/lib/color/convert";
import { simulate, type VisionId } from "@/lib/color/cvd";

type Roles = { bg: string; surface: string; text: string; muted: string; border: string; accents: string[] };

/**
 * Assigns palette colours to interface roles: the lightest (or darkest, in dark
 * mode) becomes the background, its opposite the text, and the rest become
 * accents ordered by how colourful they are.
 */
function assignRoles(colors: string[], dark: boolean, rotate: number): Roles {
  const byLum = [...colors].sort((a, b) => relativeLuminance(a) - relativeLuminance(b));
  const bg = dark ? byLum[0] : byLum[byLum.length - 1];
  let text = dark ? byLum[byLum.length - 1] : byLum[0];
  if (contrastRatio(text, bg) < 4.5) text = readableOn(bg);
  let accents = colors.filter((c) => c !== bg && c !== text).sort((a, b) => hexToOklch(b).c - hexToOklch(a).c);
  if (accents.length === 0) accents = [text];
  const shift = rotate % accents.length;
  accents = [...accents.slice(shift), ...accents.slice(0, shift)];
  return {
    bg,
    surface: mix(bg, text, dark ? 0.09 : 0.04),
    text,
    muted: mix(text, bg, 0.38),
    border: mix(bg, text, 0.16),
    accents,
  };
}

const BARS = [42, 68, 55, 80, 61, 92, 74];
const DONUT = [38, 27, 20, 15];

export function PreviewPanel({
  colors,
  vision,
  visionControl,
}: {
  colors: string[];
  vision: VisionId;
  visionControl?: ReactNode;
}) {
  const lang = useLocale();
  const weekday = new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" });
  const percent = new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: 1 });
  const [dark, setDark] = useState(false);
  const [rotate, setRotate] = useState(0);
  const shown = useMemo(() => colors.map((c) => simulate(c, vision)), [colors, vision]);
  const roles = useMemo(() => assignRoles(shown, dark, rotate), [shown, dark, rotate]);
  const accent = (i: number) => roles.accents[i % roles.accents.length];
  const primary = accent(0);
  const secondary = accent(1);
  const tertiary = accent(2);
  const card = { background: roles.surface, borderColor: roles.border };

  const circumference = 2 * Math.PI * 38;
  const arcs = DONUT.map((value, i) => {
    const length = (value / 100) * circumference;
    const before = DONUT.slice(0, i).reduce((sum, v) => sum + (v / 100) * circumference, 0);
    return { color: accent(i), dash: `${length} ${circumference - length}`, offset: -before };
  });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Preview</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Your palette applied to a sample interface. The lightest and darkest colours become background and text; the
            rest are used as accents.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {visionControl}
          <Button variant="outline" onClick={() => setRotate((r) => r + 1)}>
            <Shuffle /> Rotate accents
          </Button>
          <Button variant="outline" aria-pressed={dark} onClick={() => setDark((d) => !d)}>
            {dark ? <Sun /> : <Moon />} <span translate="no">{t(dark ? "Light layout" : "Dark layout")}</span>
          </Button>
        </div>
      </div>

      <div
        className="overflow-hidden rounded-3xl border transition-colors"
        style={{ background: roles.bg, color: roles.text, borderColor: roles.border }}
        data-testid="preview-surface"
      >
        <div className="flex flex-wrap items-center gap-4 border-b px-5 py-3" style={{ borderColor: roles.border }}>
          <span className="flex items-center gap-2 font-display font-semibold">
            <span className="size-5 rounded-md" style={{ background: primary }} /> Northwind
          </span>
          <span className="hidden gap-4 text-sm sm:flex" style={{ color: roles.muted }}>
            <span style={{ color: roles.text }}>Overview</span>
            <span>Reports</span>
            <span>Team</span>
          </span>
          <span className="ms-auto flex items-center gap-3" style={{ color: roles.muted }}>
            <Search className="size-4" />
            <Bell className="size-4" />
            <span
              className="rounded-full px-3 py-1.5 text-xs font-semibold"
              style={{ background: primary, color: readableOn(primary) }}
            >
              New report
            </span>
          </span>
        </div>

        <div className="grid gap-4 p-5 md:grid-cols-3">
          <div className="rounded-2xl border p-5 md:col-span-2" style={card}>
            <span
              className="inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold"
              style={{ background: mix(roles.surface, secondary, 0.25), color: roles.text }}
            >
              Quarterly update
            </span>
            <p className="mt-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">Revenue is up 18% on last quarter</p>
            <p className="mt-2 max-w-prose text-sm leading-relaxed" style={{ color: roles.muted }}>
              Subscriptions carried most of the growth. Hardware sales held steady, and support costs fell for the third
              month in a row.
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-sm font-semibold">
              <span className="rounded-full px-4 py-2" style={{ background: primary, color: readableOn(primary) }}>
                View report
              </span>
              <span className="rounded-full px-4 py-2" style={{ background: secondary, color: readableOn(secondary) }}>
                Share
              </span>
              <span className="rounded-full border px-4 py-2" style={{ borderColor: roles.border }}>
                Dismiss
              </span>
            </div>
          </div>

          <div className="flex flex-col rounded-2xl border p-5" style={card}>
            <span className="text-sm" style={{ color: roles.muted }}>
              Traffic by channel
            </span>
            <div className="mt-3 flex flex-1 flex-wrap items-center gap-4">
              <svg viewBox="0 0 100 100" className="size-28 shrink-0 -rotate-90" role="img" aria-label="Donut chart with four segments">
                {arcs.map((a, i) => (
                  <circle
                    key={i}
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke={a.color}
                    strokeWidth="14"
                    strokeDasharray={a.dash}
                    strokeDashoffset={a.offset}
                  />
                ))}
              </svg>
              <ul className="space-y-1.5 text-xs">
                {["Search", "Direct", "Social", "Email"].map((label, i) => (
                  <li key={label} className="flex items-center gap-2">
                    <span className="size-2.5 rounded-sm" style={{ background: accent(i) }} />
                    {label} <span style={{ color: roles.muted }}><bdi>{percent.format(DONUT[i] / 100)}</bdi></span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-2xl border p-5 md:col-span-2" style={card}>
            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: roles.muted }}>
                Weekly active users
              </span>
              <span className="flex items-center gap-1 text-xs font-semibold" style={{ color: roles.text }}>
                <TrendingUp className="size-3.5" style={{ color: tertiary }} /> <bdi dir="ltr">+{percent.format(0.124)}</bdi>
              </span>
            </div>
            <svg viewBox="0 0 280 110" className="mt-4 w-full" role="img" aria-label="Bar chart of seven days">
              {BARS.map((v, i) => (
                <rect key={i} x={i * 40 + 6} y={100 - v} width="28" height={v} rx="6" fill={accent(i)} />
              ))}
              <line x1="0" y1="100.5" x2="280" y2="100.5" stroke={roles.border} />
            </svg>
            <div dir="ltr" className="mt-1 grid grid-cols-7 text-center text-[11px]" style={{ color: roles.muted }}>
              {/* 1 January 2024 was a Monday. Keep labels in SVG bar order in every locale. */}
              {BARS.map((_, day) => (
                <span key={day} translate="no" dir="auto" className="truncate" title={weekday.format(Date.UTC(2024, 0, day + 1))}>
                  {weekday.format(Date.UTC(2024, 0, day + 1))}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border p-5" style={card}>
            <span className="text-sm" style={{ color: roles.muted }}>
              Invite a teammate
            </span>
            <span dir="ltr" className="rounded-lg border px-3 py-2 text-sm break-all" style={{ borderColor: roles.border, background: roles.bg, color: roles.muted }}>
              name@company.com
            </span>
            <span className="flex items-center justify-between text-sm">
              Send weekly digest
              <span className="flex h-5 w-9 shrink-0 items-center justify-end rounded-full p-0.5" style={{ background: primary }}>
                <span className="size-4 rounded-full" style={{ background: readableOn(primary) }} />
              </span>
            </span>
            <span className="rounded-lg px-3 py-2 text-center text-sm font-semibold" style={{ background: tertiary, color: readableOn(tertiary) }}>
              Send invite
            </span>
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {[
          ["Background", roles.bg],
          ["Text", roles.text],
          ["Primary", primary],
          ["Secondary", secondary],
        ].map(([label, hex]) => (
          <div key={label} className="flex items-center gap-2.5 rounded-xl border bg-card px-3 py-2">
            <span className="size-6 shrink-0 rounded-md border border-foreground/15" style={{ background: hex }} />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd dir="ltr" className="truncate font-mono text-xs font-medium">{hex.toUpperCase()}</dd>
            </div>
          </div>
        ))}
      </dl>
    </div>
  );
}
