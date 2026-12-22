"use client";

import { rtl, t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowUpRight, ImagePlus, RefreshCw, Sparkles, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { readableOn } from "@/lib/color/contrast";
import { clamp } from "@/lib/color/convert";
import { MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";
import { extractPalette, samplePixel, type Sample } from "@/lib/color/quantize";
import { cn } from "@/lib/utils";
import { copyText } from "./helpers";

const MAX_FILE_BYTES = 40 * 1024 * 1024;
/** Longest side of the canvas the pixels are read from. Plenty for colour work, and fast. */
const SAMPLE_SIZE = 420;

// Built-in labels must respond to language changes. A filename, even one matching a label, is user data.
type ImageSource = { filename: string } | { label: "Sample sunset" | "Pasted image" };
type Loaded = { url: string; source: ImageSource; width: number; height: number; pixels: ImageData };

async function readImage(blob: Blob, source: ImageSource): Promise<Loaded> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const ratio = Math.min(1, SAMPLE_SIZE / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * ratio));
    const height = Math.max(1, Math.round(img.naturalHeight * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error(t("Canvas is not available."));
    ctx.drawImage(img, 0, 0, width, height);
    return { url, source, width: img.naturalWidth, height: img.naturalHeight, pixels: ctx.getImageData(0, 0, width, height) };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

/** A small generated landscape, so the tool can be tried without having an image to hand. */
function sampleImage(): Promise<Blob> {
  const w = 960;
  const h = 600;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.7);
  sky.addColorStop(0, "#1b2a57");
  sky.addColorStop(0.45, "#c2527a");
  sky.addColorStop(0.8, "#ff9e5e");
  sky.addColorStop(1, "#ffd98a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#fff1c9";
  ctx.beginPath();
  ctx.arc(w * 0.68, h * 0.5, 62, 0, Math.PI * 2);
  ctx.fill();
  const ridge = (base: number, amp: number, freq: number, phase: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) {
      ctx.lineTo(x, base + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.7 + phase * 2) * amp * 0.35);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  };
  ridge(h * 0.6, 46, 0.006, 0.4, "#7a4a8c");
  ridge(h * 0.7, 38, 0.008, 2.1, "#3f3a78");
  ridge(h * 0.8, 30, 0.011, 4.2, "#1f6f78");
  ridge(h * 0.9, 20, 0.016, 1.3, "#0f2f3d");
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(t("Could not create the sample image.")))), "image/png"));
}

