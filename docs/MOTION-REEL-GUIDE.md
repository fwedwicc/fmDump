# Motion reel guide

How to build a new motion reel for any dump, using the exact approach that `007` and `001`
already use. Follow it top to bottom and the new reel will scrub, loop, export to MP4 and
sound identical in structure to the existing ones.

---

## 0. Ground rules

1. **No comments in reel files.** `001` and every reel after it ship with zero comments —
   no block comments, no `//` lines, no `{/* ... */}` JSX comments. Name things well
   instead. (`007` predates this rule; do not copy its comments into a new reel.)
2. **Never edit the shared engine** to make one reel work. These files belong to every reel
   and stay untouched:
   - `src/components/motion/swarmPlan.js` — the build compiler and samplers
   - `src/components/motion/swarmAudio.js` — cue list and offline mixdown
   - `src/components/motion/easing.js` — shared curves
   - `src/components/motion/exportMp4.js` — rasteriser and muxer
   - `src/components/motion/SwarmCursor.jsx`, `SwarmOverlay.jsx`, `FrameChrome.jsx`,
     `Outro.jsx`, `SideBlur.jsx`, `MotionControls.jsx`, `MotionDock.jsx`
   - `src/pages/MotionUI.jsx` — the player page
   If a reel seems to need an engine change, retune the reel first.
3. **Never edit `src/components/dumps/<id>/`.** The reel consumes `UI00N` as-is and mirrors
   `Skeleton00N` into its own low-fidelity component.
4. A reel owns **the picture and the scene table** only. The clock, the controls and the
   export belong to the page. The reel is handed `t` and reports its timeline back up
   through `onTimeline`.

---

## 1. What a reel is

Four scenes on one clock, all sampled as pure functions of `t`:

| # | Scene | What happens |
|---|-------|--------------|
| 1 | Swarm rebuild | A crew of cursors builds the wireframe box by box, typing every label |
| 2 | Hi-fi reveal | The wireframe grows, holds, cross-fades to the finished UI, springs down |
| 3 | Montage tilt | A camera tilt and push-in, with progressive blur on both sides |
| 4 | Outro | A cut to the follow card, which springs in, holds, then leaves |

Scene 1 sizes itself to however long the build takes. Scenes 2-4 are fixed lengths.

Nothing in the picture reads wall-clock time. Everything is a function of `t`, which is
what makes the reel scrub, pause, loop and export frame-accurately.

---

## 2. Files per reel

Create a folder `src/components/motion/<NNN>/` with exactly four files:

```
src/components/motion/001/
  stage.js        the frame size and the dotted ground
  Lofi001.jsx     the wireframe, mirrored from dumps/001/Skeleton001.jsx
  Reel001.jsx     the scene table, the task list and all tuning constants
  index.js        re-exports
```

Then one edit to `src/data/motion.js` to register the reel.

No other file in the repository changes.

---

## 3. Step 1 — `stage.js`

Copy verbatim, swapping the export name. The frame is always 1080 x 1920 and the ground is
always the dotted zinc-100 canvas, so every reel exports at the same size and sits on the
same surface.

```js
const STAGE_W = 1080
const STAGE_H = 1920

const CANVAS_BG = '#F4F4F5'
const GRID_DOT = '#D7D7DC'
const GRID_SIZE = 46
const GRID_R = 2.1
const GRID_OFFSET_X = 12

const CANVAS_STYLE = {
  backgroundColor: CANVAS_BG,
  backgroundImage: `radial-gradient(circle, ${GRID_DOT} ${GRID_R}px, transparent ${GRID_R}px)`,
  backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
  backgroundPosition: `${GRID_OFFSET_X}px 0`,
}

export const Stage001 = { w: STAGE_W, h: STAGE_H, style: CANVAS_STYLE }
```

The page applies `style` to the stage div, which is also the node the MP4 rasteriser clones,
so the ground is in every exported frame without moving with the camera.

`index.js`:

```js
import Reel001 from './Reel001.jsx'
import Lofi001 from './Lofi001.jsx'
import { Stage001 } from './stage.js'

export { Reel001, Stage001, Lofi001 }
```

