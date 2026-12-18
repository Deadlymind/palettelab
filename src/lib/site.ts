export const siteConfig = {
  name: "PaletteLab",
  tagline: "Free colour palette generator & contrast checker",
  description:
    "Generate colour palettes in OKLCH, lock and reorder colours, extract palettes from images, build 50–950 scales, check WCAG contrast, simulate colour blindness and export to CSS, Tailwind, SCSS, JSON, SVG or PNG. Free, private and entirely in your browser.",
  /** Set NEXT_PUBLIC_SITE_URL at build time to your production URL. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  keywords: [
    "color palette generator",
    "colour palette generator",
    "contrast checker",
    "wcag contrast checker",
    "oklch palette",
    "tailwind color scale generator",
    "extract colors from image",
    "color blindness simulator",
    "css color variables",
    "free color tool",
  ],
};

export const navLinks = [
  { href: "/#features", label: "Features" },
  { href: "/faq/", label: "FAQ" },
  { href: "/privacy/", label: "Privacy" },
];

/** The palette shown before the user generates anything, and in static markup. */
export const DEFAULT_PALETTE = ["#1f2a44", "#5b4fe9", "#ff6b5a", "#ffc145", "#f6f1e7"];
