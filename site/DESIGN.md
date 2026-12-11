# Design: Cloud Benchmark Lab results page, sky lanes

**Identity in one line:** an airfield page: a control-tower bar with taxiway-sign links, one smooth sky behind
the page head that lands on a full-width runway, one lane colour per provider, cockpit-display type, every
target card headed by a numbered runway strip, and an airfield-edge footer with edge lights.

The page keeps the Reader shell for structure (`reader-shell.css` stays a byte-identical copy, see
`READER.md`); `site.css` overrides its tokens and holds the theme.

## Type

- **B612** (400/700): all words. Airbus's typeface for cockpit displays, made to stay legible on screens.
- **B612 Mono** (400/700): numbers (result values, the comparison table), the eyebrow, the status line,
  metric names in the legend and the "Not measured yet" sign.

Both are self-hosted Latin subsets in `fonts/` (OFL, see `fonts/LICENSE.txt` and `fonts/OFL.txt`); the page makes
no font request to a third party. The page is English only.

## Palette (light / dark)

| Token | Light | Dark | Contrast |
|---|---|---|---|
| sky gradient (head) | `#a9d3f2` → `#cfe6f7` → `#e9f3fb` | `#03080f` → `#0a1a2e` → `#10243c` | — |
| head lede / eyebrow on the sky | `#34485c` / `#0a4a85` | `#b4c4d4` / `#7cc4ff` | 6.0 / 5.7 at the darkest light sky; 8.8 / 10.7 dark |
| tower bar and footer | `#1b1f24`, text `#f2f5f8`, muted `#b9c3cd`, signs `#ffd23f` | `#05080c`, same text | 15.1, 9.3, 11.5 light; 11.2, 13.9 dark |
| `--rs-bg` / `--rs-surface` | `#f3f8fc` / `#ffffff` | `#0b1624` / `#13243a` | — |
| `--rs-fg` | `#0f2235` | `#e8f0f8` | 16.2 / 13.6 on the surface, 13.0 / 15.8 on the top band |
| `--rs-muted` | `#45586c` | `#a3b4c6` | 7.3 / 7.4 surface, 5.9 / 8.6 top band |
| `--rs-accent` (links, button) | `#0b5394` | `#7cc4ff` | 7.8 / 8.4 surface; button text 7.8 / 9.7 |
| lane: Railway | `#c2410c` | `#fb923c` | 5.2 / 6.9 on the surface |
| lane: Render | `#0f766e` | `#2dd4bf` | 5.5 / 8.4 |
| lane: Fly.io | `#be185d` | `#f472b6` | 6.0 / 5.9 |
| lane: Cloud Run | `#4d7c0f` | `#a3e635` | 5.0 / 10.4 |
| errors (`--cb-bad`) | `#b3261e` | `#ff8a80` | 6.5 / 6.9 |
| field edges | `#6b7f94` | `#6f86a0` | 4.1 / 4.2 (UI needs 3:1) |

Lane colours are picked for the page, not taken from the providers' brands. "Not measured yet" is a
taxiway-style sign, `#ffd23f` on `#1b1f24` (12.4:1) in both themes.

## Signature

Round 2 (2026-12-11): the reviewer saw the old three sky bands stop in the middle of the lede, which looked like
a broken background, and the header and footer were the shared ones. Now:

- **Header:** a tarmac control-tower bar in both themes, a runway mark (two converging edge lines and a yellow
  centre line, drawn in SVG) before the name, the tagline in mono caps, and the nav links as yellow taxiway
  signs with an arrow. A dashed yellow taxiway line runs along its foot.
- **Page head:** one smooth sky gradient covers the eyebrow, title and lede edge to edge (painted with a
  `border-image` outset, so no extra markup and no sideways scroll), and ends on a full-width runway strip with
  a dashed centre line.
- **Section titles** carry a small black-and-yellow direction sign.
- **Footer:** the airfield edge: tarmac, a row of yellow edge lights along the top, and the four links as
  outlined taxiway signs.


Each target card starts with a runway strip, its order on the page painted at the far end (01, 02, ...): tarmac, white threshold bars at the left, a dashed centre line,
and an edge line in the provider's lane colour. The same colour marks the provider's dot by its name and its
column in the comparison table (`data-lane` on the card and the table header, set in `app.js`).

## Floor

Text >= 12px, controls >= 44px, 3px focus ring from the shell, forced-colors rules, no motion, no
horizontal scroll at 320px.