---

## 4. Step 2 — `Lofi00N.jsx`

Start from `src/components/dumps/<NNN>/Skeleton00N.jsx` and convert it. The skeleton is
already the wireframe; the conversion only adds build state.

### 4.1 Copy the two wrappers unchanged

Both components are identical in every reel. Copy them as-is:

```jsx
const FADE = { duration: 0.22, ease: 'easeOut' }

const Part = ({ k, revealed, className = '', style, children }) => {
  const on = revealed.has(k)
  const positioned = /(^|\s)(absolute|fixed|sticky|relative)(\s|$)/.test(className)
  return (
    <motion.div
      data-k={k}
      className={`${positioned ? '' : 'relative'} ${className}`}
      style={style}
      initial={false}
      animate={{ opacity: on ? 1 : 0 }}
      transition={FADE}
    >
      {children}
    </motion.div>
  )
}

const TextPart = ({ k, text, typed, typing, revealed, className = '', children }) => {
  const n = typed[k] || 0
  const on = revealed.has(k)
  const live = typing.has(k)
  return (
    <span data-k={k} className={`relative inline-block whitespace-pre ${className}`}>
      <span className='invisible'>{children || text}</span>
      {!on && n > 0 && (
        <span className='absolute left-0 top-0 whitespace-pre'>
          {text.slice(0, n)}
          {live && <span className='swarm-caret' />}
        </span>
      )}
      <motion.span
        className='absolute left-0 top-0 whitespace-pre'
        initial={false}
        animate={{ opacity: on ? 1 : 0 }}
        transition={FADE}
      >
        {children || text}
      </motion.span>
    </span>
  )
}
```

`Part` fades a box in once a cursor has finished it. `TextPart` renders the full string
invisibly to hold the box open — so layout never shifts and the measuring pass stays valid —
and draws the characters typed so far on top with a caret.

`whitespace-pre` belongs on the `TextPart` root, not only on the two absolute layers. The
invisible placeholder and the visible copies have to agree on how many lines they occupy;
see the wrap trap in §4.4 for what happens when they do not.

Inside the component, define the two shorthands and export memoized:

```jsx
const P = (k, className, children, style) => (
  <Part k={k} revealed={revealed} className={className} style={style}>{children}</Part>
)
const T = (k, text, className, children) => (
  <TextPart k={k} text={text} typed={typed} typing={typing} revealed={revealed} className={className}>
    {children}
  </TextPart>
)
```

```jsx
export default memo(Lofi001)
```

Props: `({ revealed, typed = {}, typing = new Set() })`.

### 4.2 Which nodes get a `data-k`

Same rule as the original Swarm: **a node with a border, fill, shadow or text is something a
cursor has to build.** Bare layout wrappers (flex rows, spacing divs) are skipped — they get
no key and no `Part`.

- Boxes, cards, chips, buttons, icon containers, dividers → `Part` (`rect` task)
- Icons → `P('iconName', 'leading-none', <SomeIcon className='...' />)` (`rect` task)
- Every visible string → `T('key', 'the text')` (`text` task)

A key may cover several DOM nodes; the measuring pass takes their union.

### 4.3 Fills and borders

The skeleton uses bare `border`. In the lofi, give every border a colour and fill anything
that must be opaque against the dotted ground:

- `border` → `border border-neutral-400`
- The outermost card/device gets `bg-white`
- Any box that sits over a non-white region also gets `bg-white`
- **The root never gets a fill** — the canvas must show through until a cursor has drawn
  something

### 4.4 Layout traps

These are the ways a lofi silently stops matching its UI. All of them are real cases hit
while building `001`.

**Line-height lives on the parent.** `TextPart` is an `inline-block`, so the line box it sits
in is set by the parent's font-size and line-height. If the skeleton had
`text-[11px] leading-none` on the element holding the raw text, put those classes on the
`Part`, not on the `TextPart`:

```jsx
<Part k='chipType' revealed={revealed} className='px-2 py-1.5 text-[11px] leading-none border border-neutral-400 rounded-lg font-medium bg-white'>
  {T('txtType', 'Full-time')}
</Part>
```

