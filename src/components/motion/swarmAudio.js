/* ------------------------------------------------------------------
   Swarm audio — sound for scene 1 only

   The build is already a flat list of timed events (see swarmPlan.js), so the
   sound does not need its own clock: the plan is compiled once into a sorted
   cue list, and every frame fires whatever cues the playhead just crossed.
   That keeps audio and picture locked under scrubbing, pausing, looping and
   the speed buttons, the same way the visuals are.

   Three samples, three jobs:

     click   every cursor mouse-down (plan.crew[].presses)
     commit  every element's fill landing (el.styledAt) — "the block is done"
     accent  the five alt-dragged duplicates, and the frame the build finishes
     chrome  the header mark and both footer cards arriving, and leaving
     pop     the device snapping down into the hi-fi
     exit    one per cursor, on the frame the swarm leaves
     outro   the follow card springing in, with `typing` as a bed under it
     chime   the handover: build finished, device starting to grow
     montage the camera starting its tilt

   Two things keep ~90 cues over ~11s from turning into a rattle. Each cue is
   detuned and panned from the thing that caused it — a cursor's x position on
   stage, a block's area — so no two hits are identical, and cues landing on
   the same bus within COLLAPSE seconds are merged into the loudest one, which
   is what stops a parent and its first child from double-tapping.

   Nothing plays before the user has interacted with the page: an AudioContext
   starts suspended under the autoplay policy, so `arm` is wired to the first
   pointer or key event and the reel simply loops silently until then.
------------------------------------------------------------------ */

import { useCallback, useEffect, useMemo, useRef } from 'react'
import clickUrl from '../../assets/motion/sfx/click.mp3'
import commitUrl from '../../assets/motion/sfx/commit.mp3'
import accentUrl from '../../assets/motion/sfx/accent.mp3'
import popUrl from '../../assets/motion/sfx/pop.mp3'
import exitUrl from '../../assets/motion/sfx/exit.mp3'
import outroUrl from '../../assets/motion/sfx/outro.mp3'
import typingUrl from '../../assets/motion/sfx/typing.mp3'
import chimeUrl from '../../assets/motion/sfx/chime.mp3'
import montageUrl from '../../assets/motion/sfx/montage.mp3'
import chromeUrl from '../../assets/motion/sfx/chrome.mp3'

const SOURCES = {
  click: clickUrl,
  commit: commitUrl,
  accent: accentUrl,
  pop: popUrl,
  chrome: chromeUrl,
  exit: exitUrl,
  outro: outroUrl,
  typing: typingUrl,
  chime: chimeUrl,
  montage: montageUrl,
}

// Per-bus trim, before the master. The click fires most often, so it sits
// furthest back; the accent is rare and is allowed to read. The pop fires
// once a loop, over a near-empty frame, so it does not need the level a
// one-shot competing with the build would.
const OUTRO_GAIN = 0.6
// The typing bed sits under the outro hit at 60% of its level, as asked
const TYPING_TRIM = 0.6
const BUS_GAIN = {
  click: 0.34,
  commit: 0.5,
  accent: 0.62,
  pop: 0.6,
  chrome: 0.6,
  exit: 0.5,
  outro: OUTRO_GAIN,
  typing: OUTRO_GAIN * TYPING_TRIM,
  chime: 0.55,
  montage: 0.55,
}
const MASTER_GAIN = 0.85

/* Two cues on one bus closer than this merge into the louder of the pair.
   `exit` is exempt: the five cursors leave on the same frame on purpose, and
   each one is meant to be heard, so nothing on that bus is ever merged. */
const COLLAPSE = 0.045
const COLLAPSE_BY_BUS = { exit: 0 }
const collapseFor = (bus) => COLLAPSE_BY_BUS[bus] ?? COLLAPSE
/* A build cue older than this when the frame lands is dropped rather than
   fired late: at 0.25x one frame can span several of them, and a late burst
   of clicks rattles worse than a missing one.

   Only the build buses are droppable. The one-shots mark a beat you can see,
   and the frames they sit on are the expensive ones — the montage's first
   frame, which has to paint three blurred copies of the device, regularly
   runs past 200ms, which was silently eating the cue that belongs to it. A
   marker a frame late is right; a missing marker is not. */
