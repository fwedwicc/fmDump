# Figma to HTML guide

How `src/components/dailyui/001` was translated from a Figma frame into plain HTML and
CSS, close enough that the two renders can be flipped between without anything moving.
Follow it top to bottom for a new frame and the result will be structured the same way.

The worked example throughout is **Frost**, file `FM UI Series`, node `1411:1332`,
frame 1640 × 1164, 69 squircles and 53 annotated Figma nodes.

---

## 0. Ground rules

1. **The Figma geometry is the specification.** Every number in the CSS comes from
   `get_design_context`, not from eyeballing a screenshot. If a column is 284.67px wide
   in Figma it is 284.67px wide in the CSS.
2. **No CSS `border`, anywhere.** Figma strokes are inside strokes. See §3.
3. **No layout framework, no utility classes, no build step.** Each folder is one
   `index.html`, one `styles.css`, one `squircle.js`, and an `assets/` directory.
   It must open from a static server with nothing installed.
4. **Assets are used exactly as exported.** Never redraw an SVG, never inline a path,
   never substitute an icon. Export from Figma into `assets/` and reference it.
5. **Keep the node ids.** Elements that correspond to a named Figma node carry
   `data-node-id="1411:2177"`. This is what makes a later diff against the design
   possible; without it, re-finding a box in a 1600-line stylesheet is guesswork.
6. **Copying the design is not the same as agreeing with it.** Figma exports some
   properties that are inert in Figma and destructive in CSS. §7 lists the ones found
   so far. When the export and the render disagree, the render wins.

---

## 1. Pull the design

Create a session once per file, then read the node. The session id is reused by every
later call for that file.

```
create_session      fileKey: doN4llgpq62coKpLJhNHne
                    description: what you are doing
get_design_context  nodeId: 1411:1332, depth: 1
                    clientFrameworks: html, clientLanguages: css
```

`get_design_context` returns React/Tailwind. It is not the deliverable — it is a
high-fidelity readout of geometry, fills, strokes, effects, and text properties, and it
should be read as a data dump. Translate it, do not transcribe it.

A frame this size returns ~100KB and will be persisted to a file rather than inlined.
Grep it rather than reading it end to end:

```bash
grep -o "shadow[^\\\\\"]*" <context>.json | sort -u
grep -o ".\{700\}To do.\{1600\}" <context>.json | sed 's/\\n/\n/g'
```

Request a screenshot with the first call and treat it as the visual target. It is never
an implementation asset.

### Reading the Tailwind back into values

| Tailwind in the export | What it means |
| --- | --- |
| `size-full`, `shrink-0`, `flex-[1_0_0]` | Figma fill / hug / fixed sizing |
| `rounded-[18px]` | corner radius; smoothing is **not** in the export, assume 100% |
| `shadow-[16px_24px_50px_0px_#00000047]` | x, y, blur, spread, colour — 8-digit hex is RGBA |
| `border border-[#373737] border-solid` | an **inside** stroke, not a CSS border |
| `overflow-clip` | Figma "clip content"; see §7 before copying it |
| `[text-box-trim:trim-both]` | Figma trims text to cap height; see §5 |
| `tracking-[-2%]` | letter-spacing as a percentage of font size |

`#00000047` is `rgba(0, 0, 0, 0.2784)` — `0x47 / 255`.

---

## 2. Structure the document

Absolute positioning for anything Figma positioned absolutely; flex for anything Figma
auto-laid-out. Do not convert one into the other. A frame-level element gets

```css
.window {
  position: absolute;
  left: 100px;
  top: 70px;
  width: 1440px;
  height: 1024px;
}
```

and an auto-layout row gets `display: flex; gap: 8px; padding: 4px`, with the same
numbers Figma reports. The shared primitives at the top of `styles.css` (`.row`, `.col`,
`.between`, `.center`, `.clip`, `.rel`, `.fill`, `.cover`, `.tb`, `.nowrap`) exist so
that these repeat without a new class per box.

Percentage insets are worth keeping where Figma used constraints rather than fixed
positions — the FM logo is five shapes at `inset: 2.23% 49.87% 96.22% 49.87%` and so on,
straight from the export.

---

## 3. Strokes, not borders

A Figma stroke paints *over* the shape and does not take layout space. A CSS `border`
pushes content inward, so the two cannot be mixed: adding a 1px border anywhere means
every padding inside it is now 1px wrong. The rule is absolute — `styles.css` contains
no `border` property at all.

Two replacements, depending on whether the shape is a squircle:

**Plain rounded rectangles** use an inset shadow:

```css
box-shadow: inset 0 0 0 1px #1f1e1b, 0 20px 36px 0 #00000008;
```

**Squircles** declare the stroke and let `squircle.js` draw it:

```css
.card {
  --bw: 1;
  --bc: #b0abab1f;
}
```

The three custom properties are registered so they do not inherit — otherwise every
nested squircle picks up its ancestor's stroke:

```css
@property --bw { syntax: '<number>'; inherits: false; initial-value: 0; }
@property --bc { syntax: '<color>';  inherits: false; initial-value: transparent; }
@property --sq { syntax: '<number>'; inherits: false; initial-value: 1; }
```

---

## 4. Squircles

### Why

Figma's corner smoothing slider does not produce a circular arc. At 100% smoothing the
corner is a superellipse: two cubic Bézier segments flanking a shortened arc. A CSS
`border-radius` corner is a quarter ellipse. Side by side at an 18px radius the
difference is small but reads immediately as "not the design" — the CSS corner turns
later and more abruptly.

`squircle.js` ports Figma's construction and applies it as a `clip-path`.

### How to use it

```html
<div class="card" data-sq></div>
```

That is the whole API. The element's computed `border-radius` is the corner radius, and
`--sq` (0..1, default 1) is the smoothing amount. Everything else is derived.

### The rules that make it correct

1. **The radius is read once and cached in `dataset.sqRadius`.** It has to be, because
   of rule 2.
2. **The element's `border-radius` is then set to `0`.** `overflow: hidden` clips
   children to the *border-radius*, not to the `clip-path`. Leave the radius in place
   and the children get rounded corners *inside* the squircle — a visible double corner.
3. **Pills and circles are left alone.** When the radius already exceeds half the short
   side, Figma's own smoothing budget (`maxSmoothing = budget / radius - 1`) drives
   smoothing to zero, so a squircle and a `border-radius: 100px` are the same shape.
   Marking them `data-sq` adds cost and changes nothing.
4. **The stroke is the same path, stroked at `2 × --bw`.** Half the stroke falls outside
   the shape and the element's own `clip-path` removes it, which leaves exactly `--bw`
   of stroke on the inside edge — the Figma behaviour, for free. The overlay is an
   absolutely positioned `<svg class="sq-stroke">` appended to the element, with
   `preserveAspectRatio="none"` and a `z-index` above the content.

   Two other constructions were tried and rejected: an even-odd filled ring (outer
   squircle with the inner punched out) and literal nested containers. Both work; the
   stroke is the least code and needs no special handling for the many semi-transparent
   fills in this design.
5. **`clip-path` is applied *after* `filter`.** A `drop-shadow()` declared on the same
   element that carries the squircle clip is clipped away by it and never appears. Put
   the filter on a wrapper and the squircle on an inner element:

   ```html
   <div class="window-shadow"><div data-sq></div></div>
   ```
   ```css
   .window-shadow       { filter: drop-shadow(16px 24px 50px rgba(0, 0, 0, 0.2784)); }
   .window-shadow > div { width: 100%; height: 100%; border-radius: 18px; }
   ```

   This is also the only way to get a shadow whose silhouette is the squircle rather
   than the rounded rectangle — `box-shadow` follows `border-radius` and ignores
   `clip-path` entirely.
6. **Re-run on every event that can change a box.** `DOMContentLoaded`, `load`,
   `resize`, and `document.fonts.ready`. The font one matters: text-sized boxes change
   width when the webfont lands, and a stale clip-path is a visibly wrong corner.
7. **Everything runs inside one `requestAnimationFrame`** so a resize does not thrash
   layout.

### The construction, for reference

For radius `r`, smoothing `s`, and a budget of half the short side:

```
p  = min((1 + s) · r, budget)              total corner footprint along the edge
s  = min(s, budget / r - 1)                Figma's clamp
arc        = 90° · (1 - s)                 what is left as a real arc
l          = sin(arc / 2) · r · √2         arc chord
α          = (90° - arc) / 2
p3p4       = r · tan(α / 2)
β          = 45° · s
c          = p3p4 · cos(β)
d          = c · tan(β)
b          = (p - l - c - d) / 3
a          = 2b
```

Each corner is then `c a 0 (a+b) 0 (a+b+c) d`, an `a r r 0 0 1 l l` arc, and a mirrored
cubic — four corners joined by straight lines. The implementation is ~60 lines in
`squircle.js`; the numbers above are the whole of it.

---

## 5. Text

- **Trim to cap height.** Figma text boxes are trimmed to cap height and the alphabetic
  baseline. The `.tb` class is `text-box: trim-both cap alphabetic`. Without it, every
  text node sits a fraction low inside its box and vertical gaps in auto-layout rows are
  all slightly wrong.
- **Pin `line-height` where layout depends on it.** `normal` is font-dependent. Where
  Figma's reported height comes from a line box, write the number.