Putting `leading-none` on the inner span instead leaves the parent's strut at the inherited
line-height and the chip grows by 10px or more.

**Centred text needs an inline context.** A `TextPart` that becomes a flex item loses
`text-align`, because its absolutely positioned layers are pinned `left-0 top-0`. Keep the
skeleton's own span as the flex item and put the `TextPart` inside it:

```jsx
<span className='flex flex-col text-center pt-[5px]'>
  <span className='font-semibold text-[11px] leading-none'>{T('dateDay', '14')}</span>
  <span className='text-[9px] font-thin leading-none'>{T('dateDow', 'Mon')}</span>
</span>
```

**Every layer of a `TextPart` must wrap the same way.** An `inline-block` takes its baseline
from its *last* line box. The invisible placeholder sets the box size; the two visible layers
are pinned `left-0 top-0`. If the placeholder wraps and the visible copy does not, the box's
baseline drops to the placeholder's second line while the visible text stays on the first, and
the string renders a full line-height above where it belongs. In `001` this put
`7 days ago` ~14px above `Apple`:

```jsx
<span className='text-base font-medium'>
  {T('company', 'Apple')} <span className='text-[11px] font-thin'>{T('posted', '7 days ago')}</span>
</span>
```

`whitespace-pre` on the `TextPart` root fixes it for every layer at once, because
`white-space` inherits. Keep it there and never remove it.

This is the one trap the preview will not show you. The export rasterises each frame through
a `foreignObject` (§6.7, `exportMp4.js`), and the width a string resolves against there is not
always the width it had on screen — so a string that fits on one line in the player can wrap
in the MP4 and nowhere else. Any multi-word `T(...)` is exposed. Check the export, not just
the preview.

**A fixed-size `Part` has to be budgeted by hand.** `size-*` and `h-*` do not grow for their
contents; `overflow-hidden` then eats the padding instead of revealing the problem, so the box
looks cramped rather than broken. Add the children up before trusting it.

The trap in the arithmetic: an arbitrary `text-[9px]` sets *font-size only*. Line-height still
comes from the parent, so a 9px string occupies roughly 13.5px, not 9px. Only `leading-none`
(or `text-[9px]/none`) makes the line box equal the font size.

`001`'s date chip is `size-12`, 48px, and the first pass came to 46.5px — band
`py-[3.5px]` + 13.5 + 1px rule, then `pt-[5px]` + 11 + 9 — leaving 1.5px for the whole lower
half. Trimming the padding and the two type sizes brought it to about 41px and gave the
digits room:

```jsx
<Part k='monthBand' revealed={revealed} className='border-b border-neutral-400 w-full text-[9px] py-[3px] text-center'>
  {T('txtMonth', 'JAN')}
</Part>
<span className='flex flex-col text-center pt-[2.75px]'>
  <span className='font-semibold text-[10px] leading-none'>{T('dateDay', '14')}</span>
  <span className='text-[8px] font-thin leading-none'>{T('dateDow', 'Mon')}</span>
</span>
```

**`Part` renders a `div`, so `<button>` and `<span>` become divs.** `src/index.css` gives
`p`, `span` and `button` the Poppins face but not `div`. Any text that used to inherit
Poppins from a `button` must go through `T(...)` (which renders a `span`) or sit inside a
span, or it falls back to the system stack and the measured width is wrong.

**`Part` only skips its own `relative` when the class string already positions it.** The
regex checks for `absolute`, `fixed`, `sticky` or `relative`. Keep the skeleton's
`absolute`/`relative` classes exactly where they were.

**Repeated siblings must stay separate boxes.** A row that will be `dup`-ed needs its own
`Part` so it has a rect to duplicate from.

**A row whose only visual is a bottom rule is still a `rect`.** Wrap the whole row in a
`Part` carrying the `border-b` and make its contents `after` it. Do not try to isolate the
1px rule into its own absolutely positioned div — that changes the row height by 1px and
drifts the rest of the card.

### 4.5 Accept the skeleton's own size drift

