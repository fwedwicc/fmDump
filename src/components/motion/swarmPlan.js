/* ------------------------------------------------------------------
   Swarm engine

   Motion ported from Swarm Rebuild (github.com/DhvanilPatel/swarm-cursors),
   itself a tribute to Joel Califa's Swarm. The feel comes from four things,
   all kept here:

     - cursors travel on a TWEEN, not a spring: duration grows with the square
       root of the distance, so short hops are snappy and long ones glide
     - every path is CURVED, by a perpendicular sin(pi*e) offset
     - elements are not popped in, they are DRAGGED out: crosshair down at the
       top-left, drag to the bottom-right, a gray placeholder and a live W x H
       badge follow the cursor, then the real fill fades in
     - repeated siblings are DUPLICATED off a master with a red spacing measure

   The one thing changed: the original runs imperative generators off a rAF
   clock with live randomness. This compiles the same choreography into a flat
   list of timed segments with a seeded PRNG, so the whole build can be sampled
   at any `t` — which is what makes it scrub, pause and loop identically.
------------------------------------------------------------------ */

// mulberry32 — same build every run, so a loop never drifts
export const rng = (seed) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const easeOut = (t) => 1 - Math.pow(1 - t, 3)
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// Swarm's own travel time: sqrt of distance, floored at 0.14s, capped at 0.9s
const travel = (dist, speed = 1) => clamp(0.12 + Math.sqrt(dist) * 0.021, 0.14, 0.9) / speed

const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 })
const PRESS_DECAY = 6 // press fades over ~1/6s, as in the original

/* A text box narrower than this gets a click instead of a drag — the original
   uses 140px against a real viewport; ours is in stage units, where the device
   is blown up ~1.8x. */
const SMALL_TEXT = 250
// Per character, before tempo. Tuned so typing stays readable once divided.
const CHAR_T = 0.11
/* The whole swarm leaves on one frame and lands on one frame, so the exit uses
   a fixed duration rather than a distance-derived one — otherwise the cursor
   nearest its corner parks while the others are still crossing. Both values are
   pre-tempo: at tempo 2.4 that is a ~0.3s beat and a ~1.1s drift on screen. */
const EXIT_PAUSE = 0.8
const EXIT_DUR = 2.7

export const BLUE = '#0D99FF'
export const RED = '#F24822'

/* Swarm runs its whole clock through a tempo multiplier (clamped 2.1-4.5 in the
   original, scaled by the speed buttons). That is what makes the build feel
   busy rather than deliberate — without it the raw travel times are ~2.5x too
   slow. Applied here as a single pass over the finished plan. */
const applyTempo = (plan, tempo) => {
  if (tempo === 1) return plan
  const s = (v) => v / tempo
  for (const c of plan.crew) {
    for (const seg of c.segs) { seg.t0 = s(seg.t0); seg.t1 = s(seg.t1) }
    c.presses = c.presses.map(s)
  }
  for (const el of Object.values(plan.elements)) {
    el.drawT0 = s(el.drawT0); el.drawT1 = s(el.drawT1)
    el.styledAt = s(el.styledAt); el.doneAt = s(el.doneAt)
    if (el.typeT0 != null) { el.typeT0 = s(el.typeT0); el.typeT1 = s(el.typeT1) }
  }
  plan.buildEnd = s(plan.buildEnd)
  plan.duration = s(plan.duration)
  return plan
}