const STALE = 0.2
const DROPPABLE = new Set(['click', 'commit', 'accent'])
/* Telling a seek from a slow frame. A jump this large is a seek only if the
   clock outran the wall clock to get there — the montage's first frame can
   take a third of a second to paint, and `t` moves with it, which read as a
   scrub and silently skipped the cue that belongs to that very frame. So the
   advance is measured against real elapsed time, with headroom for the
   fastest speed button and for timer jitter. */
const SEEK_JUMP = 0.25
const MAX_SPEED = 2
const JITTER_ALLOWANCE = 0.05

/* The stereo field is the width of the frame. This is the last stage size
   baked into the engine — panAt is called from buildSwarmCues, a module-level
   export, so threading a width through would reach the hook signature and the
   cue memo as well. Worth doing only once a reel is not 1080 wide, which also
   means reworking FrameChrome's and Outro's hardcoded positions. */
const STAGE_W = 1080
const MAX_PAN = 0.55

/* Every beat sample opens on silence — 151ms on the chrome, 81ms on the
   typing bed, 63ms on the outro hit, 47ms on the pop, 33ms on the montage,
   32ms on the exit, 27ms on the chime — which would land each of them that
   far behind the frame it belongs to. Only that silence is skipped: the
   sample then runs to the end of the buffer like every other one. Cutting a
   tail by level is what clips the ring off the end of a sound, so nothing
   here ever sets a play length.

   Lead-in only, and not on the three build samples: those were signed off
   sounding exactly as they come off disk, and skipping their 20-50ms would
   pull them that much earlier against the picture. */
const HEAD_TRIMMED = new Set(['pop', 'chrome', 'exit', 'outro', 'typing', 'chime', 'montage'])
const SILENCE_GATE = 0.02 // of the buffer's peak
const PRE_ROLL = 0.002 // kept in front of the attack, so nothing is clipped

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
// Stage x -> stereo position. Deliberately short of hard left/right: the reel
// is watched on phone speakers, and anything wider just drops out on one side.
const panAt = (x) => clamp(((x / STAGE_W) * 2 - 1) * MAX_PAN, -MAX_PAN, MAX_PAN)

/* Deterministic jitter. Seeded off the cue's own index so a loop, a scrub and
   an export all hear the same take — the visuals are seeded for the same
   reason. */
const jitter = (i, spread) => {
  const n = Math.sin(i * 12.9898) * 43758.5453
  return 1 + (n - Math.floor(n) - 0.5) * 2 * spread
}

/* Block area -> pitch and level. A 16px icon dot and the whole phone shell
   should not land with the same click: big blocks come in lower and louder,
   which is most of what makes the build read as having weight. The reference
   area is a mid-sized card; the curve is a fourth root so the shell (~250x
   the dot) only drops a fifth, not an octave. */
const AREA_REF = 40000
const sizeTone = (rect) => {
  if (!rect) return { rate: 1, gain: 1 }
  const k = Math.pow(clamp((rect.w * rect.h) / AREA_REF, 0.02, 16), 0.25)
  return { rate: clamp(1.18 / k, 0.82, 1.3), gain: clamp(0.55 * k, 0.45, 1.25) }
}

/* ---------------- cue list ---------------- */

/* Compiles plan -> sorted cues. `until` is where scene 1 ends: the swarm's
   exit flight is part of the plan but lands after the cut, and a cursor
   parking off-frame should not click over the hi-fi reveal.

   The plan's clock starts at 0; the reel's starts a held frame earlier, so
   `offset` carries every cue from one into the other. Both `until` and the
   returned times are in reel seconds. */