The repo's skeletons add borders the finished UI does not have, so the lofi card is a few
pixels taller than the hi-fi card (`001`: 460.4 vs 448.9). That is inherent to the dump and
is not worth fixing. Pick `DEV_H` between the two (see §5) and the swap hides the difference
under the settle spring.

---

## 5. Step 3 — measure the device box

`DEV_W` / `DEV_H` define the box the lofi and the hi-fi both render into. Measure, do not
guess.

1. Register the reel (§7) with placeholder numbers and start the dev server.
2. Open `/view/<id>` and read the hi-fi root's height.
3. Open `/motion/<id>` and read the lofi root's height.

Run this in the console on each page, swapping the selector for the outermost element:

```js
const el = document.querySelector('[data-k="card"]')
const r = el.getBoundingClientRect()
JSON.stringify({ w: r.width, h: r.height })
```

On `/motion/<id>` divide by the stage scale first:

```js
const el = document.querySelector('[data-k="card"]')
let dev = el.parentElement
while (dev && !(dev.style && dev.style.width)) dev = dev.parentElement
const devR = dev.getBoundingClientRect()
const k = devR.width / devR.style.width.replace('px', '')
const r = el.getBoundingClientRect()
JSON.stringify({ k, cardW: r.width / k, cardH: r.height / k })
```

Then:

- `DEV_W` = the UI's fixed width (`w-sm` → 384, `w-[448px]` → 448)
- `DEV_H` = midpoint of the lofi height and the hi-fi height, rounded

### Scales

The device sits in a band `BAND_TOP = 400`, `BAND_H = 1190`, centred at `DEV_CY = 995`.
Aim for the device to occupy **70-78% of the 1080 frame width**, and keep the three scales
in the ratios the reels already use:

```
LOFI_SCALE = round(0.74 * 1080 / DEV_W, 2)
HIFI_SCALE = LOFI_SCALE * 0.966
BIG_SCALE  = LOFI_SCALE * 1.124
```

Check `DEV_H * BIG_SCALE` still fits inside 1190 and `DEV_W * BIG_SCALE` inside 1080.

Worked values:

| Reel | DEV_W | DEV_H | LOFI | HIFI | BIG |
|------|-------|-------|------|------|-----|
| 007  | 448   | 532   | 1.78 | 1.72 | 2.0 |
| 001  | 384   | 455   | 2.15 | 2.08 | 2.4 |

---

## 6. Step 4 — `Reel00N.jsx`

Copy `Reel001.jsx` wholesale, then change only the parts listed below. Everything else —
the measure pass, the plan compile, the scene table, the sampling, the audio hook, the
camera transform, the exit springs, the JSX tree — is reel-agnostic and stays byte-identical.

### 6.1 Imports to swap

```jsx
import Lofi001 from './Lofi001'
import { Stage001 } from './stage'
import { UI001 } from '../../dumps/001'
```

### 6.2 The task table

This is the reel. Every visible element gets one task, in the order the build should read.

| `type` | Tool | Required fields |
|--------|------|-----------------|
| `rect` | Crosshair down top-left, drag to bottom-right | `key` |
| `text` | Click (narrow) or drag a box (wide), swap to I-beam, type | `key`, `text` |
| `dup`  | Alt-drag a copy off a master | `key`, `from` |
| `line` | Pen tool, two anchors | `key` |

- `after: ['parentKey']` keeps a child behind its parent — the task waits for the parent's
  fill to land.
- `from: 'masterKey'` names the master a `dup` is pulled off; the dup implicitly waits for it.
- **`dup` requires the master and the target to be at different positions.** Two boxes that
  overlap exactly (a stacked highlight, say) must both be `rect`, or the alt-drag has zero
  length and reads as nothing happening.
- **`line` draws vertically only** — top-centre to bottom-centre of the rect. Use it for a
  vertical 1px rule. A horizontal rule is a `rect` (a 1px-tall drag reads as a clean
  left-to-right pull).
- A text box wider than 250 stage units is dragged out; narrower is clicked. That threshold
  lives in the engine; it is not per reel.

Group the table with blank lines by region of the UI, no headings:

```js
const TASKS = [
  { key: 'card', type: 'rect' },

  { key: 'appIcon', type: 'rect', after: ['card'] },
  { key: 'gloss', type: 'rect', after: ['appIcon'] },
  { key: 'iconApple', type: 'rect', after: ['appIcon'] },
  { key: 'dateChip', type: 'dup', from: 'appIcon' },

  { key: 'role', type: 'text', text: 'Senior Design Engineer', after: ['card'] },
  { key: 'chipType', type: 'rect', after: ['card'] },
  { key: 'txtType', type: 'text', text: 'Full-time', after: ['chipType'] },
  { key: 'chipMode', type: 'dup', from: 'chipType' },
]
```

Every `data-k` in the lofi must appear exactly once in `TASKS`, and every task key must
exist in the lofi. In dev the reel logs both mismatches:

```
[swarm] elements with no task: [...]
[swarm] tasks with no element: [...]
```

A clean run prints neither. Do not ship a reel that prints either.

### 6.3 Crew, tempo, parking spots

Size the crew so each cursor owns **roughly 7-10 tasks**:

```
crew = round(TASKS.length / 9)
```

`007`: 48 tasks, 5 cursors. `001`: 27 tasks, 4 cursors.

`HOME` is the list of off-frame parking spots, one per cursor — the crew size *is*
`HOME.length`. The name tag hangs 26px to the right of the tip and is about 128px wide, so a
left-hand spot has to clear roughly **-155** or the tag's trailing edge stays poking into
frame after the cursor has gone.

```js
const HOME = [
  [-240, 380],
  [1230, 620],
  [1210, 1700],
  [-250, 1560],
]
```

`IDLE_BOX` is where cursors drift with nothing to build. Set it just inside the device's
stage footprint:

```js
const IDLE_BOX = { x0: 170, x1: 920, y0: 560, y1: 1430 }
```

`tempo` is a single multiplier over the whole build; the original clamps it to 2.1-4.5.
Start at `2.4` with `seed: 11` and only move it to hit the length target below.

### 6.4 Length target

Scene 1 should land around **11-12s**, giving a total of **20-22s**. Read the total off the
player's own readout. If scene 1 is long, add a cursor before raising tempo — more cursors
keep individual moves calm, raising tempo makes every move hurried.

### 6.5 Constants that stay fixed across reels

Do not retune these unless the reel genuinely needs it. They are the house timing.

```js
const HIFI_LEN = 3
const MONTAGE_LEN = 3.38
const MONTAGE_SFX_LEAD = 0.156
const MONTAGE_PACE = 4.4
const OUTRO_DELAY = 0.12
const LEAD_IN = 0.5
const CHROME_AT = LEAD_IN + 0.25
const FOOTER_DAMP = 1.3
const EXIT_TAIL = 0.25
const OUTRO_HOLD = 1.1
const HIFI_GAP = 0.15
const GROW_CHIME_LEAD = 0.024
const GROW_DUR = 0.7
const BIG_HOLD = 0.3
const SETTLE_DUR = 0.68
const FADE_DELAY = 0.13
const FADE_DUR = 0.22
const BACK = 2.2
const SIDE_BLUR = 34
const MONTAGE_FAST_FROM = 0.29
const MONTAGE_FAST_TO = 0.64
const MONTAGE_SPEED = { open: 0.75, fast: 2.85, tail: 0.5 }
```

What they mean, briefly:

- `LEAD_IN` is a held empty frame before anything moves. The reel loops, and landing on an
  empty canvas for a beat is what separates one pass from the next. Scene 1 is sampled at
  `t - LEAD_IN`, so everything inside the plan slides with it.
- `MONTAGE_LEN` is where the cut lands; `MONTAGE_PACE` is the span the tilt's speed profile
  is scaled over. Keeping them separate lets the cut move without re-timing the camera.
- The montage is driven by a **speed** profile that is integrated into an easing curve, so
  velocity stays continuous. The table is normalised, so the tilt always finishes exactly at
  the end of the scene whatever the speeds are. Total travel is fixed, so a faster middle
  costs the ends.
- The reveal is grow → hold → settle, with the cross-fade firing *inside* the settle, so the
  hi-fi is what you see coming down and taking the bounce.
