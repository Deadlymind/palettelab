import type { Metadata } from "next";
import { Lab } from "@/components/lab/lab";

export const metadata: Metadata = {
  title: "Generator — palettes, scales and contrast",
  description:
    "Generate a colour palette with the space bar, lock and reorder colours, pull a palette from an image, build a 50–950 scale, check WCAG contrast and export to CSS, Tailwind, SCSS, JSON, SVG or PNG.",
  alternates: { canonical: "/generator/" },
};

export default function GeneratorPage() {
  return <Lab />;
}
