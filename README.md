# PaletteLab

**Live site: [palettelab.deadlymind.com](https://palettelab.deadlymind.com)**

A free colour palette generator and contrast checker that runs entirely in the browser. There is no backend, database, authentication or paid API: palettes are generated, images are analysed and files are exported on the user's device.

## Two designs

Two designs of this app live at the same address: the classic one, which visitors see first, and the new one. The button in the header changes between them, and a cookie remembers the choice. This branch holds the classic design; the new one is in the branch [`new-design`](https://github.com/Deadlymind/palettelab/tree/new-design). `.github/workflows/publish.yml` builds both and publishes them together, and `src/design/` explains how the change works.

## Features

- **Palette generator**: full-height colour columns. Press <kbd>Space</kbd> (or the Generate button) for a new palette, lock the colours you want to keep, drag columns to reorder them (or use the arrow keys on the grip handle), and add or remove colours to keep between 2 and 10.
- **Harmony modes**: random, analogous, complementary, split-complementary, triadic, tetradic and monochrome. All colour maths runs in OKLCH, so lightness steps look even across hues, and results are gamut-mapped back to sRGB. A locked colour becomes the anchor of the harmony.
- **Colour editor**: a saturation/brightness area, a hue slider and HEX, RGB, HSL and OKLCH fields for every colour. The HEX field also accepts `rgb()`, `hsl()` and `oklch()` strings. Where the browser supports it, an eyedropper picks a colour from the screen.
- **Undo and redo**: every generation, edit, reorder, addition and removal (Ctrl+Z / Ctrl+Y, last 100 steps).
- **Palette from an image**: upload, drop or paste a picture. Dominant colours are found with median-cut quantisation and k-means refinement in OKLab, and each one gets a sample point you can drag (or nudge with the arrow keys).
- **Scale generator**: one base colour becomes a 50–950 tint and shade scale. The base keeps its exact value on the closest step.
- **Contrast checker**: WCAG 2 contrast ratio for a text and background pair, with AA and AAA results for normal and large text and for UI components, plus the closest text colour that would pass AA.
- **Contrast matrix**: the ratio and level for every pair of colours in the palette.
- **Colour-blindness simulation**: protanopia, deuteranopia, tritanopia and achromatopsia, as a view over the palette and as a side-by-side comparison that warns when two colours become hard to tell apart.
- **Preview**: the palette applied to a sample interface (navigation, cards, buttons, a bar chart and a donut chart) in a light or dark layout.
- **Export**: CSS custom properties, a Tailwind CSS v4 `@theme` block, SCSS variables and JSON, each in HEX, RGB, HSL or OKLCH; an SVG swatch sheet and a PNG image. Copy to the clipboard or download.
- **Share and save**: the current palette is always in the URL fragment (`/generator/#p=1f2a44-5b4fe9-ff6b5a`), so the address bar is a share link that never reaches a server. Saved palettes are kept in `localStorage`.
- **Pages and SEO**: landing page, FAQ (with FAQPage JSON-LD), privacy policy, light and dark mode, Open Graph image, `sitemap.xml`, `robots.txt` and a web manifest.

## Tech stack

Next.js 16 (App Router, static export) · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · Lucide icons · next-themes · Sonner

There are no colour libraries: conversion, gamut mapping, contrast, quantisation and simulation are small pure functions in `src/lib/color`.

## Getting started

Requirements: Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Try http://localhost:3000/generator/#p=264653-2a9d8f-e9c46a-f4a261-e76f51 to open a specific palette, or http://localhost:3000/generator/?tab=contrast to go straight to the contrast checker.

### Scripts

| Script              | What it does                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `npm run dev`       | Starts the development server                                        |
| `npm run build`     | Builds the static site into `out/`, then runs `scripts/fix-export.mjs` |
| `npm start`         | Serves `out/` locally (runs `npx serve`)                             |
| `npm run lint`      | Runs ESLint                                                          |
| `npm run typecheck` | Generates route types and runs `tsc --noEmit`                        |
| `npm run check`     | Runs lint, type check and build together                             |

## Configuration

| Variable               | Purpose                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL` | Your production URL, for example `https://palettelab.example.com`. Used for canonical URLs, Open Graph, the sitemap and robots.txt. Defaults to `http://localhost:3000`. **Set it at build time.** |

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.com npm run build
```

On Windows PowerShell:

```powershell
$env:NEXT_PUBLIC_SITE_URL="https://your-domain.com"; npm run build
```

## Deployment

`next.config.ts` sets `output: "export"`, so `npm run build` produces a fully static site in `out/` that any static host can serve. The site uses trailing slashes (`/generator/` maps to `/generator/index.html`), so no rewrites are needed.

Next.js 16.5 writes the per-page prefetch files of a static export with Windows path separators when the build runs on Windows, so the browser gets a 404 for them and client-side navigation can land on an empty page. `scripts/fix-export.mjs` runs automatically after `npm run build` (npm `postbuild`) and renames those files to the names the browser requests. It does nothing on macOS and Linux, where the export is already correct.

### Vercel

1. Import the repository in Vercel. The Next.js preset is detected automatically.
2. Add the `NEXT_PUBLIC_SITE_URL` environment variable.
3. Deploy. Vercel serves the static export.

### Netlify

- Build command: `npm run build`
- Publish directory: `out`
- Environment variable: `NEXT_PUBLIC_SITE_URL`

### Cloudflare Pages

- Framework preset: None
- Build command: `npm run build`
- Build output directory: `out`
- Environment variables: `NEXT_PUBLIC_SITE_URL`, and `NODE_VERSION=20` if needed

### GitHub Pages

Deploy the `out/` folder, for example with the `actions/upload-pages-artifact` and `actions/deploy-pages` actions after running `npm ci && npm run build`. Add an empty `out/.nojekyll` file so the `_next` folder is served.

The site expects to be served from the root of a domain (a custom domain or a `username.github.io` repository). To serve it from a project subpath such as `/palettelab`, add `basePath: "/palettelab"` to `next.config.ts`, include the subpath in `NEXT_PUBLIC_SITE_URL`, and update the absolute asset paths in `src/app/manifest.ts` and the sitemap link in `src/components/site/site-footer.tsx`.

### Any other static host (S3, nginx, Apache, …)

Upload the contents of `out/`. Serve `404.html` for unknown paths. For nginx:

```nginx
location / {
  try_files $uri $uri/ $uri.html =404;
}
error_page 404 /404.html;
```

## Project structure

```
src/
  app/
    (marketing)/          Landing page, FAQ and privacy (shared header and footer)
    generator/            The tool
    layout.tsx            Root layout, metadata, fonts, theme and toasts
    sitemap.ts, robots.ts, manifest.ts, icon.svg
  components/
    lab/                  The tool: shell, columns, colour picker, panels, export, saved palettes
    landing/              Landing page demo palette
    site/                 Header, footer, logo, theme toggle
    ui/                   shadcn/ui components
  lib/
    color/
      convert.ts          HEX, RGB, HSL, HSV, OKLab and OKLCH conversion, gamut mapping, parsing
      contrast.ts         WCAG relative luminance, contrast ratio and levels
      harmony.ts          Palette generation for each harmony mode
      scale.ts            50–950 scale generation
      cvd.ts              Colour vision deficiency simulation
      quantize.ts         Image colour extraction (median cut and k-means)
      names.ts            Descriptive colour names
      export.ts           CSS, Tailwind, SCSS, JSON, SVG and PNG output
    share.ts              Palette encoding in the URL fragment
    storage.ts            Saved palettes in localStorage
public/og.png             Open Graph image
scripts/
  fix-export.mjs          Post-build fix for static exports built on Windows
```

Palette state is an immutable list of `{ id, hex }` swatches held in a reducer, so undo and redo are snapshots. Edits that arrive in quick succession (dragging in the colour picker, dragging a column) collapse into one undo step.

## How the numbers are calculated

- **Contrast** follows WCAG 2: relative luminance from linearised sRGB, ratio `(L1 + 0.05) / (L2 + 0.05)`. Black on white is 21:1 and `#767676` on white is 4.54:1. Displayed ratios are truncated, not rounded, so a pair just under a threshold is never shown as passing.
- **OKLCH** uses Björn Ottosson's OKLab matrices. Colours outside sRGB are brought back in by reducing chroma while keeping lightness and hue.
- **Colour-blindness simulation** uses the full-severity matrices from Machado, Oliveira and Fernandes (2009) on linear RGB, and luminance for achromatopsia. It is an approximation, not a medical tool.

## Privacy

Nothing a user creates or opens is sent anywhere. The app is static HTML, CSS and JavaScript. Images are read with the browser File API and drawn on an in-memory canvas, and exports are generated as local downloads. The shared palette lives in the URL fragment, which browsers do not send to servers. Three things are saved in `localStorage`: the theme preference, the palette last worked on, and palettes the user chooses to save.

## Limitations

- Colours are limited to the sRGB gamut. Wide-gamut (Display P3) colours are mapped to the nearest sRGB colour.
- Contrast is WCAG 2 only. APCA, the method proposed for WCAG 3, is not included.
- Image extraction samples a downscaled copy of the picture (420 px on its longest side), which is plenty for dominant colours but can miss very small details.
- Copying a PNG to the clipboard depends on the browser's support for image clipboard writes. Downloading always works.
- Saved palettes live in one browser on one device. Clearing site data removes them.
