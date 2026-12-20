# dailyui

Scratch area for translating Figma frames into plain HTML, as close to pixel-perfect
as the browser allows. Nothing here is imported by the React app — each folder is a
standalone static page.

## Layout

```
dailyui/
  001/
    index.html
    styles.css
    squircle.js
    assets/        exported straight from Figma (PNG + SVG), never hotlinked
```

## Viewing

Any static server works, e.g. from the repo root:

```
npx serve src/components/dailyui/001
```

Opening `index.html` over `file://` works too.

## Conventions

These came out of matching 001 against its Figma frame and are worth keeping:

- **No CSS `border`.** Figma strokes are inside strokes: they paint over the frame
  and do not push content inward. A CSS border does the opposite, so every stroke is
  either an `inset` box-shadow or, on squircles, an overlay path (see below). Widths
  and paddings can then be copied from Figma unchanged.
- **Corner smoothing.** `squircle.js` ports Figma's superellipse corner construction.
  Add `data-sq` to an element and it clips itself to a squircle built from its own
  `border-radius`, with smoothing from `--sq` (default `1`, Figma's slider at 100%).
  The element's `border-radius` is then zeroed, because `overflow: hidden` clips
  children to the radius and not to `clip-path` — a leftover radius rounds the
  corners back off inside the squircle. Shapes whose radius already exceeds half the
  short side (pills, circles) keep their plain `border-radius`; Figma's own budget
  drives smoothing to zero there, so it would change nothing.
- **Borders are strokes on the same path.** If a squircle sets `--bw` / `--bc`, the
  path is stroked at `2 * --bw` and the element's `clip-path` removes the outer half,
  leaving an exact inside stroke. Two other constructions work and were tried — a
  filled ring (outer squircle with the inner punched out, even-odd), and literal
  nested containers — but the stroke is the least code and needs no special handling
  for the many semi-transparent fills here.
- **Device-pixel alignment.** A 1px border straddling two device pixels renders as a
  grey smear, not a line, and borders that disagree about this read as sloppy. The
  frame is centred, so the leftover space after centring — which a scrollbar makes
  odd — decides where every edge lands; `snapFrameToDeviceGrid` nudges the frame back
  onto the grid. Edges that are still off-grid after that come from Figma's own
  fractional metrics (866/3 columns, 283.33px course cards) and should stay that way.
- **Text metrics.** Figma trims text boxes to cap height; that is `text-box: trim-both
  cap alphabetic`. Where the Figma layout height depends on a line box, pin
  `line-height` to the value Figma reports instead of relying on `normal`. For Inter,
  set `font-optical-sizing: none` so the variable font matches Figma's static cut.
- **Assets are used as exported.** SVGs keep their own intrinsic size and are stretched
  into the exact box Figma gives them (`preserveAspectRatio="none"`).

## 001 — Frost

Source: `FM UI Series`, node `1411:1332`. Frame is 1640 × 1164.
Every box was checked against Figma's reported geometry; positions and sizes agree
to well under a pixel. Remaining differences are text advance widths (~1px on a few
labels) and emoji glyphs, both of which come from the rasterizer rather than the CSS.
