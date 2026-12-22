import Link from "next/link";
import {
  ArrowRight,
  Blend,
  Code2,
  Contrast,
  Eye,
  ImageIcon,
  LayoutDashboard,
  Layers,
  Link2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { LocalizedRatio, LocalizedText } from "@/components/site/localized-text";
import { HeroPalette } from "@/components/landing/hero-palette";
import { Button } from "@/components/ui/button";
import { contrastRatio, wcagLevel } from "@/lib/color/contrast";
import { generateScale } from "@/lib/color/scale";
import { faqs } from "@/lib/faq";
import { siteConfig } from "@/lib/site";

const features = [
  {
    icon: Lock,
    title: "Generate, lock, reorder",
    body: "Press space for a new palette. Lock the colours you like, drag columns into order, and keep anywhere from 2 to 10 colours. Undo and redo cover every step.",
  },
  {
    icon: Blend,
    title: "Seven harmony modes in OKLCH",
    body: "Analogous, complementary, split-complementary, triadic, tetradic, monochrome or random. The maths runs in OKLCH, so lightness looks even across hues.",
  },
  {
    icon: ImageIcon,
    title: "Palette from an image",
    body: "Drop, paste or upload a picture and get its dominant colours. Drag the sample points to pick exactly the tones you want. The image never leaves your device.",
  },
  {
    icon: Layers,
    title: "50–950 scale generator",
    body: "Turn one brand colour into an eleven-step tint and shade scale that keeps the hue steady, ready to paste into a Tailwind theme.",
  },
  {
    icon: Contrast,
    title: "WCAG contrast checker",
    body: "Check any text and background pair against AA and AAA for normal and large text, and scan the whole palette in a contrast matrix.",
  },
  {
    icon: Eye,
    title: "Colour-blindness simulation",
    body: "See the palette through protanopia, deuteranopia, tritanopia and achromatopsia, with a warning when two colours become hard to tell apart.",
  },
  {
    icon: LayoutDashboard,
    title: "Preview on a real interface",
    body: "Apply the palette to a sample dashboard with cards, buttons and charts, in a light or dark layout, before you commit to it.",
  },
  {
    icon: Code2,
    title: "Export anywhere",
    body: "CSS custom properties, a Tailwind v4 @theme block, SCSS, JSON, an SVG swatch sheet or a PNG, in HEX, RGB, HSL or OKLCH.",
  },
  {
    icon: Link2,
    title: "Share by link, save locally",
    body: "The address bar always holds the current palette, so a link is all you need to share it. Favourites are saved in your browser, with no account.",
  },
];

const steps = [
  { n: "1", title: "Generate", body: "Open the generator and press the space bar until something catches your eye. Lock it and keep going." },
  { n: "2", title: "Check", body: "Open the Contrast and Vision tabs to see which pairs are readable and which colours are easily confused." },
  { n: "3", title: "Export", body: "Copy the palette as CSS, Tailwind, SCSS or JSON, or download a swatch sheet for your team." },
];

const pairs: { fg: string; bg: string; label: string }[] = [
  { fg: "#1f2a44", bg: "#f6f1e7", label: "Ink on paper" },
  { fg: "#ffffff", bg: "#5b4fe9", label: "White on violet" },
  { fg: "#1f2a44", bg: "#ffc145", label: "Ink on amber" },
  { fg: "#ffffff", bg: "#ffc145", label: "White on amber" },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: siteConfig.name,
  description: siteConfig.description,
  url: siteConfig.url,
  applicationCategory: "DesignApplication",
  operatingSystem: "Any",
  browserRequirements: "Requires JavaScript",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function HomePage() {
  const scale = generateScale("#5b4fe9");
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 pt-14 pb-16 sm:px-6 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14 lg:pb-24">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="size-3.5 text-brand" /> Free · no sign-up · runs in your browser
          </p>
          <h1 className="mt-5 text-[2.6rem] leading-[1.02] font-semibold tracking-tight text-balance sm:text-6xl">
            Find a palette. <span className="text-brand">Prove</span> it works.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
            PaletteLab is a colour palette generator with the checks built in: WCAG contrast, colour-blindness
            simulation, a live interface preview and one-click export to CSS, Tailwind and more.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="h-11 rounded-full px-5 text-[15px]">
              <Link href="/generator/">
                Open the generator <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 rounded-full px-5 text-[15px]">
              <Link href="/generator/?tab=contrast">Check contrast</Link>
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Tip: in the generator, press{" "}
            <kbd className="rounded-md border bg-card px-1.5 py-0.5 font-mono text-xs"><LocalizedText message="Space" /></kbd> for a new palette.
          </p>
        </div>
        <HeroPalette />
      </section>

      <section id="features" className="scroll-mt-16 border-y bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <p className="text-sm font-medium text-brand">Features</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            From first idea to a palette you can ship
          </h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="rounded-2xl border bg-card p-5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <f.icon className="size-[18px]" />
                </span>
                <h3 className="mt-4 text-[17px] font-semibold tracking-tight">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2 lg:gap-14">
        <div>
          <p className="text-sm font-medium text-brand">Accessibility</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Readable is a number, not a feeling</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Two colours can look fine together and still fail people with low vision. PaletteLab calculates the WCAG
            contrast ratio for every pair in your palette and tells you where each one is safe to use: body text, large
            headings, or nowhere.
          </p>
          <Button asChild variant="outline" className="mt-6 rounded-full">
            <Link href="/generator/?tab=contrast">
              Open the contrast checker <ArrowRight />
            </Link>
          </Button>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {pairs.map((p) => {
            const ratio = contrastRatio(p.fg, p.bg);
            const level = wcagLevel(ratio);
            return (
              <li key={p.label} className="overflow-hidden rounded-2xl border">
                <div className="px-5 py-6" style={{ background: p.bg, color: p.fg }}>
                  <div dir="ltr" className="font-display text-3xl font-semibold tabular"><LocalizedRatio ratio={ratio} /></div>
                  <div className="mt-1 text-sm">{p.label}</div>
                </div>
                <div className="flex items-center justify-between bg-card px-5 py-2.5 text-sm">
                  <span className="text-muted-foreground">Best level</span>
                  <span className={level === "Fail" ? "font-semibold text-fail" : "font-semibold text-pass"}>
                    {level === "Fail" ? "Fails" : level}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="border-y bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
            <div>
              <p className="text-sm font-medium text-brand">Scales</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">One colour in, eleven steps out</h2>
              <p className="mt-4 leading-relaxed text-muted-foreground">
                Give the scale generator a single colour and it returns a 50–950 ramp with even lightness steps and a
                steady hue. Your colour stays exactly as you entered it, on the step where it belongs.
              </p>
              <Button asChild variant="outline" className="mt-6 rounded-full">
                <Link href="/generator/?tab=scale">
                  Build a scale <ArrowRight />
                </Link>
              </Button>
            </div>
            <div className="self-center">
              <div className="flex h-24 overflow-hidden rounded-2xl border border-foreground/10" role="img" aria-label="Example violet scale from 50 to 950">
                {scale.map((s) => (
                  <div key={s.step} className="flex-1" style={{ background: s.hex }} />
                ))}
              </div>
              <div className="mt-2 flex font-mono text-[10px] text-muted-foreground sm:text-xs" aria-hidden="true">
                {scale.map((s) => (
                  <span key={s.step} className="flex-1 text-center">
                    {s.step}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <p className="text-sm font-medium text-brand">How it works</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Three steps, no account</h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {steps.map((s) => (
            <li key={s.n} className="rounded-2xl border bg-card p-6">
              <span className="font-display text-4xl font-semibold text-brand">{s.n}</span>
              <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t bg-muted/30">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <div>
            <p className="text-sm font-medium text-brand">Questions</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Good to know</h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              PaletteLab is a static site. There is no server to send your colours or images to, so they stay with you.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild className="rounded-full">
                <Link href="/generator/">
                  Open the generator <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-full">
                <Link href="/faq/">All questions</Link>
              </Button>
            </div>
          </div>
          <dl className="space-y-4">
            {faqs.slice(0, 4).map((f) => (
              <div key={f.q} className="rounded-2xl border bg-card p-5">
                <dt className="font-semibold">{f.q}</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
