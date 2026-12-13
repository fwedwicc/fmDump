import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { TbSmartHome, TbPlayerPlayFilled, TbPlayerPauseFilled, TbRefresh, TbDownload, TbX, TbVolume, TbVolumeOff } from "react-icons/tb"
import Lofi007 from '../components/motion/Lofi007'
import SwarmCursor from '../components/motion/SwarmCursor'
import SwarmOverlay from '../components/motion/SwarmOverlay'
import FrameChrome from '../components/motion/FrameChrome'
import Outro from '../components/motion/Outro'
import { buildSwarmPlan, sampleCursor, sampleText } from '../components/motion/swarmPlan'
import { useSwarmAudio, renderCueTrack } from '../components/motion/swarmAudio'
import { UI007 } from '../components/dumps/007'
import { exportMp4, downloadBlob } from '../components/motion/exportMp4'

/* ------------------------------------------------------------------
   Motion mockup — 007
   A 1080 x 1920 storyboard for the reel. Four scenes, one clock:
     1. SWARM    lofi wireframe rebuilt by 3 cursors (all "fwedwicc")
     2. HIFI     wireframe cross-fades into the finished UI
     3. MONTAGE  camera tilt with gradual blur on both sides
     4. OUTRO    follow card

   Scene 1 runs on the swarm engine in components/motion/swarmPlan.js: the
   wireframe is measured on mount, a build is compiled from those real rects,
   and every cursor and box is then sampled from `t`. So the whole reel scrubs,
   pauses and loops frame-accurately for screen capture.
------------------------------------------------------------------ */

const STAGE_W = 1080
const STAGE_H = 1920

/* Single ground for the whole frame — zinc-100, same as the site body
   background on /view/ui007 — dotted like a design canvas. The grid is painted
   on the stage itself and does not move with the camera: it is the surface the
   device sits on, not part of the shot. */
const CANVAS_BG = '#F4F4F5'
const GRID_DOT = '#D7D7DC'
const GRID_SIZE = 46
const GRID_R = 2.1
// Nudges the whole dot pattern right, so the first column is not flush to the
// frame edge. Vertical stays on 0.
const GRID_OFFSET_X = 12
/* Progressive side blur for the montage.

   Masking ONE blurred copy only changes its opacity — the blur radius stays
   flat across the band, so it reads as a fading ghost rather than as blur
   that strengthens toward the edge. A real gradient needs a stack: each layer
   is blurrier than the last AND confined closer to the frame edge, drawn
   mildest first. At the extreme edge the blurriest layer is opaque and wins;
   moving inward it falls away to reveal the gentler ones, then the sharp
   original. "reach" is how far toward the centre that layer survives, in %. */
const SIDE_BLUR = 34 // px, the strength at the extreme edge
const SIDE_LAYERS = [
  { blur: 0.3, reach: 38 },
  { blur: 0.62, reach: 26 },
  { blur: 1, reach: 15 },
]
const sideMask = (reach) =>
  `linear-gradient(to right, #000 0%, transparent ${reach}%, transparent ${100 - reach}%, #000 100%)`
const CANVAS_STYLE = {
  backgroundColor: CANVAS_BG,
  backgroundImage: `radial-gradient(circle, ${GRID_DOT} ${GRID_R}px, transparent ${GRID_R}px)`,
  backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
  backgroundPosition: `${GRID_OFFSET_X}px 0`,
}

// Vertical band the device is centred in. No longer painted — it matches the
// ground, so filling it would just mask the grid behind a solid rectangle.
const BAND_TOP = 400
const BAND_H = 1190

// Device box in its own coordinate space, and where it lands on stage
const DEV_W = 448
const DEV_H = 532
const DEV_CX = STAGE_W / 2
const DEV_CY = BAND_TOP + BAND_H / 2
const LOFI_SCALE = 1.78
const HIFI_SCALE = 1.72

const CURSOR_COLOR = '#101012'
const CURSOR_LABEL = 'fwedwicc'

/* Parking spots off-frame: the swarm flies in from here and leaves the same
   way. One per cursor — the crew size is however many spots are listed.

   The name tag hangs 26px to the RIGHT of the cursor tip and is ~128px wide,
   so a left-hand spot has to clear roughly -155 or the tag's trailing edge
   stays poking into frame after the cursor has gone. */
const HOME = [
  [-240, 320],
  [1230, 560],
  [1210, 1760],
  [-250, 1520],
  [540, -140],
]

// Where cursors drift when they have nothing to build
const IDLE_BOX = { x0: 170, x1: 920, y0: 520, y1: 1460 }

