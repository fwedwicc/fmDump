import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } from 'react'
import { SwarmCursor, SwarmOverlay, FrameChrome, Outro, SideBlur } from '..'
import Lofi001 from './Lofi001'
import { buildSwarmPlan, sampleCursor, sampleText } from '../swarmPlan'
import {
  clamp01,
  mix,
  smoothstep,
  easeInOutCubic,
  easeOutCubic,
  easeOutBackWith,
  figmaSpring,
  SPRING_DUR,
  firstLand,
  springLand,
  integrateSpeed,
} from '../easing'
import { useSwarmAudio } from '../swarmAudio'
import { Stage001 } from './stage'
import { UI001 } from '../../dumps/001'

const { w: STAGE_W, h: STAGE_H } = Stage001

const SIDE_BLUR = 34
const SIDE_LAYERS = [
  { blur: 0.3, reach: 38 },
  { blur: 0.62, reach: 26 },
  { blur: 1, reach: 15 },
]

const BAND_TOP = 400
const BAND_H = 1190

const DEV_W = 384
const DEV_H = 455
const DEV_CX = STAGE_W / 2
const DEV_CY = BAND_TOP + BAND_H / 2
const LOFI_SCALE = 2.15
const HIFI_SCALE = 2.08

const CURSOR_COLOR = '#101012'
const CURSOR_LABEL = 'fwedwicc'

const HOME = [
  [-240, 380],
  [1230, 620],
  [1210, 1700],
  [-250, 1560],
]

const IDLE_BOX = { x0: 170, x1: 920, y0: 560, y1: 1430 }

const TASKS = [
  { key: 'card', type: 'rect' },

  { key: 'appIcon', type: 'rect', after: ['card'] },
  { key: 'gloss', type: 'rect', after: ['appIcon'] },
  { key: 'iconApple', type: 'rect', after: ['appIcon'] },
  { key: 'dateChip', type: 'dup', from: 'appIcon' },
  { key: 'monthBand', type: 'rect', after: ['dateChip'] },
  { key: 'txtMonth', type: 'text', text: 'JAN', after: ['monthBand'] },
  { key: 'dateDay', type: 'text', text: '14', after: ['dateChip'] },
  { key: 'dateDow', type: 'text', text: 'Mon', after: ['dateChip'] },

  { key: 'company', type: 'text', text: 'Apple', after: ['card'] },
  { key: 'posted', type: 'text', text: '7 days ago', after: ['card'] },
  { key: 'role', type: 'text', text: 'Senior Design Engineer', after: ['card'] },
  { key: 'chipType', type: 'rect', after: ['card'] },
  { key: 'txtType', type: 'text', text: 'Full-time', after: ['chipType'] },
  { key: 'chipMode', type: 'dup', from: 'chipType' },
  { key: 'txtMode', type: 'text', text: 'Hybrid mode', after: ['chipMode'] },

  { key: 'payRow', type: 'rect', after: ['card'] },
  { key: 'pay', type: 'text', text: '$480k', after: ['payRow'] },
  { key: 'payUnit', type: 'text', text: '/year', after: ['payRow'] },
  { key: 'loc', type: 'text', text: 'Bay Area, CA', after: ['payRow'] },

  { key: 'btnOuter', type: 'rect', after: ['card'] },
  { key: 'btnMid', type: 'rect', after: ['btnOuter'] },
  { key: 'btnInner', type: 'rect', after: ['btnMid'] },
  { key: 'glowTop', type: 'rect', after: ['btnInner'] },
  { key: 'glowR1', type: 'rect', after: ['btnInner'] },
  { key: 'glowR2', type: 'rect', after: ['btnInner'] },
  { key: 'txtApply', type: 'text', text: 'Apply now', after: ['btnInner'] },
]

const SCENE_NAMES = ['Swarm rebuild', 'Hi-fi reveal', 'Montage tilt', 'Outro']

const HIFI_LEN = 3
const MONTAGE_LEN = 3.38
const MONTAGE_SFX_LEAD = 0.156
const MONTAGE_PACE = 4.4
const OUTRO_DELAY = 0.12

const LEAD_IN = 0.5
const CHROME_AT = LEAD_IN + 0.25
const FOOTER_DAMP = 1.3

