// Reads a picture small enough to work with, and draws one for people who have none at hand.
import { deltaE } from "@/lib/color/convert";
import { extractPalette, type Sample } from "@/lib/color/quantize";
import { NO_POINTS, type Picture, picture, type Points, points } from "./state";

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

type Held = { picture: Picture; points: Points };
/** The picture before this one, for as long as there is a way back to it. */
let former: Held | null = null;

const held = (): Held | null => {
  const now = picture.get();
  return now && { picture: now, points: points.get() };
};
const release = (old: Held | null): void => {
  if (old) URL.revokeObjectURL(old.picture.url);
};

let asked = 0;
/**
 * Shows this picture and finds its main colours. "empty" when there are none in it, and "late" when another
 * picture was asked for before this one was read: a large photo must not push the next one aside.
 */
export async function showPicture(file: Blob, name: string, count: number): Promise<"shown" | "empty" | "late"> {
  asked += 1;
  const turn = asked;
  const next = await read(file, name).catch((error) => {
    if (turn === asked) throw error;
    return null;
  });
  if (!next) return "late";
  const list = turn === asked ? extractPalette(next.pixels, count) : [];
  if (!list.length) {
    URL.revokeObjectURL(next.url);
    return turn === asked ? "empty" : "late";
  }
  release(former);
  former = held();
  picture.set(next);
  points.set({ list, asked: count, placed: false });
  return "shown";
}

/** The way back to the picture before this one, with its points where they were. Null when there was none. */
export function backToPicture(): (() => void) | null {
  if (!former) return null;
  const old = former;
  return () => {
    // Another picture has come since, and this one is gone.
    if (former !== old) return;
    release(held());
    former = null;
    points.set(old.points);
    picture.set(old.picture);
  };
}

export function forgetPicture(): void {
  release(held());
  release(former);
  former = null;
  picture.set(null);
  points.set(NO_POINTS);
}

/** Another number of points. The ones that somebody has placed stay where they are. */
export function askForPoints(count: number): void {
  const shown = picture.get();
  const { list, placed } = points.get();
  if (!shown) return;
  if (placed && count <= list.length) {
    points.set({ list: list.slice(0, count), asked: count, placed });
    return;
  }
  const found = extractPalette(shown.pixels, count);
  if (!placed) {
    points.set({ list: found, asked: count, placed });
    return;
  }
  // The one that looks the least like those that are there.
  const nearest = (one: Sample) => Math.min(...list.map(({ hex }) => deltaE(hex, one.hex)));
  const next = [...list, found.reduce((one, other) => (nearest(other) > nearest(one) ? other : one))];
  points.set({ list: next, asked: next.length, placed });
}

/** All points where the main colours are. Gives back the way to undo that, if somebody had placed one. */
export function resetPoints(): (() => void) | null {
  const shown = picture.get();
  const before = points.get();
  if (!shown) return null;
  points.set({ list: extractPalette(shown.pixels, before.asked), asked: before.asked, placed: false });
  return before.placed ? () => (picture.get() === shown ? points.set(before) : undefined) : null;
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
