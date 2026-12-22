// Reads a picture small enough to work with, and draws one for people who have none at hand.
import { extractPalette } from "@/lib/color/quantize";
import { type Picture, picture, samples } from "./state";

/** Longest side of the canvas the pixels are read from. Plenty for colour work, and fast. */
const SIDE = 420;

function draw(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser has no canvas");
  return context;
}

async function read(file: Blob, name: string): Promise<Picture> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    // A drawing may come without a size of its own.
    const [width, height] = [image.naturalWidth || SIDE, image.naturalHeight || SIDE];
    const scale = Math.min(1, SIDE / Math.max(width, height));
    const [w, h] = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
    const context = draw(w, h);
    context.drawImage(image, 0, 0, w, h);
    return { url, name, width, height, pixels: context.getImageData(0, 0, w, h) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/** Shows this picture and finds its main colours. False when there are none in it. */
export async function showPicture(file: Blob, name: string, count: number): Promise<boolean> {
  const next = await read(file, name);
  const found = extractPalette(next.pixels, count);
  if (!found.length) {
    URL.revokeObjectURL(next.url);
    return false;
  }
  forgetPicture();
  picture.set(next);
  samples.set(found);
  return true;
}

export function forgetPicture(): void {
  const now = picture.get();
  if (now) URL.revokeObjectURL(now.url);
  picture.set(null);
  samples.set([]);
}

/** A small landscape at sunset. */
export function sampleImage(): Promise<Blob> {
  const [w, h] = [960, 600];
  const context = draw(w, h);
  const sky = context.createLinearGradient(0, 0, 0, h * 0.7);
  for (const [at, color] of [[0, "#1b2a57"], [0.45, "#c2527a"], [0.8, "#ff9e5e"], [1, "#ffd98a"]] as const) sky.addColorStop(at, color);
  context.fillStyle = sky;
  context.fillRect(0, 0, w, h);
  context.fillStyle = "#fff1c9";
  context.beginPath();
  context.arc(w * 0.68, h * 0.5, 62, 0, Math.PI * 2);
  context.fill();
  const ridges = [
    [0.6, 46, 0.006, 0.4, "#7a4a8c"],
    [0.7, 38, 0.008, 2.1, "#3f3a78"],
    [0.8, 30, 0.011, 4.2, "#1f6f78"],
    [0.9, 20, 0.016, 1.3, "#0f2f3d"],
  ] as const;
  for (const [base, high, turns, from, color] of ridges) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) context.lineTo(x, h * base + Math.sin(x * turns + from) * high + Math.sin(x * turns * 2.7 + from * 2) * high * 0.35);
    context.lineTo(w, h);
    context.fill();
  }
  return new Promise((resolve, reject) => context.canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture came out")))));
}