const CHROME_POP_AT = CHROME_AT + Math.min(springLand(), springLand(FOOTER_DAMP)) * SPRING_DUR

const EXIT_LAND = Math.max(springLand(), springLand(FOOTER_DAMP)) * SPRING_DUR
const EXIT_TAIL = 0.25
const OUTRO_HOLD = 1.1
const EXIT_AT = OUTRO_DELAY + SPRING_DUR + OUTRO_HOLD
const OUTRO_LEN = EXIT_AT + EXIT_LAND + EXIT_TAIL

const HIFI_GAP = 0.15

const GROW_CHIME_LEAD = 0.024
const GROW_DUR = 0.7
const BIG_HOLD = 0.3
const SETTLE_DUR = 0.68
const FADE_DELAY = 0.13
const FADE_DUR = 0.22
const BIG_SCALE = 2.4
const BACK = 2.2
const easeOutBack = easeOutBackWith(BACK)
const SETTLE_LAND = firstLand(easeOutBack) * SETTLE_DUR

const MONTAGE_FAST_FROM = 0.29
const MONTAGE_FAST_TO = 0.64
const MONTAGE_SPEED = { open: 0.75, fast: 2.85, tail: 0.5 }

const montageSpeed = (p) => {
  const v =
    MONTAGE_SPEED.open +
    (MONTAGE_SPEED.fast - MONTAGE_SPEED.open) * smoothstep(MONTAGE_FAST_FROM - 0.05, MONTAGE_FAST_FROM + 0.06, p) +
    (MONTAGE_SPEED.tail - MONTAGE_SPEED.fast) * smoothstep(MONTAGE_FAST_TO - 0.05, MONTAGE_FAST_TO + 0.06, p)
  return v * smoothstep(0, 0.07, p) * (1 - smoothstep(0.92, 1, p))
}

const montageEase = integrateSpeed(montageSpeed)

const toStage = ([lx, ly], scale) => [
  DEV_CX + (lx - DEV_W / 2) * scale,
  DEV_CY + (ly - DEV_H / 2) * scale,
]

