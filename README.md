![PaletteLab: five colours from edge to edge, with the headline "This page is a palette" set across them](.github/screenshot.jpg)

# PaletteLab

Press Space until the colours are right, see which of them can be read on each other, and take them away as CSS, design tokens or swatch files. The site has no colours of its own: it wears the palette you are working on.

**[Open PaletteLab](https://palettelab.deadlymind.com)** or see [more free tools](https://deadlymind.com/en/loadout).

## What it does

- **Palettes of 2 to 10 colours** in seven harmonies: random, analogous, complementary, split-complementary, triadic, tetradic and monochrome. Lock what you like, drag the columns, add a colour between two others. A locked colour leads the harmony.
- **A mixer** for each colour in lightness, chroma and hue, with sliders that show where they lead, number fields, HEX, RGB, HSL and OKLCH, CSS colour names, and an eyedropper where the browser has one.
- **Contrast**: every colour as text on every other one, by WCAG 2. A pair that fails gets the nearest colour that passes, for the text and for the background, with a word about every other pair that this would break. One click takes it.
- **Colours from a picture**, with points that can be moved, **and from any text**: paste a style sheet, an SVG or a mail, and the colours in it are collected and counted.
- **Scales** with eleven steps from one colour, which keeps its exact value on the step that fits.
- **Interface colours**: twelve roles for a light and a dark theme. All 28 pairs that have to be readable are checked, and moved until they pass.
- **Colour vision**: the whole palette and the preview as people with protanopia, deuteranopia, tritanopia and achromatopsia see them, and the names of the colours that become hard to tell apart.
- **A preview** on a poster, a phone, a book cover and a chart, all for a made-up pool.
- **Files**: CSS variables, Tailwind CSS 4, SCSS, JSON, design tokens, Adobe swatches (`.ase`), GIMP palettes (`.gpl`), SVG and PNG. Swatch files, design tokens and library files can be opened again.
- **A library** with names, tags and search, which travels as one file, and a strip of the last twenty palettes.
- Undo and redo, links that carry the palette, a command palette, light and dark theme, the contrast themes of the system, offline use, 20 languages.

## Privacy

Everything is calculated in the browser. There is no server that could receive a picture or a palette, no account and no tracking. The palette in a link stands behind the `#`, a part of the address that browsers do not send. What is kept on the device, and how to delete it, is on the [privacy page](https://palettelab.deadlymind.com/privacy/).

## How it is built

A static site with Next.js, React and TypeScript, plain CSS, and no library for colours, controls or files.

- **The page wears the palette** (`src/lib/palette/paint.ts`). Every colour is a variable on `<html>`: up to ten columns, for each the palette's most readable colour, and the parts that the drawings use. A small script in the page sets them before the first paint, so a link never shows somebody else's colours first.
- **A headline across columns** (`src/styles/field.css`). The columns are one background with a hard edge between two colours. The headline has the same background in the inks, clipped to its letters, so a letter changes its colour exactly where the column ends, in every language and at every width. A new palette slides in because the edges are a registered custom property that CSS can animate.
- **Colour maths** (`src/lib/color`). Harmonies, scales and blends are calculated in OKLCH. What a screen cannot show is brought back by lowering the chroma, so that lightness and hue stay as they were.
- **Repair** (`repair.ts`) walks through lightness at a constant hue and takes the point with the smallest distance in OKLab that reaches the ratio. The interface roles (`roles.ts`) use the same search against several backgrounds at once.
- **Pictures** (`quantize.ts`): median cut, then k-means in OKLab, and a point in the picture for each colour that was found.
- **Swatch files** (`swatches.ts`) are read and written byte by byte, including groups, CMYK, Lab and grey values in Adobe files. Colours that were mixed for print are marked as estimates.
- **One palette for all pages** (`src/lib/palette/store.ts`). It lives outside of React with its history, its locks and the strip. Each tab goes on with its own palette, and all of them share the library.

## Working on it

Node.js 26 and npm 12.

```
npm ci
npm run dev      # http://localhost:3000
npm run check    # lint, types, unit tests and the static build
npm run e2e      # the journeys in a real browser, against the build in out/
```

`/generator/?tab=contrast#p=264653-2a9d8f-e9c46a-f4a261-e76f51` opens a palette with one of the tools: `image`, `text`, `scale`, `contrast`, `vision`, `preview`, `roles`, `library` or `export`.

| Folder | What is in it |
| --- | --- |
| `src/lib/color` | The engine: notations, harmony, contrast, repair, roles, pictures, files |
| `src/lib/palette` | The palette of the page, the library, links, opening files |
| `src/lib/bench` | What the tools of the generator remember and do |
| `src/components/bench` | The generator and its drawers |
| `src/components/home`, `art`, `field`, `site` | The home page, the drawings, the columns, header and footer |
| `src/kit` | What this app shares with the others: commands, messages, files in and out |
| `e2e` | Browser tests |

`npm run build` writes the site to `out/`; any static host can serve it. Set `NEXT_PUBLIC_SITE_URL` to its address when you build it yourself. On a push to `main`, GitHub Actions checks the project and publishes the site as a release, without any secrets.