/* Build order — every visible box, icon and label in the wireframe, the way
   the original gives every snapshotted node its own task. Nothing appears
   without a cursor having put it there.
     rect = crosshair-dragged box      text = clicked/dragged, then typed
     dup  = alt-dragged off a master   line = pen tool
   `after` keeps a child behind its parent; `from` names the master. */
const TASKS = [
  // shell
  { key: 'foldL', type: 'rect' },
  { key: 'foldR', type: 'dup', from: 'foldL' },
  { key: 'shell', type: 'rect' },
  { key: 'screen', type: 'rect', after: ['shell'] },
  { key: 'hero', type: 'rect', after: ['screen'] },

  // status bar
  { key: 'status', type: 'rect', after: ['screen'] },
  { key: 'time', type: 'text', text: '14:19', after: ['status'] },
  { key: 'sigWifi', type: 'rect', after: ['status'] },
  { key: 'sigCell', type: 'rect', after: ['status'] },
  { key: 'sigBatt', type: 'rect', after: ['status'] },

  // header
  { key: 'logo', type: 'text', text: 'planto', after: ['screen'] },
  { key: 'iconBell', type: 'rect', after: ['screen'] },
  { key: 'iconSettings', type: 'rect', after: ['screen'] },

  // chips
  { key: 'chipFred', type: 'rect', after: ['screen'] },
  { key: 'txtFred', type: 'text', text: 'Fred', after: ['chipFred'] },
  { key: 'iconPencil', type: 'rect', after: ['chipFred'] },
  { key: 'chipHeart', type: 'rect', after: ['screen'] },
  { key: 'iconHeart', type: 'rect', after: ['chipHeart'] },
  { key: 'txt82', type: 'text', text: '82%', after: ['chipHeart'] },
  { key: 'collapse', type: 'rect', after: ['screen'] },
  { key: 'iconCollapse', type: 'rect', after: ['collapse'] },

  // condition card
  { key: 'card', type: 'rect', after: ['screen'] },
  { key: 'txtCondition', type: 'text', text: 'Condition', after: ['card'] },
  { key: 'iconChevron', type: 'rect', after: ['card'] },
  { key: 'rowWater', type: 'rect', after: ['card'] },
  { key: 'dotWater', type: 'rect', after: ['rowWater'] },
  { key: 'labWater', type: 'text', text: 'Water', after: ['rowWater'] },
  { key: 'valWater', type: 'text', text: '90%', after: ['rowWater'] },
  // repeated siblings: duplicate the master row, then retype its labels
  { key: 'rowLight', type: 'dup', from: 'rowWater' },
  { key: 'dotLight', type: 'rect', after: ['rowLight'] },
  { key: 'labLight', type: 'text', text: 'Light', after: ['rowLight'] },
  { key: 'valLight', type: 'text', text: '30%', after: ['rowLight'] },
  { key: 'rowTemp', type: 'dup', from: 'rowWater' },
  { key: 'dotTemp', type: 'rect', after: ['rowTemp'] },
  { key: 'labTemp', type: 'text', text: 'Temperture', after: ['rowTemp'] },
  { key: 'valTemp', type: 'text', text: '24°', after: ['rowTemp'] },

  // nav pill
  { key: 'navPill', type: 'rect', after: ['screen'] },
  { key: 'pillHome', type: 'rect', after: ['navPill'] },
  { key: 'txtHome', type: 'text', text: 'Home', after: ['pillHome'] },
  { key: 'txtCommunity', type: 'text', text: 'Community', after: ['navPill'] },

  // system bar
  { key: 'navbar', type: 'rect', after: ['screen'] },
  { key: 'navGrid', type: 'rect', after: ['navbar'] },
  { key: 'navMenu', type: 'rect', after: ['navbar'] },
  { key: 'navSquare', type: 'dup', from: 'navMenu' },
  { key: 'navBack', type: 'dup', from: 'navMenu' },

  { key: 'seam', type: 'line', after: ['screen'] },
]

const SCENE_NAMES = ['Swarm rebuild', 'Hi-fi reveal', 'Montage tilt', 'Outro']

// Lengths of scenes 2-4. Scene 1 sizes itself to however long the build takes.
const HIFI_LEN = 3
/* MONTAGE_LEN is where the cut lands; MONTAGE_PACE is the span the tilt's
   speed profile is scaled over. Keeping them separate means the cut can move
   without re-timing the tilt — shortening the scene alone would compress the
   whole curve and speed the camera up. The slow tail is simply cut short. */
const MONTAGE_LEN = 3.38
// The camera's own sound, placed by ear just into the tilt
const MONTAGE_SFX_LEAD = 0.156
const MONTAGE_PACE = 4.4
const OUTRO_DELAY = 0.12 // empty beat between the cut and the outro easing in