- At the end, the outro card, the header mark and both footer cards leave the way they came
  in, as the same `enter` value walked back to 0 on the spring. No component knows an exit
  exists.

### 6.6 The label

```jsx
<FrameChrome enter={chromeEnter} footerEnter={footerEnter} label='001 - APPLE CARD' />
```

Format is `NNN - UPPERCASE LABEL`, matching the `label` in `src/data/index.js`.

### 6.7 The hi-fi wrapper

Match the UI's own fixed width, and pin the text to one line:

```jsx
<div className='w-sm whitespace-nowrap'>
  <UI001 />
</div>
```

`whitespace-nowrap` is the hi-fi half of the wrap trap in §4.4 — the lofi is protected by
`whitespace-pre` on the `TextPart` root, the hi-fi has no such wrapper because it is the
dump's own markup. The export measures the subtree inside a `foreignObject`, flex items
there can resolve narrower than they do on screen, and a chip that fits in the player
shrinks and breaks its label across two lines in the MP4. `001` lost `Hybrid mode` this way.

`white-space` inherits, so the one class on the wrapper covers the whole UI. Put it here and
not in `src/components/dumps/` — the dump is the source of truth for the standalone page and
a reel never edits it.

This is safe because every string in a dump is a short single-line label. If a UI ever does
carry a real paragraph, scope the class to the chips instead of the whole subtree.

---

## 7. Step 5 — register the reel

`src/data/motion.js`, newest id order matching the gallery:

```js
import { Reel001, Stage001 } from '../components/motion/001'

export const MotionData = [
  {
    id: 'ui001',
    to: '/motion/ui001',
    title: '001',
    label: 'Apple card',
    exportName: 'Dump 001 (Motion).mp4',
    stage: Stage001,
    Reel: Reel001,
  },
]
```

`id` must match the dump's id in `src/data/index.js`. The route `/motion/:id` and the reel
picker in the dock pick it up with no further wiring.

---

## 8. Step 6 — verify

Run all of these before calling a reel done.

1. **Anchor/task parity.** Load `/motion/<id>` with the dev server and confirm the console
   prints no `[swarm]` warning.
2. **Node count.** `document.querySelectorAll('[data-k]').length` equals `TASKS.length`.
3. **Four scenes.** Press `1`-`4` to jump between scenes and screenshot each. Check:
   - scene 1: nothing appears without a cursor having put it there; no cursor tag clipped
     at the frame edge; text types with a caret
   - scene 2: the cross-fade lands with no visible jump in position or size
   - scene 3: the tilt stays inside the frame and the side blur reads
   - scene 4: the outro card is centred and the chrome leaves cleanly
4. **Length.** Total 20-22s.
5. **Loop.** Let it wrap once and confirm the frame is empty at the seam.
6. **Lint.** `npx eslint src/components/motion/<NNN>`. The only acceptable error is the
   pre-existing `'motion' is defined but never used`, which the flat config reports for
   every file using `motion.div` and which `007` reports too.
7. **Build.** `npx vite build` succeeds.
8. **Export.** Hit the download button in the dock and confirm the MP4 plays with audio.
9. **Export typography.** Scrub the MP4 through scenes 1 and 2 and compare it against the
   preview at the same moments. The export rasterises through a `foreignObject`, so text can
   wrap there and only there — a string one line-height out of place in the lofi, or a label
   broken over two lines in the hi-fi, are the two signatures. Read every multi-word string
   in both halves, not just the headline.

### Player shortcuts

| Key | Action |
|-----|--------|
| `space` | play / pause |
| `r` | restart |
| `1`-`9` | jump to scene |
| `←` / `→` | step 0.1s (shift: 1s) |
| `f` | toggle fit |
| `h` | clean mode, hides the site cursor |
| `m` | mute |

---

## 9. Sound

Sound is free — the reel does not author it. The build is already a flat list of timed
events, so `useSwarmAudio` compiles a cue list from the plan and the handful of beats the
reel passes it:

