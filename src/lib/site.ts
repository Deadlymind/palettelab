export const siteConfig = {
  name: "PaletteLab",
  tagline: "Free colour palette generator & contrast checker",
  description:
    "Generate colour palettes in OKLCH, lock and reorder colours, extract palettes from images, repair weak contrast, build 50–950 scales and interface colours, simulate colour blindness and export to CSS, Tailwind, design tokens, Adobe and GIMP swatches. Free, private and entirely in your browser.",
  /** Set NEXT_PUBLIC_SITE_URL at build time to the address of the live site. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  source: "https://github.com/Deadlymind/palettelab",
  loadout: "https://deadlymind.com/loadout",
  keywords: [
    "color palette generator",
    "colour palette generator",
    "contrast checker",
    "wcag contrast checker",
    "fix color contrast",
    "oklch palette",
    "tailwind color scale generator",
    "extract colors from image",
    "extract colors from css",
    "color blindness simulator",
    "design tokens generator",
    "ase swatch file",
    "gimp palette gpl",
    "css color variables",
  ],
};

/** The pages of the header. */
export const pages = [
  { href: "/generator/", title: "Generator" },
  { href: "/faq/", title: "FAQ" },
];

/** What everybody sees first: on every page, before the first press on Space. */
export const DEFAULT_PALETTE = ["#0f6e74", "#ffe9f0", "#3d1145", "#ffd34d", "#e8607f"];