/* Spring taken verbatim from the Figma frame's keyframe tracks (node 1373:525).
   Its segment there runs from 31.01% to 99.98% of a 2s loop, i.e. 1.38s.

   `damp` 1 is the file's own curve (9.5% overshoot); higher settles with less
   bounce. The phase term tracks the decay so the curve always starts at 0 with
   zero velocity, which is how Figma's own coefficients are related. It
   overshoots past 1, so anything clamped (opacity) is clamped by the consumer. */
const figmaSpring = (x, damp = 1) => {
  const d = 7.4674 * damp
  const w = 9.9565
  return 1 - Math.exp(-x * d) * (Math.cos(x * w) + (d / w) * Math.sin(x * w))
}
const SPRING_DUR = 1.38
// When the header mark and footer slide in from off-frame
/* A held frame before anything moves. The reel loops, and landing on a still
   empty canvas for a beat is what separates one pass from the next — without
   it the swarm flies back in on the frame the outro finishes clearing.

   Scene 1 is the only scene that sees it: the build is sampled at `t` minus
   this, so every cursor, box and cue inside the plan slides along with it,
   and the scenes after it follow from scene 1's length. */
const LEAD_IN = 0.5
const CHROME_AT = LEAD_IN + 0.25
// The footer cards travel furthest, so the file's full bounce reads as a kick
// on them — 1.3 roughly halves the overshoot to ~4.7%.
const FOOTER_DAMP = 1.3

/* Where an overshooting ease first reaches its target. Both the Figma spring
   and the settle's easeOutBack cross 1 long before they stop moving, and that
   crossing — not the end of the duration — is the frame a piece visually
   lands on. Scanned rather than solved, so either curve can be retuned
   without re-deriving anything. */
const firstLand = (ease) => {
  for (let u = 0; u <= 1; u += 0.002) if (ease(u) >= 1) return u
  return 1
}
const springLand = (damp = 1) => firstLand((u) => figmaSpring(u, damp))
/* The chrome's three pieces arrive within ~20ms of each other and read as one
   gesture, so the entrance sound takes the earliest of them. */
const CHROME_POP_AT = CHROME_AT + Math.min(springLand(), springLand(FOOTER_DAMP)) * SPRING_DUR

/* The frame clears before the loop wraps: the outro card, the header mark and
   both footer cards leave together, back out the way each came in, on the
   same curve and the same 1.38s.

   At the spring's own rate, so a piece takes the same ~0.31s to leave that it
   took to arrive. The scene does not wait out the remaining 1.07s of settle,
   though: that part of an arrival is the piece bouncing into place, and on a
   departure it happens off-frame, where it is just empty canvas before the
   loop wraps. So the scene ends a beat after the last piece clears.

   EXIT_TAIL has a ceiling. The spring overshoots past off-frame and comes
   back, and past about 0.45s it dips far enough to put a piece back in shot —
   so the tail stays well under that. */
const EXIT_LAND = Math.max(springLand(), springLand(FOOTER_DAMP)) * SPRING_DUR
const EXIT_TAIL = 0.25 // empty beat before the loop wraps
const OUTRO_HOLD = 1.1 // how long the card sits at rest before it leaves
const EXIT_AT = OUTRO_DELAY + SPRING_DUR + OUTRO_HOLD // into scene 4
const OUTRO_LEN = EXIT_AT + EXIT_LAND + EXIT_TAIL

/* Scene 1 hands over the moment the last cursor clears the frame — just enough
   of a gap to read as a beat, not a wait. */
const HIFI_GAP = 0.15

/* The reveal runs as:
     1. GROW   the wireframe eases up to BIG_SCALE — slow, fast, slow
     2. HOLD   it sits there for a beat
     3. SETTLE it springs back down to its resting size
     4. FADE   the cross-fade fires inside the settle, so the hi-fi is what
               you see coming down to default and taking the bounce
   FADE_DELAY is measured from the start of the settle, not the grow. Holding
   the device still at BIG_SCALE while it faded read as a dead frame, which is
   why the swap now happens mid-shrink. */
/* The chime that carries the handover — build finished, device starting to
   grow — placed by ear just into the grow rather than on its first frame. */
const GROW_CHIME_LEAD = 0.024
const GROW_DUR = 0.7
const BIG_HOLD = 0.3 // beat to sit at BIG_SCALE before coming back down
const SETTLE_DUR = 0.68
const FADE_DELAY = 0.13
const FADE_DUR = 0.22
const BIG_SCALE = 2.0
// Overshoot on the settle. Higher bounces harder; 0 lands flat.
const BACK = 2.2
const easeOutBack = (x) => 1 + (BACK + 1) * Math.pow(x - 1, 3) + BACK * Math.pow(x - 1, 2)
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3)
/* Into the settle, the frame the device first reaches its resting size. The
   cross-fade has fired just before it (FADE_DELAY), so this one instant is
   the snap down and the swap to hi-fi together — which is where the reveal's
   pop goes. */