export function buildSwarmCues(plan, until = Infinity, offset = 0) {
  if (!plan) return []
  const cues = []

  plan.crew.forEach((c, ci) => {
    for (const raw of c.presses) {
      const at = raw + offset
      if (at >= until) continue
      // Where that cursor was when it pressed — the pan follows the swarm.
      // Segment times are the plan's, so this looks up on the raw press.
      const seg = c.segs.find((s) => raw >= s.t0 && raw <= s.t1) || c.segs[0]
      cues.push({ t: at, bus: 'click', gain: 1, pan: panAt(seg ? seg.to.x : STAGE_W / 2), spread: 0.06, ci })
    }
  })

  for (const el of Object.values(plan.elements)) {
    const at = el.styledAt + offset
    if (at >= until) continue
    const r = el.rect
    const tone = sizeTone(r)
    cues.push({
      t: at,
      bus: 'commit',
      gain: tone.gain,
      rate: tone.rate,
      pan: panAt(r ? r.x + r.w / 2 : STAGE_W / 2),
      spread: 0.04,
    })
    // The alt-dragged copies get the third sample under their commit — five
    // in the whole build, so it marks the repeated rows without wearing out
    if (el.kind === 'dup') {
      cues.push({ t: at, bus: 'accent', gain: 0.42, rate: 1.06, pan: panAt(r.x + r.w / 2), spread: 0.03 })
    }
  }

  // Last block lands: one centred accent on the finished wireframe
  if (plan.buildEnd + offset < until) {
    cues.push({ t: plan.buildEnd + offset, bus: 'accent', gain: 1, rate: 0.96, pan: 0, spread: 0 })
  }

  /* The swarm leaves together — same frame, same travel time, five different
     corners — and every cursor gets its own departure. They sum, so each is
     taken down by roughly 1/sqrt(5) to land near the level of a single one;
     what keeps them from reading as one thud is the pan, which follows the
     corner each cursor is heading for, and a little detune on top. */
  const exits = plan.crew
    .map((c) => c.segs[c.segs.length - 1])
    .filter((seg) => seg && seg.kind === 'move' && seg.t0 + offset < until)
  const spreadOver = Math.max(1, Math.sqrt(exits.length))
  for (const seg of exits) {
    cues.push({ t: seg.t0 + offset, bus: 'exit', gain: 1 / spreadOver, pan: panAt(seg.to.x), spread: 0.05 })
  }

  return cues
}

/* A single centred one-shot on a named bus, for a beat the page times.

   The beats outside the build each get one of these, however many pieces move
   in them: the chrome's mark and two footer cards land within ~20ms of each
   other and read as a single gesture, so they are one cue, not three. Played
   straight, centred, no detune. */
export function buildBeatCue(bus, at) {
  if (at == null) return []
  return [{ t: at, bus, gain: 1, rate: 1, pan: 0, spread: 0 }]
}

/* The outro springs in as one piece — avatar, heading and button on a single
   spring — so it gets one moment too, two samples deep: a hit, and the typing
   bed underneath it. Both centred and played straight.

   Neither sits on the landing frame. Both are pulled forward into the spring,
   by ear: the hit at 18.14s and the bed at 18.22s against a landing of 18.35s,
   kept here as leads off that landing so they stay put if the build ahead of
   them measures a little long or short. */
const OUTRO_LEAD = -0.21
const TYPING_LEAD = -0.13

export function buildOutroCues(at) {
  if (at == null) return []
  return [
    { t: at + OUTRO_LEAD, bus: 'outro', gain: 1, rate: 1, pan: 0, spread: 0 },
    { t: at + TYPING_LEAD, bus: 'typing', gain: 1, rate: 1, pan: 0, spread: 0 },
  ]
}

/* Sorts, collapses near-simultaneous hits on one bus into the louder of the
   pair, then detunes each. Runs once over every source of cues together, so a
   chrome pop and a build hit are weighed against each other too. */
function finalize(cues) {
  const sorted = [...cues].sort((a, b) => a.t - b.t)
  const out = []
  const lastOn = {}
  for (const cue of sorted) {
    const prev = lastOn[cue.bus]
    if (prev && cue.t - prev.t < collapseFor(cue.bus)) {
      if (cue.gain > prev.gain) Object.assign(prev, cue, { t: prev.t })
      continue
    }
    out.push(cue)
    lastOn[cue.bus] = cue
  }
  return out.map((c, i) => ({ ...c, rate: (c.rate ?? 1) * jitter(i, c.spread ?? 0.05) }))
}

/* ---------------- player ---------------- */

// Played from the top. No length is ever set, so the sample always rings out.
const whole = (buf) => ({ buffer: buf, offset: 0 })