```jsx
const { cues } = useSwarmAudio({
  plan, t, playing, muted,
  until: swarmEnd,
  planAt: LEAD_IN,
  enabled: !exporting,
  chromeAt: CHROME_POP_AT,
  chromeOutAt: SCENES[3].from + EXIT_AT,
  hifiAt: settleAt + SETTLE_LAND,
  chimeAt: revealAt + GROW_CHIME_LEAD,
  montageAt: SCENES[2].from + MONTAGE_SFX_LEAD,
  outroAt: SCENES[3].from + OUTRO_DELAY + springLand() * SPRING_DUR,
})
```

| Bus | Fires on |
|-----|----------|
| `click` | every cursor mouse-down |
| `commit` | every element's fill landing |
| `accent` | every alt-dragged duplicate, and the finished wireframe |
| `chrome` | header mark and footer cards arriving, and leaving |
| `pop` | the device snapping down into the hi-fi |
| `exit` | one per cursor, as the swarm leaves |
| `outro` | the follow card springing in, with a typing bed under it |
| `chime` | the handover into the grow |
| `montage` | the camera starting its tilt |

Audio is silent during an export — that path steps the clock far faster than real time — and
the soundtrack is instead rendered in one offline pass off the same cue list, so the MP4
carries the mix that was tuned in the preview.

---

## 10. Troubleshooting

| Symptom | Cause |
|---------|-------|
| Reel collapses to ~9s and scene 1 is empty | The measuring pass read an unmounted tree. The lofi must stay mounted until `rects` exists; check the `(!rects \|\| hifi < 1)` guard survived the copy |
| `[swarm] tasks with no element` | A task key has no matching `data-k`, usually a typo or a `Part` that was dropped |
| `[swarm] elements with no task` | A `data-k` has no task — it would appear without a cursor building it |
| A duplicate reads as nothing happening | Master and target overlap exactly; make the target a `rect` |
| Text sits at the wrong size or the box jumps when it lands | `leading-*` / `text-*` on the `TextPart` instead of its parent |
| Centred text snaps left while typing | The `TextPart` became a flex item; wrap it in the skeleton's own span |
| Text renders in the wrong face | It inherited Poppins from a `button`/`span` that became a `div`; route it through `T(...)` |
| A string sits a line too high, in the MP4 only | Its `TextPart` placeholder wrapped while the visible layer did not; `whitespace-pre` is missing from the `TextPart` root |
| A hi-fi chip label breaks across two lines, in the MP4 only | The flex row resolved narrower inside the `foreignObject`; `whitespace-nowrap` is missing from the hi-fi wrapper (§6.7) |
| A fixed-size box looks cramped and its padding is gone | Its children overflow `size-*`/`h-*` and `overflow-hidden` clips them; an arbitrary `text-[Npx]` is ~1.5x N tall unless `leading-none` is on it |
| A cursor's name tag stays poking into frame | A `HOME` x is not clear of about -155 |
| The reel shrinks inside the frame | A transform was added to the reel's own root; the stage div is the rasteriser's clone root and cancels its transform there only |
| Export is silent | No AAC encoder in the browser; the console logs `[export] no AAC encoder` |

---

## 11. Checklist

```
[ ] src/components/motion/<NNN>/stage.js
[ ] src/components/motion/<NNN>/Lofi<NNN>.jsx    mirrored from Skeleton<NNN>
[ ] src/components/motion/<NNN>/Reel<NNN>.jsx    copied from Reel001, constants retuned
[ ] src/components/motion/<NNN>/index.js
[ ] src/data/motion.js                            registered
[ ] zero comments in all four files
[ ] no shared engine file touched
[ ] no dumps/ file touched
[ ] DEV_W / DEV_H measured, not guessed
[ ] every data-k has exactly one task, no console warnings
[ ] crew ~= tasks / 9, total length 20-22s
[ ] four scenes screenshotted and checked
[ ] every fixed-size Part budgeted: children fit, nothing clipped by overflow-hidden
[ ] eslint clean, vite build clean, MP4 exports with audio
[ ] whitespace-nowrap on the hi-fi wrapper, dumps/ untouched
[ ] MP4 text checked against the preview, no string a line out of place or wrapped
```
