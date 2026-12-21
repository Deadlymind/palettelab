"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Pipette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  clamp,
  hexToHsl,
  hexToHsv,
  hexToOklch,
  hexToRgb,
  hslToHex,
  hsvToHex,
  normalizeHex,
  oklchToHex,
  parseColor,
  rgbToHex,
  type HSV,
} from "@/lib/color/convert";
import { cn } from "@/lib/utils";

type Mode = "hex" | "rgb" | "hsl" | "oklch";
const MODES: { id: Mode; label: string }[] = [
  { id: "hex", label: "HEX" },
  { id: "rgb", label: "RGB" },
  { id: "hsl", label: "HSL" },
  { id: "oklch", label: "OKLCH" },
];

type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };

/**
 * A text field that shows `value` unless the user is typing in it. While
 * focused it keeps the user's own text, so half-typed or out-of-range input is
 * never rewritten under the cursor.
 */
function Field({
  label,
  value,
  onCommit,
  className,
  inputMode = "decimal",
  onEditStart,
  onEditEnd,
}: {
  label: string;
  value: string;
  onCommit: (text: string) => void;
  onEditStart?: () => void;
  onEditEnd?: () => void;
  className?: string;
  inputMode?: "decimal" | "text";
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className={cn("flex min-w-0 flex-1 flex-col gap-1", className)}>
      <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">{label}</span>
      <input
        dir="ltr"
        value={draft ?? value}
        inputMode={inputMode}
        spellCheck={false}
        autoComplete="off"
        onFocus={(e) => {
          setDraft(value);
          onEditStart?.();
          e.target.select();
        }}
        onChange={(e) => {
          setDraft(e.target.value);
          onCommit(e.target.value);
        }}
        onBlur={() => {
          setDraft(null);
          onEditEnd?.();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        className="h-8 w-full min-w-0 rounded-md border border-input bg-background px-2 font-mono text-xs tabular outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
      />
    </label>
  );
}

const fmt = (n: number, digits = 0) => {
  const f = 10 ** digits;
  return String(Math.round(n * f) / f);
};

export function ColorPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  useLocale();
  // HSV is kept locally so hue and saturation survive passing through black, white and grey.
  const [hsv, setHsv] = useState<HSV>(() => hexToHsv(value));
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (hsvToHex(hsv) !== value) {
      const next = hexToHsv(value);
      setHsv(next.s === 0 ? { ...next, h: hsv.h } : next);
    }
  }
  const [mode, setMode] = useState<Mode>("hex");
  const area = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const update = (next: HSV) => {
    setHsv(next);
    onChange(hsvToHex(next));
  };

  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = area.current?.getBoundingClientRect();
    if (!rect) return;
    update({
      h: hsv.h,
      s: clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100),
      v: clamp((1 - (e.clientY - rect.top) / rect.height) * 100, 0, 100),
    });
  };

  const onAreaKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 1;
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const d = delta[e.key];
    if (!d) return;
    e.preventDefault();
    update({ h: hsv.h, s: clamp(hsv.s + d[0], 0, 100), v: clamp(hsv.v + d[1], 0, 100) });
  };

  // While an HSL or OKLCH field is being typed in, the other channels come from the colour as it was when
  // the field was entered. Taking them from each half-typed result drifted the hue (typing 0.15 into C
  // passed through grey and came out pink).
  const [base, setBase] = useState<{ hex: string; mode: Mode } | null>(null);
  const editing = { onEditStart: () => setBase({ hex: value, mode }), onEditEnd: () => setBase(null) };
  // Only while that same set of fields is still on screen.
  const anchor = base && base.mode === mode ? base.hex : value;
  const rgb = hexToRgb(value);
  const hsl = hexToHsl(anchor);
  const lch = hexToOklch(anchor);
  const num = (text: string) => {
    const n = parseFloat(text.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };

  const eyeDropper =
    typeof window !== "undefined" ? (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper : undefined;

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={area}
        role="slider"
        tabIndex={0}
        aria-label="Saturation and brightness"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.s)}
        aria-valuetext={t("Saturation {s}%, brightness {v}%", { s: Math.round(hsv.s), v: Math.round(hsv.v) })}
        onKeyDown={onAreaKey}
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          fromPointer(e);
        }}
        onPointerMove={(e) => {
          if (dragging.current) fromPointer(e);
        }}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        className="relative h-36 w-full shrink-0 touch-none rounded-lg [@media(max-height:719px)]:h-24 outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
        style={{
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))`,
          cursor: "crosshair",
        }}
      >
        <span
          className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.45)]"
          style={{ left: `${hsv.s}%`, top: `${100 - hsv.v}%`, background: value }}
        />
      </div>

      <div className="flex items-center gap-2">
        <span className="size-8 shrink-0 rounded-md border border-foreground/15" style={{ background: value }} aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={360}
          step={1}
          value={Math.round(hsv.h)}
          onChange={(e) => update({ ...hsv, h: Number(e.target.value) })}
          aria-label="Hue"
          className="hue-track min-w-0 flex-1"
        />
        {eyeDropper && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Pick a colour from the screen"
            title="Pick a colour from the screen"
            onClick={() => {
              new eyeDropper()
                .open()
                .then((r) => {
                  const hex = normalizeHex(r.sRGBHex) ?? parseColor(r.sRGBHex);
                  if (hex) onChange(hex);
                })
                .catch(() => {
                  // The user pressed Escape: nothing to do.
                });
            }}
          >
            <Pipette />
          </Button>
        )}
      </div>

      <div role="radiogroup" aria-label="Colour format" className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={mode === m.id}
            onClick={() => setMode(m.id)}
            className={cn(
              "h-6 rounded-md text-[11px] font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring",
              mode === m.id && "bg-background text-foreground shadow-sm",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        {mode === "hex" && (
          <Field
            label="Hex, or any CSS colour"
            inputMode="text"
            value={value.toUpperCase()}
            onCommit={(t) => {
              const hex = parseColor(t);
              if (hex) onChange(hex);
            }}
          />
        )}
        {mode === "rgb" &&
          (["r", "g", "b"] as const).map((ch) => (
            <Field
              key={ch}
              label={ch.toUpperCase()}
              value={String(rgb[ch])}
              onCommit={(t) => {
                const n = num(t);
                if (n !== null && n >= 0 && n <= 255) onChange(rgbToHex({ ...rgb, [ch]: n }));
              }}
            />
          ))}
        {mode === "hsl" && (
          <>
            <Field
              {...editing}
              label="H°"
              value={fmt(hsl.h)}
              onCommit={(t) => {
                const n = num(t);
                if (n !== null && n >= 0 && n <= 360) onChange(hslToHex({ ...hsl, h: n }));
              }}
            />
            <Field
              {...editing}
              label="S %"
              value={fmt(hsl.s)}
              onCommit={(t) => {
                const n = num(t);
                if (n !== null && n >= 0 && n <= 100) onChange(hslToHex({ ...hsl, s: n }));
              }}
            />
            <Field
              {...editing}
              label="L %"
              value={fmt(hsl.l)}
              onCommit={(t) => {
                const n = num(t);
                if (n !== null && n >= 0 && n <= 100) onChange(hslToHex({ ...hsl, l: n }));
              }}
            />
          </>
        )}
        {mode === "oklch" && (
          <>
            <Field
              {...editing}
              label="L %"
              value={fmt(lch.l * 100, 1)}
              onCommit={(t) => {
                const n = num(t);
                if (n !== null && n >= 0 && n <= 100) onChange(oklchToHex({ ...lch, l: n / 100 }));
              }}
            />
            <Field
              {...editing}
              label="C"
              value={fmt(lch.c, 3)}
              onCommit={(t) => {
                const n = num(t);
                if (n !== null && n >= 0 && n <= 0.5) onChange(oklchToHex({ ...lch, c: n }));
              }}
            />
            <Field
              {...editing}
              label="H°"
              value={fmt(lch.h, 1)}
              onCommit={(t) => {
                const n = num(t);
                if (n !== null && n >= 0 && n <= 360) onChange(oklchToHex({ ...lch, h: n }));
              }}
            />
          </>
        )}
      </div>
      {mode === "oklch" && (
        <p className="text-[11px] leading-snug text-muted-foreground">
          Chroma beyond what sRGB can show is reduced to the nearest displayable colour.
        </p>
      )}
    </div>
  );
}

/** Wraps a trigger (usually a swatch button) with a popover that edits a colour. */
export function ColorPopover({
  value,
  onChange,
  children,
  align = "center",
}: {
  value: string;
  onChange: (hex: string) => void;
  children: ReactNode;
  align?: "start" | "center" | "end";
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align={align} className="w-64 p-3" collisionPadding={12}>
        <ColorPicker value={value} onChange={onChange} />
      </PopoverContent>
    </Popover>
  );
}