// Same, started past the buffer's leading silence
const skipLeadIn = (buf) => {
  const ch = buf.getChannelData(0)
  let peak = 0
  for (let i = 0; i < ch.length; i++) {
    const v = Math.abs(ch[i])
    if (v > peak) peak = v
  }
  if (!peak) return whole(buf)
  const gate = peak * SILENCE_GATE
  let head = 0
  while (head < ch.length && Math.abs(ch[head]) < gate) head++
  return { buffer: buf, offset: Math.max(0, head / buf.sampleRate - PRE_ROLL) }
}

/* The graph, built the same way for the live player and for the offline
   render that goes into the MP4 — same chain, same clips, same per-cue nodes.
   Anything that differs between the two would make the exported audio a
   different mix from the one that was signed off in the preview. */

const buildChain = (ctx) => {
  const master = ctx.createGain()
  master.gain.value = MASTER_GAIN

  /* The build regularly lands two or three hits inside one frame — a parent
     committing while two cursors press — and bare summing clips there. A soft
     knee with a fast attack rides those stacks down instead, and leaves the
     single hits that make up most of the scene untouched. */
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -9
  limiter.knee.value = 14
  limiter.ratio.value = 6
  limiter.attack.value = 0.002
  limiter.release.value = 0.12
  master.connect(limiter).connect(ctx.destination)
  return master
}

const loadClips = async (ctx) => {
  const buffers = {}
  await Promise.all(Object.entries(SOURCES).map(async ([k, url]) => {
    const res = await fetch(url)
    const buf = await ctx.decodeAudioData(await res.arrayBuffer())
    buffers[k] = HEAD_TRIMMED.has(k) ? skipLeadIn(buf) : whole(buf)
  }))
  return buffers
}

// One cue, started at `when` on the context's own clock (0 = now, live)
const scheduleCue = (ctx, master, clip, cue, when) => {
  const src = ctx.createBufferSource()
  src.buffer = clip.buffer
  src.playbackRate.value = cue.rate ?? 1
  const g = ctx.createGain()
  g.gain.value = (BUS_GAIN[cue.bus] ?? 0.5) * (cue.gain ?? 1)
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null
  if (pan) {
    pan.pan.value = cue.pan ?? 0
    src.connect(g).connect(pan).connect(master)
  } else {
    src.connect(g).connect(master)
  }
  src.start(when, clip.offset)
  return { src, g }
}

/* Renders the whole cue list to an AudioBuffer in one pass, for muxing into
   the exported MP4. The reel loops, so the track is exactly `duration` long
   and whatever is still ringing at the end is cut — the same thing the live
   player does on a loop wrap — with a short fade so the cut cannot click. */
export async function renderCueTrack(cues, duration, sampleRate = 48000) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext
  if (!Offline || !cues?.length || !(duration > 0)) return null

  const ctx = new Offline(2, Math.ceil(duration * sampleRate), sampleRate)
  const master = buildChain(ctx)
  const clips = await loadClips(ctx)

  for (const cue of cues) {
    const clip = clips[cue.bus]
    if (!clip || cue.t >= duration) continue
    scheduleCue(ctx, master, clip, cue, Math.max(0, cue.t))
  }

  const fade = Math.min(0.05, duration / 4)
  master.gain.setValueAtTime(MASTER_GAIN, Math.max(0, duration - fade))
  master.gain.linearRampToValueAtTime(0, duration)

  return ctx.startRendering()
}

/* One AudioContext for the page, built lazily so nothing is created for a
   visitor who never reaches the reel. */
function createPlayer() {
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  const ctx = new Ctx()
  const master = buildChain(ctx)

  let buffers = {}
  const ready = loadClips(ctx)
    .then((b) => { buffers = b })
    .catch((err) => console.warn('[swarm-audio] decode failed', err))

  // Voices still sounding, so a loop or a scrub can cut them
  const live = new Set()

  return {
    ctx,
    ready,
    arm: () => (ctx.state === 'suspended' ? ctx.resume() : Promise.resolve()),
    setMuted: (m) => {
      // Short ramp rather than a jump, or muting mid-click pops
      master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.setTargetAtTime(m ? 0 : MASTER_GAIN, ctx.currentTime, 0.015)
    },
    fire: (cue) => {
      const clip = buffers[cue.bus]
      if (!clip || ctx.state !== 'running') return
      const voice = scheduleCue(ctx, master, clip, cue, 0)
      live.add(voice)
      voice.src.onended = () => live.delete(voice)
    },
    /* Cut whatever is still ringing. The long samples outlast the beat they
       belong to — the outro's typing bed runs past the end of the reel — and
       hearing the previous pass underneath a restarted build is wrong in a
       way a tail bleeding into the next scene is not. Faded, not cut dead. */
    stopAll: () => {
      const now = ctx.currentTime
      for (const voice of live) {
        try {
          voice.g.gain.cancelScheduledValues(now)
          voice.g.gain.setTargetAtTime(0, now, 0.02)
          voice.src.stop(now + 0.12)
        } catch { /* already finished */ }
      }
      live.clear()
    },
    close: () => ctx.close().catch(() => {}),
  }
}

