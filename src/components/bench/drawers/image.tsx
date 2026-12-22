"use client";
import { ImagePlus, RotateCcw } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useRef } from "react";
import { plural, t } from "@/i18n";
import { Keys, toast } from "@/kit";
import { arrow } from "@/lib/arrows";
import { bringPicture, copyColour, findPoints, takeColours } from "@/lib/bench/actions";
import { askForPoints, sampleImage } from "@/lib/bench/picture";
import { picture, points } from "@/lib/bench/state";
import { readableOn } from "@/lib/color/contrast";
import { clamp } from "@/lib/color/convert";
import { MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";
import { samplePixel } from "@/lib/color/quantize";
import { single } from "@/lib/clicks";
import { written } from "@/lib/words";
import { useLocale } from "@/use-locale";
import { Drawer } from "../drawer";
import { Stepper } from "../fields";

export function ImageDrawer({ onPick }: { onPick: () => void }) {
  useLocale();
  const shown = picture.use();
  const now = points.use();
  const { list, asked } = now;
  const stage = useRef<HTMLDivElement>(null);

  const place = (index: number, x: number, y: number) => {
    if (!shown) return;
    const [nx, ny] = [clamp(x, 0, 1), clamp(y, 0, 1)];
    // "Undo" in the message about the points belongs to where they were before this.
    toast.dismiss("tool");
    // Over a hole in the picture the point keeps the colour it had.
    points.set({ ...now, placed: true, list: list.map((point, i) => (i === index ? { x: nx, y: ny, hex: samplePixel(shown.pixels, nx, ny) ?? point.hex } : point)) });
  };
  const drag = (event: PointerEvent<HTMLButtonElement>, index: number) => {
    const box = stage.current?.getBoundingClientRect();
    if (box && event.currentTarget.hasPointerCapture(event.pointerId)) place(index, (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  };
  const nudge = (event: KeyboardEvent, index: number) => {
    const by = arrow(event.key);
    if (!by) return;
    event.preventDefault();
    const step = event.shiftKey ? 0.05 : 0.01;
    place(index, list[index].x + by[0] * step, list[index].y + by[1] * step);
  };
  const trySample = async () => {
    try {
      await bringPicture(await sampleImage(), t("Sample sunset"));
    } catch {
      toast.error(t("Could not create the sample image."));
    }
  };

  if (!shown)
    return (
      <Drawer title="Palette from an image" about="Drop a picture anywhere on this page, or paste one. Its main colours are found on your device, and the picture never leaves it." className="image-drawer">
        <div className="image-empty">
          <button type="button" className="btn" onClick={onPick}>
            <ImagePlus size={20} aria-hidden="true" />
            Choose an image
          </button>
          <button type="button" className="btn line" onClick={single(() => void trySample())}>
            Try a sample image
          </button>
          <p className="quiet for-mouse">
            <span>Or copy a picture and press</span> <Keys combination="mod+v" />
          </p>
          <p className="quiet">PNG, JPEG, WebP, GIF, AVIF or SVG, up to 40 MB</p>
        </div>
      </Drawer>
    );

  return (
    <Drawer title="Palette from an image" about="Drag a point to pick another colour, or move it with the arrow keys." className="image-drawer">
      <div className="image-work" style={{ "--shape": shown.width / shown.height } as CSSProperties}>
        <div className="image-stage">
          <div ref={stage}>
            {/* eslint-disable-next-line @next/next/no-img-element -- an address inside this tab, nothing to optimise */}
            <img src={shown.url} alt={t("Uploaded image: {name}", { name: shown.name })} translate="no" draggable={false} data-tiny={Math.max(shown.width, shown.height) <= 96 || undefined} />
            {list.map((point, index) => (
              <button
                key={index}
                type="button"
                className="image-point"
                aria-label={t("Sample point {index}: {hex}. Drag, or use the arrow keys to move.", { index: index + 1, hex: written(point.hex) })}
                style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%`, background: point.hex, color: readableOn(point.hex) }}
                onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
                onPointerMove={(event) => drag(event, index)}
                onKeyDown={(event) => nudge(event, index)}
              >
                {index + 1}
              </button>
            ))}
          </div>
        </div>
        <ul className="image-colours" aria-label={t("Extracted colours")}>
          {list.map((point, index) => (
            <li key={index}>
              <button type="button" style={{ background: point.hex, color: readableOn(point.hex) }} aria-label={t("Colour {index}: {hex}. Copy.", { index: index + 1, hex: written(point.hex) })} onClick={() => copyColour(point.hex.toUpperCase())}>
                <span className="num">{index + 1}</span>
                <span className="hex">{point.hex.toUpperCase()}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="image-side">
          <Stepper label={t("Colours")} value={asked} min={MIN_COLORS} max={MAX_COLORS} less={t("Find one colour less")} more={t("Find one colour more")} onLess={() => askForPoints(asked - 1)} onMore={() => askForPoints(asked + 1)} />
          {list.length < asked ? <p className="quiet">{plural(list.length, "Only {count} colour was found in this picture.", "Only {count} different colours were found in this picture.")}</p> : null}
          <button
            type="button"
            className="btn"
            disabled={list.length < MIN_COLORS}
            onClick={single(() =>
              takeColours(
                list.map(({ hex }) => hex),
                shown.name.replace(/\.\w+$/, ""),
                t("Image colours loaded into the palette"),
              ),
            )}
          >
            Use as palette
          </button>
          <button type="button" className="btn line" onClick={single(findPoints)}>
            <RotateCcw size={18} aria-hidden="true" />
            Reset points
          </button>
          <button type="button" className="btn line" onClick={onPick}>
            <ImagePlus size={18} aria-hidden="true" />
            New image
          </button>
          <p className="quiet image-name" translate="no">
            <bdi>{shown.name}</bdi> <span className="num">{`${shown.width} × ${shown.height}`}</span>
          </p>
        </div>
      </div>
    </Drawer>
  );
}