export function buildSwarmPlan({ rects, tasks, home, idleBox, seed = 11, tempo = 2.4 }) {
  const rnd = rng(seed)
  const R = (a, b) => a + rnd() * (b - a)

  const crew = home.map(([x, y]) => ({ t: 0, x, y, segs: [], presses: [] }))
  const elements = {}

  const move = (c, to, o = {}) => {
    const dist = Math.hypot(to.x - c.x, to.y - c.y)
    if (dist < 0.5) return
    // `dur` overrides the distance-derived time, for moves that must stay in
    // step with other cursors
    const dur = o.dur != null ? o.dur : travel(dist, o.speed || 1)
    // Perpendicular arc. Straight only while dragging a box out.
    const bend = o.bend != null ? o.bend : (rnd() < 0.5 ? -1 : 1) * R(0.04, 0.14) * Math.min(dist, 600)
    c.segs.push({
      kind: 'move',
      t0: c.t, t1: c.t + dur,
      from: { x: c.x, y: c.y }, to: { x: to.x, y: to.y },
      bend, ease: o.ease || 'out', shape: o.shape || 'arrow',
    })
    c.t += dur
    c.x = to.x
    c.y = to.y
  }

  const hold = (c, d, shape = 'arrow') => {
    if (d <= 0) return
    c.segs.push({ kind: 'hold', t0: c.t, t1: c.t + d, from: { x: c.x, y: c.y }, to: { x: c.x, y: c.y }, shape })
    c.t += d
  }

  const press = (c) => c.presses.push(c.t)

  // Fills a gap with idle drift and lands exactly on `dur` — never overshoots,
  // so cursors waiting on a dependency still line up with each other.
  const wander = (c, dur) => {
    const end = c.t + dur
    for (;;) {
      const to = { x: R(idleBox.x0, idleBox.x1), y: R(idleBox.y0, idleBox.y1) }
      const d = travel(Math.hypot(to.x - c.x, to.y - c.y), 0.35)
      if (c.t + d > end) break // no room for another drift
      move(c, to, { speed: 0.35 })
      hold(c, Math.min(R(0.35, 0.9), end - c.t))
    }
    hold(c, end - c.t)
  }

  // The cursor that frees up first takes the next task
  const nextFree = () => crew.reduce((a, b) => (b.t < a.t ? b : a))

  for (const task of tasks) {
    const r = rects[task.key]
    if (!r) continue
    const c = nextFree()

    // Children wait for their parent, duplicates wait for their master
    const deps = [...(task.after || []), ...(task.from ? [task.from] : [])]
    const ready = deps.reduce((m, k) => Math.max(m, elements[k] ? elements[k].styledAt : 0), 0)
    if (c.t < ready) {
      const gap = ready - c.t
      if (gap > 0.45) wander(c, gap)
      else hold(c, gap)
    }

    if (task.type === 'line') {
      const a = { x: r.x + r.w / 2, y: r.y }
      const b = { x: r.x + r.w / 2, y: r.y + r.h }
      move(c, a, { shape: 'pen-add' })
      press(c)
      const drawT0 = c.t
      move(c, b, { shape: 'pen', bend: R(-12, 12) })
      const drawT1 = c.t
      press(c)
      hold(c, R(0.18, 0.3), 'pen')
      const styledAt = c.t
      hold(c, 0.3)
      elements[task.key] = { kind: 'line', a, b, rect: r, drawT0, drawT1, styledAt, doneAt: c.t, ease: 'out' }
      hold(c, R(0.08, 0.26))
      continue
    }

    if (task.type === 'text') {
      // Crosshair to the top-left, then click a short label or drag a box out
      // for a long one, swap to the I-beam, step off the text, and type.
      move(c, { x: r.x, y: r.y }, { shape: 'cross' })
      press(c)
      const small = r.w < SMALL_TEXT
      const drawT0 = c.t
      if (!small) {
        move(c, { x: r.x + r.w, y: r.y + r.h }, { speed: 0.9, bend: 0, ease: 'inout', shape: 'cross' })
      } else {
        hold(c, 0.07, 'cross')
      }
      const drawT1 = c.t
      move(c, { x: c.x + R(-30, 10), y: c.y + R(10, 30) }, { speed: 1.5, shape: 'ibeam' })
      const typeT0 = c.t
      const chars = (task.text || '').length
      hold(c, Math.max(0.12, chars * CHAR_T), 'ibeam')
      const typeT1 = c.t
      hold(c, 0.12, 'ibeam')
      const styledAt = c.t
      hold(c, 0.3)
      elements[task.key] = {
        kind: 'text', rect: r, small, chars,
        drawT0, drawT1, typeT0, typeT1, styledAt, doneAt: c.t, ease: 'inout',
      }
      hold(c, R(0.08, 0.26))
      continue
    }

    if (task.type === 'dup') {
      const m = rects[task.from]
      move(c, center(m), { shape: 'arrow' })
      press(c)
      hold(c, R(0.12, 0.22))
      const drawT0 = c.t
      // Alt-drag a copy of the master onto the target slot
      move(c, center(r), { speed: 0.6, bend: 0, ease: 'inout', shape: 'dup' })
      const drawT1 = c.t
      hold(c, R(0.14, 0.24))
      const styledAt = c.t
      hold(c, 0.3)
      elements[task.key] = { kind: 'dup', rect: r, from: m, drawT0, drawT1, styledAt, doneAt: c.t, ease: 'inout' }
      hold(c, R(0.08, 0.26))
      continue
    }

    // rect: crosshair down at the top-left, drag out to the bottom-right
    move(c, { x: r.x, y: r.y }, { shape: 'cross' })
    press(c)
    const drawT0 = c.t
    move(c, { x: r.x + r.w, y: r.y + r.h }, { speed: 0.75, bend: 0, ease: 'inout', shape: 'cross' })
    const drawT1 = c.t
    hold(c, R(0.18, 0.3), 'arrow')
    const styledAt = c.t // real fill fades in
    hold(c, 0.35)
    elements[task.key] = { kind: 'rect', rect: r, drawT0, drawT1, styledAt, doneAt: c.t, ease: 'inout' }
    hold(c, R(0.08, 0.26))
  }

  // Everyone keeps drifting until the slowest cursor is done
  const buildEnd = Math.max(...crew.map((c) => c.t))
  for (const c of crew) if (c.t < buildEnd) wander(c, buildEnd - c.t)

  /* ...then the whole swarm leaves together: same departure frame, same travel
     time, different corners. A fixed `dur` is what keeps them in step — on
     distance-derived timing the near ones park while the far ones are still
     crossing the frame. */
  const exitAt = Math.max(...crew.map((c) => c.t)) + EXIT_PAUSE
  crew.forEach((c, i) => {
    hold(c, exitAt - c.t)
    move(c, { x: home[i][0], y: home[i][1] }, { dur: EXIT_DUR })
  })

  return applyTempo(
    {
      crew,
      elements,
      buildEnd,
      duration: Math.max(...crew.map((c) => c.t)),
    },
    tempo,
  )
}