const SETTLE_LAND = firstLand(easeOutBack) * SETTLE_DUR

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const mix = (a, b, p) => a + (b - a) * p
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/* Montage pacing. A single ease across the whole tilt gave one undifferentiated
   drift, so the camera is driven by a SPEED profile instead: a slow open, a
   push through the middle, then a slow tail. Positions in 0-1 of the scene.

   Written as speed and integrated (rather than as an easing curve) so velocity
   stays continuous — blending easing curves end to end would visibly stall at
   each join. The speeds are relative: the table is normalised, so the tilt
   always finishes exactly at the end of the scene whatever these are set to.
   Note the total travel is fixed, so a faster middle necessarily costs the
   ends — that is why the tail is the slowest of the three. */
const MONTAGE_FAST_FROM = 0.29
const MONTAGE_FAST_TO = 0.64
const MONTAGE_SPEED = { open: 0.75, fast: 2.85, tail: 0.5 }

const montageSpeed = (p) => {
  const v =
    MONTAGE_SPEED.open +
    (MONTAGE_SPEED.fast - MONTAGE_SPEED.open) * smoothstep(MONTAGE_FAST_FROM - 0.05, MONTAGE_FAST_FROM + 0.06, p) +
    (MONTAGE_SPEED.tail - MONTAGE_SPEED.fast) * smoothstep(MONTAGE_FAST_TO - 0.05, MONTAGE_FAST_TO + 0.06, p)
  // ease away from rest at the start and back toward it at the end
  return v * smoothstep(0, 0.07, p) * (1 - smoothstep(0.92, 1, p))
}

const MONTAGE_CURVE = (() => {
  const N = 256
  const acc = new Float64Array(N + 1)
  let sum = 0
  for (let i = 1; i <= N; i++) {
    sum += montageSpeed((i - 0.5) / N)
    acc[i] = sum
  }
  for (let i = 0; i <= N; i++) acc[i] /= sum
  return acc
})()

const montageEase = (x) => {
  const N = MONTAGE_CURVE.length - 1
  const s = clamp01(x) * N
  const i = Math.min(N - 1, Math.floor(s))
  return MONTAGE_CURVE[i] + (MONTAGE_CURVE[i + 1] - MONTAGE_CURVE[i]) * (s - i)
}

// Device-local point -> stage point (cursors and tool chrome live at stage
// scale, so their size does not change with the device)
const toStage = ([lx, ly], scale) => [
  DEV_CX + (lx - DEV_W / 2) * scale,
  DEV_CY + (ly - DEV_H / 2) * scale,
]