/* Drives the cue list off the reel's own `t`. Call it with the same value the
   visuals render from and it stays in sync by construction. */
export function useSwarmAudio({
  plan,
  t,
  playing,
  muted,
  until = Infinity,
  planAt = 0,
  enabled = true,
  chromeAt = null,
  chromeOutAt = null,
  hifiAt = null,
  outroAt = null,
  chimeAt = null,
  montageAt = null,
}) {
  const playerRef = useRef(null)
  const prevRef = useRef(0)
  const idxRef = useRef(0)
  const wallRef = useRef(0)

  const cues = useMemo(
    () => finalize([
      ...buildSwarmCues(plan, until, planAt),
      ...buildBeatCue('chrome', chromeAt),
      ...buildBeatCue('pop', hifiAt),
      ...buildBeatCue('chime', chimeAt),
      ...buildBeatCue('montage', montageAt),
      ...buildOutroCues(outroAt),
      // The frame clears on the sample it arrived on
      ...buildBeatCue('chrome', chromeOutAt),
    ]),
    [plan, until, planAt, chromeAt, chromeOutAt, hifiAt, chimeAt, montageAt, outroAt],
  )

  // Built on the first arm() rather than on mount, so no context exists until
  // the visitor has actually interacted
  const arm = useCallback(() => {
    if (!playerRef.current) playerRef.current = createPlayer()
    playerRef.current?.arm()
  }, [])

  useEffect(() => {
    const onGesture = () => arm()
    window.addEventListener('pointerdown', onGesture)
    window.addEventListener('keydown', onGesture)
    return () => {
      window.removeEventListener('pointerdown', onGesture)
      window.removeEventListener('keydown', onGesture)
    }
  }, [arm])

  useEffect(() => () => playerRef.current?.close(), [])

  useEffect(() => { playerRef.current?.setMuted(muted) }, [muted])

  /* Fire whatever the playhead crossed this frame. Runs on every render while
     the clock is moving, which is once per animation frame. */
  useEffect(() => {
    const prev = prevRef.current
    prevRef.current = t
    const now = performance.now()
    const wall = (now - wallRef.current) / 1000
    wallRef.current = now

    const player = playerRef.current
    if (!player || !enabled || !playing || muted || !cues.length) {
      // Keep the cursor into the cue list honest while silent, so unmuting
      // mid-reel does not replay everything up to here
      idxRef.current = cues.findIndex((c) => c.t > t)
      if (idxRef.current < 0) idxRef.current = cues.length
      return
    }

    // A loop wrap or a scrub: cut what is still ringing from where the
    // playhead used to be, then re-point at it without firing
    const outran = t - prev > wall * MAX_SPEED + JITTER_ALLOWANCE
    if (t < prev || (t - prev > SEEK_JUMP && outran)) {
      player.stopAll()
      idxRef.current = cues.findIndex((c) => c.t > t)
      if (idxRef.current < 0) idxRef.current = cues.length
      return
    }

    let i = idxRef.current
    while (i < cues.length && cues[i].t <= t) {
      if (!DROPPABLE.has(cues[i].bus) || t - cues[i].t <= STALE) player.fire(cues[i])
      i++
    }
    idxRef.current = i
  }, [t, playing, muted, cues, enabled])

  // Dev handle for placing a cue by ear: window.__swarmCues lists every hit
  if (import.meta.env.DEV) window.__swarmCues = cues

  // `cues` is what the export renders offline, so the MP4 carries this mix
  return { arm, cues, cueCount: cues.length }
}