// Position / shape of one cursor at time t
export function sampleCursor(c, t) {
  const segs = c.segs
  if (!segs.length) return { x: c.x, y: c.y, shape: 'arrow', press: 0 }
  if (t <= segs[0].t0) return { x: segs[0].from.x, y: segs[0].from.y, shape: segs[0].shape, press: 0 }

  let seg = null
  for (let i = 0; i < segs.length; i++) {
    if (t >= segs[i].t0 && t < segs[i].t1) { seg = segs[i]; break }
  }
  let x, y, shape
  if (!seg) {
    const last = segs[segs.length - 1]
    x = last.to.x; y = last.to.y; shape = 'arrow'
  } else if (seg.kind === 'hold') {
    x = seg.from.x; y = seg.from.y; shape = seg.shape
  } else {
    const k = (t - seg.t0) / (seg.t1 - seg.t0)
    const e = seg.ease === 'inout' ? easeInOut(k) : easeOut(k)
    const dx = seg.to.x - seg.from.x
    const dy = seg.to.y - seg.from.y
    const L = Math.hypot(dx, dy) || 1
    const off = Math.sin(Math.PI * e) * seg.bend
    x = seg.from.x + dx * e + (-dy / L) * off
    y = seg.from.y + dy * e + (dx / L) * off
    shape = seg.shape
  }

  let press = 0
  for (let i = c.presses.length - 1; i >= 0; i--) {
    if (c.presses[i] > t) continue
    press = Math.max(0, 1 - (t - c.presses[i]) * PRESS_DECAY)
    break
  }
  return { x, y, shape, press }
}

// How far an element has been dragged out at time t: 0 while untouched,
// 1 once the drag lands. Mirrors the cursor exactly (the drag never bends).
export function sampleElement(el, t) {
  if (t < el.drawT0) return null
  const ease = el.ease === 'inout' ? easeInOut : easeOut
  const span = el.drawT1 - el.drawT0
  const e = t >= el.drawT1 || span <= 0 ? 1 : ease((t - el.drawT0) / span)
  return { e, styled: t >= el.styledAt, done: t >= el.doneAt }
}

// Characters typed so far, and whether the caret is still blinking
export function sampleText(el, t) {
  if (el.kind !== 'text') return null
  if (t < el.typeT0) return { n: 0, typing: false }
  if (t >= el.typeT1) return { n: el.chars, typing: t < el.styledAt }
  return { n: Math.round((el.chars * (t - el.typeT0)) / (el.typeT1 - el.typeT0)), typing: true }
}