- **`font-optical-sizing: none` for Inter.** Figma uses the static cut; the variable font
  otherwise applies optical sizing and the advance widths drift.
- **`font-variation-settings: 'wdth' 100` for Instrument Sans**, for the same reason.
- **`font-synthesis-weight: none`** on `body`, so a missing weight fails loudly instead
  of being faked at a wrong width.
- **Letter-spacing is absolute.** Figma's `-2%` at 20px is `-0.4px`.

---

## 6. Device-pixel alignment

A 1px line sitting on a half device pixel renders as two half-intensity rows — a grey
smear instead of a line — and lines that disagree about this read as sloppy even when
nobody can say why.

The frame is centred, so whatever is left over after centring decides where every edge
in the design lands, and a vertical scrollbar makes that leftover odd.
`snapFrameToDeviceGrid()` measures the frame and translates it back onto the grid:

```js
const offset = (v) => (Math.round(v * dpr) - v * dpr) / dpr
frame.style.transform = `translate(${offset(rect.left)}px, ${offset(rect.top)}px)`
```

This only fixes the global offset. Figma's own metrics are fractional in places
(284.67px columns, a 299.25px calendar, 35.25px date rows) so some edges stay off-grid
no matter what. They are off-grid in Figma's render too, and matching it means keeping
them.

---

## 7. Figma properties that must not be copied literally

These are the cases found so far where the export is faithful and the result is wrong.

**`overflow-clip` on a fixed-size box with padding.** Figma emits the padding it was
authored with even when the box has a fixed size, and Figma does not clip the overflow
the way CSS does. The count pills are the example:

```
24px pill, px-[8px] py-[7px]  →  8px content box
16px Geist digit             →  9.8px glyph
overflow: hidden             →  0.9px shaved off each side of the digit
```

The red notification dot was worse: a 16px dot with 8px horizontal padding leaves a
**0px** content box for a 6px glyph. The fix is to drop the padding and the clipping —
the box is a fixed size anyway, so the padding was never doing layout work — and centre
the glyph:

```css
.badge   { display: flex; align-items: center; justify-content: center; }
.badge p { font-size: 16px; line-height: 1; text-align: center; }
```

**`w-full` on a centred text node.** Figma's "fill container" on text inside a fixed box
becomes `width: 100%`, which is the content box, which is what causes the clipping
above. Let the text size itself and centre it with flex.

**`filter` on a clipped element.** Covered in §4 rule 5.

**Strokes as borders.** Covered in §3.

---

## 8. Verification

Measuring beats looking. The loop used on 001:

```bash
# serve the folder
npx serve src/components/dailyui/001
```

Then, in the browser, compare numbers rather than pixels. Symmetry checks catch the
centring bugs that a screenshot at 100% will not show:

```js
document.querySelectorAll('.badge').forEach(b => {
  const p = b.querySelector('p')
  const rb = b.getBoundingClientRect(), rp = p.getBoundingClientRect()
  console.log(p.textContent.trim(), {
    top:  +(rp.top  - rb.top ).toFixed(2), bot:   +(rb.bottom - rp.bottom).toFixed(2),
    left: +(rp.left - rb.left).toFixed(2), right: +(rb.right  - rp.right ).toFixed(2),
  })
})
```

Anything above ~0.05px of asymmetry is a real bug, not rounding. After the §7 fix every
badge reads symmetric to 0.02px.

Other checks worth running:

- `getComputedStyle(el).clipPath` — confirms `squircle.js` reached the element at all.
- Zoom into each corner of the frame. A grey hairline where the design has none is a
  leftover stroke; a hard edge where the design has a shadow is §4 rule 5.
- Compare against the Figma screenshot at the same scale, corner by corner, not whole
  frames at a time.

What is *not* expected to match: text advance widths drift by about a pixel on a few
labels, and emoji glyphs differ outright. Both come from the rasteriser rather than the
CSS, and chasing them means breaking something real.

---

## 9. Checklist for a new frame

- [ ] `create_session`, then `get_design_context` on the frame node; screenshot saved as
      the visual target
- [ ] Folder created with `index.html`, `styles.css`, `squircle.js` copied unchanged,
      `assets/` exported from Figma
- [ ] Frame size, background and glow placed; `data-node-id` on every named node
- [ ] Absolute vs flex matches Figma's positioning vs auto-layout, one for one
- [ ] No `border` property anywhere in the stylesheet
- [ ] Every rounded box either `data-sq` or deliberately left as a pill/circle
- [ ] Strokes expressed as `--bw`/`--bc` or inset shadows
- [ ] Shadows on squircles use the wrapper pattern
- [ ] `.tb` on every text node; fonts pinned per §5
- [ ] Padding on fixed-size boxes audited per §7
- [ ] Symmetry measured per §8, corners inspected at zoom