export function ImagePanel({
  active,
  defaultCount,
  onUsePalette,
}: {
  active: boolean;
  defaultCount: number;
  onUsePalette: (colors: string[]) => void;
}) {
  useLocale();
  const [image, setImage] = useState<Loaded | null>(null);
  const imageName = image && ("filename" in image.source ? image.source.filename : t(image.source.label));
  const [samples, setSamples] = useState<Sample[]>([]);
  const [count, setCount] = useState(() => clamp(defaultCount, MIN_COLORS, MAX_COLORS));
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const currentUrl = useRef<string | null>(null);
  const countRef = useRef(count);

  const load = useCallback(async (blob: Blob, source: ImageSource) => {
    if (!blob.type.startsWith("image/")) {
      toast.error("That file is not an image.");
      return;
    }
    if (blob.size > MAX_FILE_BYTES) {
      toast.error("That image is larger than 40 MB.");
      return;
    }
    setBusy(true);
    try {
      const loaded = await readImage(blob, source);
      if (currentUrl.current) URL.revokeObjectURL(currentUrl.current);
      currentUrl.current = loaded.url;
      setImage(loaded);
      setSamples(extractPalette(loaded.pixels, countRef.current));
    } catch {
      toast.error("Could not read that image. Try a PNG, JPEG, WebP, GIF or SVG file.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(
    () => () => {
      if (currentUrl.current) URL.revokeObjectURL(currentUrl.current);
    },
    [],
  );

  // Paste an image from the clipboard while this tab is open.
  useEffect(() => {
    if (!active) return;
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.kind === "file" && i.type.startsWith("image/"));
      const file = item?.getAsFile();
      if (!file) return;
      e.preventDefault();
      void load(file, file.name ? { filename: file.name } : { label: "Pasted image" });
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [active, load]);

  const changeCount = (next: number) => {
    setCount(next);
    countRef.current = next;
    if (image) setSamples(extractPalette(image.pixels, next));
  };

  const moveSample = (index: number, x: number, y: number) => {
    if (!image) return;
    const nx = clamp(x, 0, 1);
    const ny = clamp(y, 0, 1);
    setSamples((prev) => prev.map((s, i) => (i === index ? { x: nx, y: ny, hex: samplePixel(image.pixels, nx, ny) ?? s.hex } : s)));
  };

  const onMarkerPointer = (e: PointerEvent<HTMLButtonElement>, index: number) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const rect = stage.current?.getBoundingClientRect();
    if (!rect) return;
    moveSample(index, (e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
  };

  const onMarkerKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = e.shiftKey ? 0.05 : 0.01;
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const d = delta[e.key];
    if (!d) return;
    e.preventDefault();
    const s = samples[index];
    moveSample(index, s.x + d[0], s.y + d[1]);
  };

  const trySample = async () => {
    try {
      await load(await sampleImage(), { label: "Sample sunset" });
    } catch {
      toast.error("Could not create the sample image.");
    }
  };

  const picker = (
    <input
      ref={fileInput}
      type="file"
      accept="image/*"
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) void load(file, { filename: file.name });
        e.target.value = "";
      }}
    />
  );

  const dropProps = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(true);
    },
    onDragLeave: () => setDragOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) void load(file, { filename: file.name });
    },
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Palette from an image</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Upload, drop or paste a picture. Its dominant colours are found on your device, the image is never uploaded.
          Drag the sample points to fine-tune each colour.
        </p>
      </div>
      {picker}

      {!image ? (
        <div
          {...dropProps}
          className={cn(
            "flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed px-6 py-16 text-center transition-colors",
            dragOver ? "border-brand bg-brand-soft/60" : "border-border bg-muted/30",
          )}
        >
          <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
            <ImagePlus className="size-7" />
          </span>
          <div>
            <p className="text-lg font-medium">Drop an image here</p>
            <p className="mt-1 text-sm text-muted-foreground">
              or paste one with <bdi dir="ltr"><kbd className="rounded border bg-background px-1.5 py-0.5 font-mono text-xs">Ctrl</kbd>{" "}
              + <kbd className="rounded border bg-background px-1.5 py-0.5 font-mono text-xs">V</kbd></bdi>. PNG, JPEG, WebP,
              GIF or SVG, up to 40 MB.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="lg" disabled={busy} onClick={() => fileInput.current?.click()}>
              <Upload /> Choose an image
            </Button>
            <Button size="lg" variant="outline" disabled={busy} onClick={trySample}>
              <Sparkles /> Try a sample image
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div {...dropProps} className={cn("rounded-2xl border bg-checker p-2", dragOver && "border-brand")}>
            <div ref={stage} className="relative mx-auto w-fit max-w-full touch-none select-none">
              {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL, not a remote asset */}
              <img
                src={image.url}
                translate="no"
                alt={t("Uploaded image: {name}", { name: imageName ?? "" })}
                draggable={false}
                className="block max-h-[60vh] w-auto max-w-full rounded-xl"
              />
              {samples.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={t("Sample point {index}: {hex}. Drag, or use the arrow keys to move.", {
                    index: i + 1, hex: s.hex.toUpperCase(),
                  })}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    e.currentTarget.focus();
                  }}
                  onPointerMove={(e) => onMarkerPointer(e, i)}
                  onKeyDown={(e) => onMarkerKey(e, i)}
                  className="absolute flex size-8 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full border-[3px] border-white text-[11px] font-bold shadow-[0_0_0_1.5px_rgb(0_0_0/0.55),0_4px_10px_rgb(0_0_0/0.35)] outline-none focus-visible:ring-4 focus-visible:ring-ring active:cursor-grabbing"
                  style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, background: s.hex, color: readableOn(s.hex) }}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="image-count" className="text-sm font-medium">
                Colours
              </label>
              <Select dir={rtl() ? "rtl" : "ltr"} value={String(count)} onValueChange={(v) => changeCount(Number(v))}>
                <SelectTrigger id="image-count" className="w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: MAX_COLORS - MIN_COLORS + 1 }, (_, i) => i + MIN_COLORS).map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <ul className="overflow-hidden rounded-xl border border-foreground/10" aria-label="Extracted colours">
              {samples.map((s, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => copyText(s.hex.toUpperCase(), "Copied {hex}", { hex: s.hex.toUpperCase() })}
                    aria-label={t("Colour {index}: {hex}. Copy.", { index: i + 1, hex: s.hex.toUpperCase() })}
                    title="Click to copy"
                    className="flex h-11 w-full items-center gap-3 px-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
                    style={{ background: s.hex, color: readableOn(s.hex) }}
                  >
                    <span className="w-4 text-xs font-bold opacity-80">{i + 1}</span>
                    <span dir="ltr" className="font-mono text-sm font-semibold">{s.hex.toUpperCase()}</span>
                  </button>
                </li>
              ))}
            </ul>
            <Button size="lg" disabled={samples.length < MIN_COLORS} onClick={() => onUsePalette(samples.map((s) => s.hex))}>
              <ArrowUpRight /> Use as palette
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setSamples(extractPalette(image.pixels, count))}>
                <RefreshCw /> Reset points
              </Button>
              <Button variant="outline" className="flex-1" disabled={busy} onClick={() => fileInput.current?.click()}>
                <Upload /> New image
              </Button>
            </div>
            <p className="truncate text-xs text-muted-foreground" translate="no" title={imageName ?? ""}>
              <bdi>{imageName}</bdi> · <bdi dir="ltr">{image.width} × {image.height}px</bdi>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