const Motion007 = () => {
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [fit, setFit] = useState(true)
  const [clean, setClean] = useState(false)
  const [viewScale, setViewScale] = useState(0.4)
  const [rects, setRects] = useState(null)
  const [muted, setMuted] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportPct, setExportPct] = useState(0)

  const tRef = useRef(0)
  const lastRef = useRef(0)
  const deviceRef = useRef(null)
  const stageRef = useRef(null)
  const abortRef = useRef(null)

  /* ---------------- measure the wireframe ----------------
     Every Part keeps its layout slot while hidden, so the whole build can be
     measured before a single box is drawn. Results are in stage coordinates. */
  const measure = useCallback(() => {
    const dev = deviceRef.current
    if (!dev) return false
    const db = dev.getBoundingClientRect()
    if (!db.width) return false
    const k = db.width / DEV_W // folds in both the device scale and the fit scale

    const local = {}
    dev.querySelectorAll('[data-k]').forEach((el) => {
      const r = el.getBoundingClientRect()
      const box = { x: (r.left - db.left) / k, y: (r.top - db.top) / k, w: r.width / k, h: r.height / k }
      const prev = local[el.dataset.k]
      // One key can cover several nodes (the frame is three) — take the union
      local[el.dataset.k] = prev
        ? {
          x: Math.min(prev.x, box.x),
          y: Math.min(prev.y, box.y),
          w: Math.max(prev.x + prev.w, box.x + box.w) - Math.min(prev.x, box.x),
          h: Math.max(prev.y + prev.h, box.y + box.h) - Math.min(prev.y, box.y),
        }
        : box
    })

    const out = {}
    for (const [key, b] of Object.entries(local)) {
      const [sx, sy] = toStage([b.x, b.y], LOFI_SCALE)
      out[key] = { x: sx, y: sy, w: b.w * LOFI_SCALE, h: b.h * LOFI_SCALE }
    }
    /* An empty read means the wireframe was not mounted when this ran.
       Committing it would compile a build with no tasks at all: the swarm
       scene would vanish and the reel would collapse to the length of
       scenes 2-4. Report failure and let the caller retry instead. */
    if (!Object.keys(out).length) return false
    setRects(out)
    return true
  }, [])

  useLayoutEffect(() => {
    let raf = 0
    let timer = 0
    let tries = 0
    const attempt = () => {
      if (measure()) {
        // Re-measure once webfonts have settled, in case metrics moved
        timer = setTimeout(measure, 600)
        return
      }
      if (tries++ < 40) timer = setTimeout(attempt, 50)
    }
    raf = requestAnimationFrame(() => { raf = requestAnimationFrame(attempt) })
    return () => { cancelAnimationFrame(raf); clearTimeout(timer) }
  }, [measure])

  /* ---------------- compile the build ---------------- */
  const plan = useMemo(() => {
    if (!rects) return null
    if (import.meta.env.DEV) {
      // Anything in one set but not the other is an element that would appear
      // without a cursor building it, or a task pointing at nothing.
      const anchors = new Set(Object.keys(rects))
      const planned = new Set(TASKS.map((t) => t.key))
      const unbuilt = [...anchors].filter((k) => !planned.has(k))
      const orphan = [...planned].filter((k) => !anchors.has(k))
      if (unbuilt.length) console.warn('[swarm] elements with no task:', unbuilt)
      if (orphan.length) console.warn('[swarm] tasks with no element:', orphan)
    }
    // With 5 cursors the work splits further, so the tempo can come back down
    // to the middle of Swarm's own 2.1-4.5 band — calmer individual moves for
    // about the same total build length.
    return buildSwarmPlan({ rects, tasks: TASKS, home: HOME, idleBox: IDLE_BOX, seed: 11, tempo: 2.4 })
  }, [rects])

  // Scene 1 is as long as the build needs; the rest keep fixed durations
  const SCENES = useMemo(() => {
    const swarmEnd = plan ? LEAD_IN + plan.duration + HIFI_GAP : 9
    // Scene 1 is as long as the build needs; the rest are fixed durations.
    // HIFI_LEN covers the reveal (~1.9s) plus however long the finished UI
    // should sit at rest before the camera starts moving.
    let at = swarmEnd
    const bounds = [HIFI_LEN, MONTAGE_LEN, OUTRO_LEN].reduce((acc, len) => {
      at += len
      return [...acc, at]
    }, [swarmEnd])
    return SCENE_NAMES.map((name, i) => ({ name, from: i === 0 ? 0 : bounds[i - 1], to: bounds[i] }))
  }, [plan])
  const TOTAL = SCENES[SCENES.length - 1].to

  /* ---------------- clock ---------------- */
  useEffect(() => {
    let raf = 0
    lastRef.current = performance.now()
    const tick = (now) => {
      const dt = (now - lastRef.current) / 1000
      lastRef.current = now
      // Hold at 0 until the wireframe has been measured, or the build would
      // start against stale geometry
      if (playing && plan && !exporting) {
        tRef.current = (tRef.current + dt * speed) % TOTAL
        setT(tRef.current)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, plan, TOTAL, exporting])

  const seek = useCallback((v) => {
    const next = Math.max(0, Math.min(TOTAL, v))
    tRef.current = next
    setT(next)
  }, [TOTAL])

  /* ---------------- stage fit ---------------- */
  useEffect(() => {
    const update = () => {
      if (!fit) return setViewScale(1)
      const pad = clean ? 0 : 150
      setViewScale(Math.min(window.innerWidth / STAGE_W, (window.innerHeight - pad) / STAGE_H))
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [fit, clean])

  /* ---------------- clean mode hides the site cursor ---------------- */
  useEffect(() => {
    document.body.classList.toggle('hide-smooth-cursor', clean)
    return () => document.body.classList.remove('hide-smooth-cursor')
  }, [clean])

  /* ---------------- keyboard ---------------- */
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space') { e.preventDefault(); setPlaying((p) => !p) }
      else if (e.key === 'r') seek(0)
      else if (e.key === 'h') setClean((c) => !c)
      else if (e.key === 'm') setMuted((m) => !m)
      else if (e.key === 'f') setFit((f) => !f)
      else if (e.key === 'ArrowLeft') { setPlaying(false); seek(tRef.current - (e.shiftKey ? 1 : 0.1)) }
      else if (e.key === 'ArrowRight') { setPlaying(false); seek(tRef.current + (e.shiftKey ? 1 : 0.1)) }
      else if (e.key >= '1' && e.key <= '4') { const s = SCENES[Number(e.key) - 1]; if (s) seek(s.from) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [seek, SCENES])

  /* ---------------- sample the build at t ----------------
     The plan's own clock starts where the held frame ends, so everything
     inside it is read at `buildT`. It goes negative during the lead-in, which
     the samplers already handle as "nothing has happened yet". */
  const buildT = t - LEAD_IN

  const revealedKey = useMemo(() => {
    if (!plan) return ''
    return Object.entries(plan.elements)
      .filter(([, el]) => buildT >= el.styledAt)
      .map(([k]) => k)
      .join(',')
  }, [plan, buildT])
  const revealed = useMemo(() => new Set(revealedKey ? revealedKey.split(',') : []), [revealedKey])

  /* Characters typed so far, per text layer, plus who still has a live caret.
     Signed as a string first so the wireframe only re-renders when a character
     actually lands, not on every frame. */
  const typedSig = plan
    ? Object.entries(plan.elements)
      .filter(([, el]) => el.kind === 'text')
      .map(([k, el]) => {
        const s = sampleText(el, buildT)
        return `${k}:${s.n}:${s.typing ? 1 : 0}`
      })
      .join('|')
    : ''

  const { typed, typing } = useMemo(() => {
    const chars = {}
    const live = new Set()
    for (const part of typedSig ? typedSig.split('|') : []) {
      const [k, n, blink] = part.split(':')
      chars[k] = Number(n)
      if (blink === '1') live.add(k)
    }
    return { typed: chars, typing: live }
  }, [typedSig])

  const swarmEnd = SCENES[0].to
  const cursors = plan && t < swarmEnd ? plan.crew.map((c) => sampleCursor(c, buildT)) : null

  /* Reveal beats. Each one starts where the last finished, so the device grows,
     swaps, then springs down to rest. */
  const revealAt = SCENES[1].from
  const settleAt = revealAt + GROW_DUR + BIG_HOLD
  const grow = easeInOutCubic(clamp01((t - revealAt) / GROW_DUR))
  const settle = clamp01((t - settleAt) / SETTLE_DUR)
  const hifi = easeOutCubic(clamp01((t - (settleAt + FADE_DELAY)) / FADE_DUR))

  /* Sound, driven off the same `t` as the picture — clicks on the cursors, a
     commit on every block that lands, an accent on the duplicates and on the
     finished wireframe, one per cursor as the swarm leaves, and the pop on
     the two beats that land outside the build: the chrome arriving, and the
     device snapping down into the hi-fi. The outro gets its own pair, a hit
     and a typing bed, on the frame its spring lands.
     See components/motion/swarmAudio.js. Silent during an export: that path
     steps the clock far faster than real time, and the MP4 muxer carries no
     audio track anyway. */
  const { cues } = useSwarmAudio({
    plan,
    t,
    playing,
    muted,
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

  const devScale = settle > 0
    ? mix(BIG_SCALE, HIFI_SCALE, easeOutBack(settle))
    : mix(LOFI_SCALE, BIG_SCALE, grow)

  const montage = montageEase((t - SCENES[2].from) / MONTAGE_PACE)
  // The montage cuts out on one frame rather than fading; the outro content
  // then eases in on its own, so the change of scene reads as a cut.
  const outro = t >= SCENES[3].from ? 1 : 0


  // Camera move for the montage: tilt + push in, with a touch of z-depth
  const cameraTransform = `perspective(2400px) translate3d(${-110 * montage}px, ${-54 * montage}px, 0) rotateX(${5 * montage}deg) rotateY(${9 * montage}deg) rotateZ(${-17 * montage}deg) scale(${mix(1, 1.52, montage)})`

  /* Chrome slides in near the top of the reel; the outro springs in after the
     cut. Both run the Figma spring, and both stay driven by t so the whole
     thing still scrubs. The design animates the outro pieces together rather
     than staggered, so that is what this does.

     At the end of the reel the same three pieces leave, and every one of them
     reads its position from the same `enter` value it arrived on — 1 at home,
     0 off-frame. So the exit is that value walked back to 0 on the spring,
     and no component needs to know an exit exists. */
  const exitAt = SCENES[3].from + EXIT_AT
  const exitU = clamp01((t - exitAt) / SPRING_DUR)
  const leaving = t >= exitAt

  const chromeU = clamp01((t - CHROME_AT) / SPRING_DUR)
  const chromeEnter = leaving ? 1 - figmaSpring(exitU) : figmaSpring(chromeU)
  const footerEnter = leaving ? 1 - figmaSpring(exitU, FOOTER_DAMP) : figmaSpring(chromeU, FOOTER_DAMP)
  const outroEnter = leaving
    ? 1 - figmaSpring(exitU)
    : figmaSpring(clamp01((t - (SCENES[3].from + OUTRO_DELAY)) / SPRING_DUR))

  /* Export renders off the same clock the preview uses: pause, step every
     1/60s, rasterise, encode. See components/motion/exportMp4.js. */
  const runExport = useCallback(async () => {
    if (!plan || exporting) return
    setPlaying(false)
    setExporting(true)
    setExportPct(0)
    const controller = new AbortController()
    abortRef.current = controller
    const resumeAt = tRef.current
    try {
      /* The sound is rendered in one offline pass off the same cue list the
         preview plays, so the MP4 carries the mix that was tuned here rather
         than a recording of it. */
      const audio = await renderCueTrack(cues, TOTAL)
      const { blob, hasAudio } = await exportMp4({
        node: stageRef.current,
        duration: TOTAL,
        seek,
        signal: controller.signal,
        onProgress: setExportPct,
        audio,
      })
      downloadBlob(blob, 'Dump 007 (Motion).mp4')
      if (!hasAudio) {
        console.warn('[export] no AAC encoder in this browser — the MP4 is silent')
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        console.error('[export]', err)
        window.alert('Export failed: ' + err.message)
      }
    } finally {
      abortRef.current = null
      setExporting(false)
      setExportPct(0)
      seek(resumeAt)
    }
  }, [plan, exporting, TOTAL, seek, cues])

  const sceneIndex = SCENES.findIndex((s) => t >= s.from && t < s.to)

  /* The device and everything that travels with the camera. Held in a variable
     because the montage's side blur renders a second, blurred copy of it. */
  const cameraContent = (
    <div
      ref={deviceRef}
      className='absolute'
      style={{
        left: DEV_CX - DEV_W / 2,
        top: DEV_CY - DEV_H / 2,
        width: DEV_W,
        height: DEV_H,
        transform: `scale(${devScale})`,
        transformOrigin: 'center center',
      }}
    >
      {/* lo-fi. Unmounted once fully covered — it is ~160 nodes, and the MP4
          export rasterises every node of the tree on every frame, so leaving
          an invisible subtree mounted costs real minutes over a 20s render.
          It stays mounted until `rects` exists, though: the measuring pass
          reads its data-k anchors, and measuring an unmounted tree yields an
          empty build. */}
      {(!rects || hifi < 1) && (
        <div className='absolute inset-0' style={{ opacity: 1 - hifi }}>
          <Lofi007 revealed={revealed} typed={typed} typing={typing} />
        </div>
      )}
      {/* hi-fi, likewise unmounted until the reveal starts */}
      {hifi > 0 && (
        <div
          className='absolute inset-0'
          style={{
            opacity: hifi,
            filter: `drop-shadow(0 ${mix(6, 40, hifi)}px ${mix(20, 70, hifi)}px rgba(0,0,0,${0.3 * hifi}))`,
          }}
        >
          <div className='w-[448px]'>
            <UI007 />
          </div>
        </div>
      )}
    </div>
  )

  return (
    <section className='relative h-screen w-full overflow-hidden flex flex-col items-center justify-center bg-zinc-300/60'>
      {/* ------------------------ 1080 x 1920 STAGE ------------------------ */}
      <div
        ref={stageRef}
        style={{
          width: STAGE_W,
          height: STAGE_H,
          transform: `scale(${viewScale})`,
          transformOrigin: 'center center',
          position: fit ? 'relative' : 'absolute',
          ...CANVAS_STYLE,
        }}
        className='shrink-0 overflow-hidden'
      >
        {/* Camera group: everything that moves during the montage */}
        {!outro && (
          <div
            className='absolute inset-0'
            style={{ transform: cameraTransform, transformOrigin: 'center center' }}
          >
            {cameraContent}
          </div>
        )}

        {/* Side blur for the montage. A blurred, edge-masked COPY of the camera
            group rather than backdrop-filter: backdrop-filter cannot be
            rasterised off-screen, so the MP4 export would lose the effect
            entirely. Mounted only while the camera is actually moving. */}
        {montage > 0.01 && !outro && (
          <>
            {SIDE_LAYERS.map((layer) => {
              const mask = sideMask(layer.reach)
              return (
                <div
                  key={layer.reach}
                  className='pointer-events-none absolute inset-0 z-[70]'
                  style={{
                    opacity: montage,
                    filter: `blur(${SIDE_BLUR * layer.blur * montage}px)`,
                    maskImage: mask,
                    WebkitMaskImage: mask,
                  }}
                >
                  <div className='absolute inset-0' style={{ transform: cameraTransform, transformOrigin: 'center center' }}>
                    {cameraContent}
                  </div>
                </div>
              )
            })}
          </>
        )}
        {/* Tool chrome: placeholders being dragged out, selections, W x H badges */}
        {plan && t < swarmEnd && (
          <SwarmOverlay elements={plan.elements} t={buildT} width={STAGE_W} height={STAGE_H} />
        )}

        {/* Swarm cursors — stage layer, so they keep their real size */}
        {cursors &&
          cursors.map((c, i) => (
            <SwarmCursor
              key={i}
              x={c.x}
              y={c.y}
              press={c.press}
              shape={c.shape}
              color={CURSOR_COLOR}
              label={CURSOR_LABEL}
              // The name tag trails on a spring, stepped off the reel's clock
              // rather than the wall's, so the export matches the preview
              clock={t}
              visible
            />
          ))}

        {/* ------------------------ OUTRO ------------------------ */}
        {outro > 0 && <Outro enter={outroEnter} />}

        {/* ------------------------ FRAME CHROME ------------------------ */}
        <FrameChrome enter={chromeEnter} footerEnter={footerEnter} label='007 - GARDENING UI' />
      </div>

      {/* ------------------------ EDITOR CONTROLS (not part of the frame) ------------------------ */}
      {!clean && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className='fixed bottom-5 left-1/2 -translate-x-1/2 z-[200] flex items-center gap-3 bg-white/90 backdrop-blur-xl border border-zinc-200 rounded-[20px] px-4 py-3 shadow-xl shadow-zinc-500/20'
        >
          <button onClick={() => setPlaying((p) => !p)} className='flex-center size-9 rounded-xl bg-zinc-900 text-white cursor-pointer'>
            {playing ? <TbPlayerPauseFilled className='size-4' /> : <TbPlayerPlayFilled className='size-4' />}
          </button>
          <button onClick={() => seek(0)} className='flex-center size-9 rounded-xl border border-zinc-200 cursor-pointer'>
            <TbRefresh className='size-4' />
          </button>
          <input
            type='range' min={0} max={TOTAL} step={0.01} value={t}
            onChange={(e) => { setPlaying(false); seek(Number(e.target.value)) }}
            className='w-[280px] cursor-pointer accent-zinc-900'
          />
          <span className='text-[11px] tabular-nums text-zinc-500 w-20'>
            {t.toFixed(2)}s / {TOTAL.toFixed(1)}s
          </span>
          <div className='flex items-center gap-1'>
            {SCENES.map((s, i) => (
              <button
                key={s.name}
                onClick={() => seek(s.from)}
                className={`px-2.5 py-2 rounded-lg text-[11px] leading-none cursor-pointer transition-smooth ${sceneIndex === i ? 'bg-zinc-900 text-white' : 'border border-zinc-200 text-zinc-600'}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className='text-[11px] rounded-lg border border-zinc-200 px-2 py-2 cursor-pointer'
          >
            {[0.25, 0.5, 1, 1.5].map((s) => <option key={s} value={s}>{s}x</option>)}
          </select>
          <button
            onClick={() => setMuted((m) => !m)}
            className={`flex-center size-9 rounded-xl cursor-pointer ${muted ? 'border border-zinc-200 text-zinc-400' : 'bg-zinc-900 text-white'}`}
            title={muted ? 'Unmute swarm sound (M)' : 'Mute swarm sound (M)'}
          >
            {muted ? <TbVolumeOff className='size-4' /> : <TbVolume className='size-4' />}
          </button>
          <button onClick={() => setFit((f) => !f)} className='px-2.5 py-2 rounded-lg border border-zinc-200 text-[11px] leading-none cursor-pointer'>
            {fit ? 'Fit' : '1:1'}
          </button>
          <button onClick={() => setClean(true)} className='px-2.5 py-2 rounded-lg border border-zinc-200 text-[11px] leading-none cursor-pointer'>
            Clean (H)
          </button>
          {exporting ? (
            <button
              onClick={() => abortRef.current?.abort()}
              className='flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-zinc-900 text-white text-[11px] leading-none tabular-nums cursor-pointer'
              title='Cancel export'
            >
              <TbX className='size-3.5' />
              {Math.round(exportPct * 100)}%
            </button>
          ) : (
            <button
              onClick={runExport}
              disabled={!plan}
              className='flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-zinc-900 text-white text-[11px] leading-none cursor-pointer disabled:opacity-40'
              title='Render 1080x1920 @ 60fps MP4'
            >
              <TbDownload className='size-3.5' />
              MP4
            </button>
          )}
          <Link to='/' className='flex-center size-9 rounded-xl border border-zinc-200'>
            <TbSmartHome className='size-4' />
          </Link>
        </motion.div>
      )}
      {!clean && (
        <p className='fixed top-4 left-1/2 -translate-x-1/2 z-[200] text-[11px] text-zinc-500'>
          {SCENES[sceneIndex]?.name ?? 'Loop'} — space play/pause · ←/→ step · 1-4 scenes · F fit · M mute · H clean
        </p>
      )}
    </section>
  )
}

export default Motion007
