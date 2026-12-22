"use client";
import { ArrowLeft, ArrowRight, Lock, LockOpen, Pipette, Plus, Trash2 } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { arrow } from "@/lib/arrows";
import { removeColour } from "@/lib/bench/actions";
import { mixColour, useMixedColour } from "@/lib/bench/tool";
import { clamp, hexToOklch, hexToRgb, type Notation, type OKLCH, oklchToHex } from "@/lib/color/convert";
import { MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";
import { colorName } from "@/lib/color/names";
import { maxChroma, parseColor } from "@/lib/color/parse";
import { palette, usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";
import { Drawer } from "../drawer";
import { ColourField, Slide } from "../fields";

const NOTATIONS: [Notation, string][] = [
  ["hex", "HEX"],
  ["rgb", "RGB"],
  ["hsl", "HSL"],
  ["oklch", "OKLCH"],
];
const MOST_CHROMA = 0.37;
type Dropper = { open: () => Promise<{ sRGBHex: string }> };

/** Colours along one way through OKLCH, as the background of a slider. Beyond what a screen can show there are none. */
function along(steps: number, at: (part: number) => string | null): string {
  const stops: string[] = [];
  let last = "transparent";
  for (let i = 0; i <= steps; i++) {
    const part = i / steps;
    const hex = at(part);
    if (hex === null) {
      stops.push(`${last} ${part * 100}%`, `transparent ${part * 100}%`);
      break;
    }
    stops.push(`${hex} ${part * 100}%`);
    last = hex;
  }
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

export function ColourDrawer() {
  useLocale();
  const id = useMixedColour();
  const { swatches, locks } = usePalette();
  const index = swatches.findIndex((swatch) => swatch.id === id);
  if (index < 0) return null;
  const { hex } = swatches[index];
  const locked = locks.has(swatches[index].id);
  const Shackle = locked ? Lock : LockOpen;
  return (
    <Drawer
      className="mix-drawer"
      title={<span data-user-content="">{colorName(hex)}</span>}
      controls={
        <>
          <div className="mix-tabs" role="group" aria-label={t("Palette colours")}>
            {swatches.map((swatch, place) => (
              <button key={swatch.id} type="button" aria-pressed={place === index} aria-label={t("Edit {hex}", { hex: swatch.hex.toUpperCase() })} style={{ background: swatch.hex, "--here": `var(--i${place})` } as CSSProperties} onClick={() => mixColour(swatch.id)} />
            ))}
          </div>
          <button type="button" className="strip-btn" aria-pressed={locked} onClick={() => palette.toggleLock(swatches[index].id)}>
            <Shackle size={20} aria-hidden="true" />
            <span>{locked ? t("Locked") : t("Lock")}</span>
          </button>
          <button type="button" className="icon-btn" aria-label={t("Move it one place forward")} title={t("Move it one place forward")} disabled={index === 0} onClick={() => palette.move(index, index - 1)}>
            <ArrowLeft className="turns" size={20} aria-hidden="true" />
          </button>
          <button type="button" className="icon-btn" aria-label={t("Move it one place back")} title={t("Move it one place back")} disabled={index === swatches.length - 1} onClick={() => palette.move(index, index + 1)}>
            <ArrowRight className="turns" size={20} aria-hidden="true" />
          </button>
          <button type="button" className="icon-btn" aria-label={t("Add a colour beside it")} title={swatches.length < MAX_COLORS ? t("Add a colour beside it") : t("A palette has at most {count} colours", { count: MAX_COLORS })} disabled={swatches.length >= MAX_COLORS} onClick={() => palette.insert(index + 1)}>
            <Plus size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={t("Remove {hex}", { hex: hex.toUpperCase() })}
            title={swatches.length > MIN_COLORS ? t("Remove {hex}", { hex: hex.toUpperCase() }) : t("A palette has at least {count} colours", { count: MIN_COLORS })}
            disabled={swatches.length <= MIN_COLORS}
            onClick={() => {
              const next = swatches[index + 1] ?? swatches[index - 1];
              removeColour(swatches[index].id, hex);
              mixColour(next.id);
            }}
          >
            <Trash2 size={20} aria-hidden="true" />
          </button>
        </>
      }
    >
      <Mixer key={swatches[index].id} id={swatches[index].id} hex={hex} />
    </Drawer>
  );
}

function Mixer({ id, hex }: { id: string; hex: string }) {
  // Lightness, chroma and hue are kept apart from the colour, so that they survive black, white and grey.
  const [mix, setMix] = useState<OKLCH>(() => hexToOklch(hex));
  const [seen, setSeen] = useState(hex);
  if (hex !== seen) {
    setSeen(hex);
    if (oklchToHex(mix) !== hex) {
      const next = hexToOklch(hex);
      setMix(next.c < 0.002 ? { ...next, h: mix.h } : next);
    }
  }
  const label = `mix-${id}`;
  const blend = (next: OKLCH) => {
    setMix(next);
    palette.recolor(id, oklchToHex(next), label);
  };
  const pick = (next: string) => palette.recolor(id, next, label);
  const { l, c, h } = mix;
  // More chroma than there is at this lightness is remembered, but the slider stands where the colour is.
  const real = Math.min(c, maxChroma(l, h));

  const [byLight, byChroma, byHue] = useMemo(() => {
    const most = maxChroma(l, h);
    return [
      along(24, (part) => oklchToHex({ l: part, c, h })),
      along(37, (part) => (part * MOST_CHROMA > most + 0.005 ? null : oklchToHex({ l, c: part * MOST_CHROMA, h }))),
      along(36, (part) => oklchToHex({ l, c: Math.max(c, 0.03), h: part * 360 })),
    ];
  }, [l, c, h]);

  const Eye = typeof window === "undefined" ? undefined : (window as unknown as { EyeDropper?: new () => Dropper }).EyeDropper;
  const drop = async () => {
    if (!Eye) return;
    try {
      const found = parseColor((await new Eye().open()).sRGBHex);
      if (found) pick(found);
    } catch (error) {
      // Escape is not an error.
      if (!(error instanceof DOMException && error.name === "AbortError")) toast.error(t("The screen could not be read."));
    }
  };

  return (
    <div className="mix">
      <Plane mix={mix} real={real} onMix={blend} />
      <div className="slides">
        <Slide label={t("Lightness")} value={l * 100} min={0} max={100} step={0.5} digits={1} track={byLight} onSlide={(value) => blend({ ...mix, l: value / 100 })} />
        <Slide label={t("Chroma")} value={real} min={0} max={MOST_CHROMA} step={0.002} digits={3} track={byChroma} onSlide={(value) => blend({ ...mix, c: value })} />
        <Slide label={t("Hue")} value={h} min={0} max={360} step={1} digits={1} track={byHue} onSlide={(value) => blend({ ...mix, h: value })} />
      </div>
      <div className="mix-fields">
        {NOTATIONS.map(([notation, name]) => (
          <ColourField key={notation} label={name} hex={hex} notation={notation} onPick={pick} />
        ))}
        {Eye ? (
          <button type="button" className="btn line" onClick={() => void drop()}>
            <Pipette size={18} aria-hidden="true" />
            Pick a colour from the screen
          </button>
        ) : null}
      </div>
    </div>
  );
}

const PLANE = { width: 240, height: 150 };

/** All colours of one hue that a screen can show: chroma to the side, lightness upwards. */
function Plane({ mix, real, onMix }: { mix: OKLCH; real: number; onMix: (next: OKLCH) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { l, h } = mix;
  const most = useMemo(() => Math.max(...Array.from({ length: 40 }, (_, i) => maxChroma((i + 1) / 41, h))), [h]);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const { width, height } = PLANE;
    const image = context.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      const light = 1 - y / (height - 1);
      const end = Math.min(width - 1, Math.round((maxChroma(light, h) / most) * (width - 1)));
      for (let x = 0; x <= end; x++) {
        const { r, g, b } = hexToRgb(oklchToHex({ l: light, c: (x / (width - 1)) * most, h }));
        image.data.set([r, g, b, 255], (y * width + x) * 4);
      }
    }
    context.putImageData(image, 0, 0);
  }, [h, most]);

  const go = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const light = clamp(1 - (event.clientY - box.top) / box.height, 0, 1);
    onMix({ h, l: light, c: Math.min(clamp((event.clientX - box.left) / box.width, 0, 1) * most, maxChroma(light, h)) });
  };
  const nudge = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 10 : 1;
    const by = arrow(event.key);
    if (!by) return;
    event.preventDefault();
    const light = clamp(l - (by[1] * step) / 100, 0, 1);
    onMix({ h, l: light, c: clamp(real + (by[0] * step * most) / 100, 0, maxChroma(light, h)) });
  };
  return (
    <div
      className="plane"
      role="slider"
      tabIndex={0}
      aria-label={t("Lightness and chroma")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(l * 100)}
      aria-valuetext={t("Lightness {lightness} %, chroma {chroma}", { lightness: Math.round(l * 100), chroma: real.toFixed(3) })}
      onKeyDown={nudge}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        go(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) go(event);
      }}
    >
      <canvas ref={canvas} width={PLANE.width} height={PLANE.height} aria-hidden="true" />
      <span className="spot" style={{ left: `${(real / most) * 100}%`, top: `${(1 - l) * 100}%`, background: oklchToHex(mix) }} />
    </div>
  );
}
