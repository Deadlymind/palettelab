import type { Metadata } from "next";
import { Columns } from "@/components/home/columns";
import { Header, SkipLink } from "@/components/site/header";
import "@/styles/home.css";

export const metadata: Metadata = {
  title: "Generator — palettes, scales and contrast",
  description: "Generate, lock and reorder colours, extract palettes from images and CSS, repair contrast, build scales and interface colours, and export to CSS, Tailwind, design tokens and swatch files.",
  alternates: { canonical: "/generator/" },
};

export default function Generator() {
  return (
    <>
      <SkipLink />
      <Header />
      <main id="main" tabIndex={-1} className="hero field">
        <h1 className="unseen">Colour palette generator</h1>
        <Columns />
      </main>
    </>
  );
}
