import { deltaE, hexToRgb, linearToRgb, rgbToHex, rgbToLinear } from "./convert";

export type VisionId = "normal" | "protanopia" | "deuteranopia" | "tritanopia" | "achromatopsia";

export const VISIONS: { id: VisionId; label: string; description: string }[] = [
  { id: "normal", label: "Normal vision", description: "Typical trichromatic colour vision." },
  { id: "protanopia", label: "Protanopia", description: "No red cones. Reds look dark; red and green are confused." },
  { id: "deuteranopia", label: "Deuteranopia", description: "No green cones. The most common red-green deficiency." },
  { id: "tritanopia", label: "Tritanopia", description: "No blue cones. Blue and green, yellow and pink are confused." },
  { id: "achromatopsia", label: "Achromatopsia", description: "No colour vision. Only lightness differences remain." },
];

type Matrix = [number, number, number, number, number, number, number, number, number];

/**
 * Full-severity dichromacy matrices from Machado, Oliveira & Fernandes (2009),
 * "A Physiologically-based Model for Simulation of Color Vision Deficiency".
 * They are applied to linear-light RGB.
 */
const MATRICES: Record<"protanopia" | "deuteranopia" | "tritanopia", Matrix> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};

/** Returns the colour as it would roughly appear with the given colour vision deficiency. */
export function simulate(hex: string, vision: VisionId): string {
  if (vision === "normal") return hex;
  const [r, g, b] = rgbToLinear(hexToRgb(hex));
  if (vision === "achromatopsia") {
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return rgbToHex(linearToRgb([y, y, y]));
  }
  const m = MATRICES[vision];
  return rgbToHex(
    linearToRgb([m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b]),
  );
}

/** Colours that somebody with this kind of vision can hardly tell apart, as pairs of places: next to no difference is left, or most of a clear one is lost. */
export function lookAlikes(colors: readonly string[], vision: VisionId): [number, number][] {
  const seen = colors.map((hex) => simulate(hex, vision));
  const pairs: [number, number][] = [];
  for (let i = 0; i < colors.length; i++)
    for (let j = i + 1; j < colors.length; j++) {
      const left = deltaE(seen[i], seen[j]);
      if (left < 0.02 || (left < 0.07 && deltaE(colors[i], colors[j]) - left > 0.04)) pairs.push([i, j]);
    }
  return pairs;
}
