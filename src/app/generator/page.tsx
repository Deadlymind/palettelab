import type { Metadata } from "next";
import { Workspace } from "@/components/bench/workspace";
import { Header, SkipLink } from "@/components/site/header";
import "@/styles/art.css";
import "@/styles/columns.css";
import "@/styles/workspace.css";
import "@/styles/drawers.css";

export const metadata: Metadata = {
  title: "Generator — palettes, scales and contrast",
  description: "Generate, lock and reorder colours, pick them from images and CSS, repair contrast, build scales and interface colours, and export to CSS, Tailwind, design tokens, Adobe and GIMP swatches.",
  alternates: { canonical: "/generator/" },
};

export default function Generator() {
  return (
    <>
      <SkipLink />
      <Header />
      <noscript>
        <p className="plate no-script">PaletteLab needs JavaScript, because every colour is calculated in your browser.</p>
      </noscript>
      <Workspace />
    </>
  );
}
