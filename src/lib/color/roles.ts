// Turns a palette into the colours of an interface, for a light and a dark theme.
import { contrastRatio } from "./contrast";
import { hexToOklch, type OKLCH, oklchToHex } from "./convert";
import { repair } from "./repair";

export const ROLES = ["background", "surface", "border", "outline", "text", "muted", "accent", "on-accent", "link", "highlight", "on-highlight", "focus"] as const;
export type Role = (typeof ROLES)[number];
export type Theme = Record<Role, string>;
export type ThemeId = "light" | "dark";
export type Themes = Record<ThemeId, Theme>;

/** What each role is for, in words for the list. */
export const ROLE_USE: Record<Role, string> = {
  background: "The page itself",
  surface: "Cards, menus and fields",
  border: "Quiet lines between things",
  outline: "The edge of fields and buttons",
  text: "Headings and running text",
  muted: "Secondary text",
  accent: "Main buttons and switches",
  "on-accent": "Text on the accent",
  link: "Links and coloured text",
  highlight: "Badges, marks and selected rows",
  "on-highlight": "Text on the highlight",
  focus: "The ring around what has the focus",
};

/** Which palette colours lead. Without a choice the most colourful ones do. */
export type Leads = { accent?: string; highlight?: string };

/** Every pair that has to be told apart, with what WCAG 2 asks of it. */
export const CHECKS: readonly { front: Role; behind: Role; target: number }[] = [
  { front: "text", behind: "background", target: 7 },
  { front: "text", behind: "surface", target: 7 },
  { front: "muted", behind: "background", target: 4.5 },
  { front: "muted", behind: "surface", target: 4.5 },
  { front: "link", behind: "background", target: 4.5 },
  { front: "link", behind: "surface", target: 4.5 },
  { front: "on-accent", behind: "accent", target: 4.5 },
  { front: "on-highlight", behind: "highlight", target: 4.5 },
  { front: "accent", behind: "background", target: 3 },
  { front: "accent", behind: "surface", target: 3 },
  { front: "outline", behind: "background", target: 3 },
  { front: "outline", behind: "surface", target: 3 },
  { front: "focus", behind: "background", target: 3 },
  { front: "focus", behind: "surface", target: 3 },
];

export type Check = { front: Role; behind: Role; target: number; ratio: number; pass: boolean };
export const checkTheme = (theme: Theme): Check[] =>
  CHECKS.map(({ front, behind, target }) => {
    const ratio = contrastRatio(theme[front], theme[behind]);
    return { front, behind, target, ratio, pass: ratio >= target };
  });

type Tone = { hex: string; own: OKLCH };

/** How strong a colour looks in an interface: chroma counts, but nearly black or white hardly. */
const pull = ({ l, c }: OKLCH): number => c * (l > 0.93 || l < 0.2 ? 0.35 : 1);

/** The two colours that lead when nobody chose: the strongest, and the strongest that differs from it. */
export function suggestLeads(colors: readonly string[]): { accent: string; highlight: string } {
  const tones = colors.map((hex): Tone => ({ hex, own: hexToOklch(hex) })).sort((a, b) => pull(b.own) - pull(a.own));
  // A main button needs weight: of the two strongest, the one that carries text better on a light page.
  const [first, second] = tones;
  const heavier = second && pull(second.own) > pull(first.own) * 0.6 && contrastRatio(second.hex, "#ffffff") > contrastRatio(first.hex, "#ffffff") * 1.5 ? second : first;
  const other = tones.find((tone) => tone !== heavier && Math.hypot(tone.own.l - heavier.own.l, tone.own.c - heavier.own.c) > 0.05) ?? tones.find((tone) => tone !== heavier) ?? heavier;
  return { accent: heavier.hex, highlight: other.hex };
}

const inkFor = (ground: string, wanted: readonly string[]): string => {
  const own = wanted.find((hex) => contrastRatio(hex, ground) >= 4.5);
  if (own) return own;
  return contrastRatio("#000000", ground) >= contrastRatio("#ffffff", ground) ? "#000000" : "#ffffff";
};

function theme(id: ThemeId, colors: readonly string[], leads: { accent: string; highlight: string }, plain: boolean): Theme {
  const tones = colors.map((hex): Tone => ({ hex, own: hexToOklch(hex) })).sort((a, b) => a.own.l - b.own.l);
  const darkest = tones[0];
  const lightest = tones[tones.length - 1];
  const day = id === "light";
  // Greys take a trace of colour from the palette, so they belong to it.
  const tint = (day ? lightest : darkest).own.c > 0.012 ? (day ? lightest : darkest).own : (day ? darkest : lightest).own;
  const quiet = (l: number, c: number) => oklchToHex({ l, c: Math.min(tint.c, c), h: tint.h });

  const background = day ? (lightest.own.l > 0.94 && lightest.own.c < 0.035 ? lightest.hex : quiet(0.975, 0.012)) : darkest.own.l > 0.12 && darkest.own.l < 0.24 && darkest.own.c < 0.06 ? darkest.hex : quiet(0.185, 0.03);
  const surface = day ? "#ffffff" : quiet(hexToOklch(background).l + 0.055, 0.035);
  const grounds = [background, surface];
  // Falls back to black or white, which always works on grounds this light or dark.
  const on = (hex: string, target: number) => repair(hex, grounds, target)?.hex ?? (day ? "#000000" : "#ffffff");

  const text = day ? on(darkest.own.l < 0.36 ? darkest.hex : quiet(0.22, 0.04), 7) : on(lightest.own.l > 0.88 && lightest.own.c < 0.06 ? lightest.hex : quiet(0.95, 0.015), 7);
  // A palette without any colour leads with its strongest contrast.
  const lead = plain ? text : leads.accent;
  const accent = on(lead, 3);
  return {
    background,
    surface,
    border: day ? quiet(0.89, 0.02) : quiet(0.34, 0.035),
    outline: on(day ? quiet(0.66, 0.03) : quiet(0.55, 0.035), 3),
    text,
    muted: on(day ? quiet(0.52, 0.04) : quiet(0.74, 0.03), 4.5),
    accent,
    "on-accent": inkFor(accent, day ? [surface, text] : [background, text]),
    link: on(lead, 4.5),
    highlight: leads.highlight,
    "on-highlight": inkFor(leads.highlight, day ? [text, surface] : [background, text]),
    focus: on(lead, 3),
  };
}

export function makeThemes(colors: readonly string[], leads: Leads = {}): Themes {
  const suggested = suggestLeads(colors);
  const chosen = { accent: leads.accent ?? suggested.accent, highlight: leads.highlight ?? suggested.highlight };
  const plain = !leads.accent && hexToOklch(suggested.accent).c < 0.02;
  return { light: theme("light", colors, chosen, plain), dark: theme("dark", colors, chosen, plain) };
}

/** CSS variables for both themes: the dark one follows the device, and a class or attribute can force either. */
export function themesToCss(themes: Themes, print: (hex: string) => string): string {
  const lines = (id: ThemeId, indent: string) => ROLES.map((role) => `${indent}--${role}: ${print(themes[id][role])};`).join("\n");
  return `:root {
  color-scheme: light;
${lines("light", "  ")}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
${lines("dark", "    ")}
  }
}

:root[data-theme="dark"] {
  color-scheme: dark;
${lines("dark", "  ")}
}
`;
}