const Reel001 = ({ t, playing, muted, exporting, onTimeline }) => {
  const [rects, setRects] = useState(null)

  const deviceRef = useRef(null)

  const measure = useCallback(() => {
    const dev = deviceRef.current
    if (!dev) return false
    const db = dev.getBoundingClientRect()
    if (!db.width) return false
    const k = db.width / DEV_W

    const local = {}
    dev.querySelectorAll('[data-k]').forEach((el) => {
      const r = el.getBoundingClientRect()
      const box = { x: (r.left - db.left) / k, y: (r.top - db.top) / k, w: r.width / k, h: r.height / k }
      const prev = local[el.dataset.k]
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
        timer = setTimeout(measure, 600)
        return
      }
      if (tries++ < 40) timer = setTimeout(attempt, 50)
    }
    raf = requestAnimationFrame(() => { raf = requestAnimationFrame(attempt) })
    return () => { cancelAnimationFrame(raf); clearTimeout(timer) }
  }, [measure])

  const plan = useMemo(() => {
    if (!rects) return null
    if (import.meta.env.DEV) {
      const anchors = new Set(Object.keys(rects))
      const planned = new Set(TASKS.map((t) => t.key))
      const unbuilt = [...anchors].filter((k) => !planned.has(k))
      const orphan = [...planned].filter((k) => !anchors.has(k))
      if (unbuilt.length) console.warn('[swarm] elements with no task:', unbuilt)
      if (orphan.length) console.warn('[swarm] tasks with no element:', orphan)
    }
    return buildSwarmPlan({ rects, tasks: TASKS, home: HOME, idleBox: IDLE_BOX, seed: 11, tempo: 2.4 })
  }, [rects])

  const SCENES = useMemo(() => {
    const swarmEnd = plan ? LEAD_IN + plan.duration + HIFI_GAP : 9
    let at = swarmEnd
    const bounds = [HIFI_LEN, MONTAGE_LEN, OUTRO_LEN].reduce((acc, len) => {
      at += len
      return [...acc, at]
    }, [swarmEnd])
    return SCENE_NAMES.map((name, i) => ({ name, from: i === 0 ? 0 : bounds[i - 1], to: bounds[i] }))
  }, [plan])
  const TOTAL = SCENES[SCENES.length - 1].to

  const buildT = t - LEAD_IN

  const revealedKey = useMemo(() => {
    if (!plan) return ''
    return Object.entries(plan.elements)
      .filter(([, el]) => buildT >= el.styledAt)
      .map(([k]) => k)
      .join(',')
  }, [plan, buildT])
  const revealed = useMemo(() => new Set(revealedKey ? revealedKey.split(',') : []), [revealedKey])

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

  const revealAt = SCENES[1].from
  const settleAt = revealAt + GROW_DUR + BIG_HOLD
  const grow = easeInOutCubic(clamp01((t - revealAt) / GROW_DUR))
  const settle = clamp01((t - settleAt) / SETTLE_DUR)
  const hifi = easeOutCubic(clamp01((t - (settleAt + FADE_DELAY)) / FADE_DUR))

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

  const timeline = useMemo(
    () => ({ scenes: SCENES, total: TOTAL, cues, ready: !!plan }),
    [SCENES, TOTAL, cues, plan],
  )
  useEffect(() => { onTimeline(timeline) }, [onTimeline, timeline])

  const devScale = settle > 0
    ? mix(BIG_SCALE, HIFI_SCALE, easeOutBack(settle))
    : mix(LOFI_SCALE, BIG_SCALE, grow)

  const montage = montageEase((t - SCENES[2].from) / MONTAGE_PACE)
  const outro = t >= SCENES[3].from ? 1 : 0

  const cameraTransform = `perspective(2400px) translate3d(${-110 * montage}px, ${-54 * montage}px, 0) rotateX(${5 * montage}deg) rotateY(${9 * montage}deg) rotateZ(${-17 * montage}deg) scale(${mix(1, 1.52, montage)})`

  const exitAt = SCENES[3].from + EXIT_AT
  const exitU = clamp01((t - exitAt) / SPRING_DUR)
  const leaving = t >= exitAt

  const chromeU = clamp01((t - CHROME_AT) / SPRING_DUR)
  const chromeEnter = leaving ? 1 - figmaSpring(exitU) : figmaSpring(chromeU)
  const footerEnter = leaving ? 1 - figmaSpring(exitU, FOOTER_DAMP) : figmaSpring(chromeU, FOOTER_DAMP)
  const outroEnter = leaving
    ? 1 - figmaSpring(exitU)
    : figmaSpring(clamp01((t - (SCENES[3].from + OUTRO_DELAY)) / SPRING_DUR))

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
      {(!rects || hifi < 1) && (
        <div className='absolute inset-0' style={{ opacity: 1 - hifi }}>
          <Lofi001 revealed={revealed} typed={typed} typing={typing} />
        </div>
      )}
      {hifi > 0 && (
        <div
          className='absolute inset-0'
          style={{
            opacity: hifi,
            filter: `drop-shadow(0 ${mix(6, 40, hifi)}px ${mix(20, 70, hifi)}px rgba(0,0,0,${0.3 * hifi}))`,
          }}
        >
          <div className='w-sm whitespace-nowrap [&>div]:bg-transparent'>
            <UI001 />
          </div>
        </div>
      )}
    </div>
  )

  const cameraGroup = (
    <div
      className='absolute inset-0'
      style={{ transform: cameraTransform, transformOrigin: 'center center' }}
    >
      {cameraContent}
    </div>
  )

  return (
    <>
      {!outro && cameraGroup}

      {montage > 0.01 && !outro && (
        <SideBlur layers={SIDE_LAYERS} strength={SIDE_BLUR} amount={montage}>
          {cameraGroup}
        </SideBlur>
      )}

      {plan && t < swarmEnd && (
        <SwarmOverlay elements={plan.elements} t={buildT} width={STAGE_W} height={STAGE_H} />
      )}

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
            clock={t}
            visible
          />
        ))}

      {outro > 0 && <Outro enter={outroEnter} />}

      <FrameChrome enter={chromeEnter} footerEnter={footerEnter} label='001 - APPLE CARD' />
    </>
  )
}

export default Reel001
