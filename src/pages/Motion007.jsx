import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { TbSmartHome, TbPlayerPlayFilled, TbPlayerPauseFilled, TbRefresh, TbBookmarkFilled, TbArrowUpRight } from "react-icons/tb"
import FMLogo from '/fm-logo.png'
import Lofi007, { GuideLayer } from '../components/motion/Lofi007'
import SwarmCursor from '../components/motion/SwarmCursor'
import { UI007 } from '../components/dumps/007'

/* ------------------------------------------------------------------
   Motion mockup — 007
   A 1080 x 1920 storyboard for the reel. Four scenes, one clock:
     1. SWARM    lofi wireframe rebuilt by 3 cursors (all "fwedwicc")
     2. HIFI     wireframe cross-fades into the finished UI
     3. MONTAGE  camera tilt with gradual blur on both sides
     4. OUTRO    follow card
   Everything is derived from `t` (seconds), so the timeline scrubs,
   loops and pauses frame-accurately for screen capture.
------------------------------------------------------------------ */

const STAGE_W = 1080
const STAGE_H = 1920

// Single ground color for the whole frame — zinc-100, same as the site body
// background on /view/ui007. Stage, band and outro all share it so there is no
// seam; give BAND_BG its own value if a two-tone canvas is ever wanted back.
const CANVAS_BG = '#F4F4F5'
const BAND_BG = CANVAS_BG

// Canvas band the device sits on
const BAND_TOP = 400
const BAND_H = 1190

// Device box in its own coordinate space, and where it lands on stage
const DEV_W = 448
const DEV_H = 532
const DEV_CX = STAGE_W / 2
const DEV_CY = BAND_TOP + BAND_H / 2
const LOFI_SCALE = 1.78
const HIFI_SCALE = 1.72

const SCENES = [
  { name: 'Swarm rebuild', from: 0, to: 9 },
  { name: 'Hi-fi reveal', from: 9, to: 14 },
  { name: 'Montage tilt', from: 14, to: 19.5 },
  { name: 'Outro', from: 19.5, to: 25.5 },
]
const TOTAL = SCENES[SCENES.length - 1].to

const CURSOR_COLORS = ['#E4873C', '#12B76A', '#7B61FF']
const CURSOR_LABEL = 'fwedwicc'

// Parking spots just outside the device, used before and after the build
const HOME = [[-80, -80], [540, -80], [540, 620]]

// Reveal lands this long after the cursor is sent to the spot
const SETTLE = 0.3

// t: seconds | c: cursor index | p: device-local point | show: wireframe key
const STEPS = [
  { t: 0.40, c: 0, p: [224, 266], show: 'frame' },
  { t: 1.00, c: 1, p: [224, 18], show: 'status' },
  { t: 1.50, c: 2, p: [418, 70], show: 'topicons' },
  { t: 1.90, c: 0, p: [34, 70], show: 'logo' },
  { t: 2.30, c: 1, p: [62, 100], show: 'chipFred' },
  { t: 2.70, c: 2, p: [152, 100], show: 'chipHeart' },
  { t: 3.10, c: 0, p: [410, 100], show: 'collapse' },
  { t: 3.50, c: 1, p: [224, 270], show: 'hero' },
  { t: 4.20, c: 2, p: [105, 392], show: 'card' },
  { t: 4.60, c: 0, p: [100, 420], show: 'rowWater' },
  { t: 4.95, c: 1, p: [100, 445], show: 'rowLight' },
  { t: 5.30, c: 2, p: [100, 470], show: 'rowTemp' },
  { t: 5.80, c: 0, p: [330, 468], show: 'navPill' },
  { t: 6.20, c: 1, p: [224, 516], show: 'navbar' },
  { t: 6.60, c: 2, p: [224, 300], show: 'seam' },
  // Last sweep around the edges, then the swarm leaves
  { t: 7.10, c: 0, p: [10, 10] },
  { t: 7.30, c: 1, p: [438, 10] },
  { t: 7.50, c: 2, p: [438, 522] },
  { t: 8.00, c: 0, p: HOME[0] },
  { t: 8.15, c: 1, p: HOME[1] },
  { t: 8.30, c: 2, p: HOME[2] },
]

// Measurement overlays: [key, visible from, visible until]
const GUIDES = { outer: [0.8, 8.2], top: [1.1, 4.3], content: [3.7, 7.6] }

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const mix = (a, b, p) => a + (b - a) * p

// Device-local point -> stage point (cursors live at stage scale, not device scale)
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

  const tRef = useRef(0)
  const lastRef = useRef(0)

  /* ---------------- clock ---------------- */
  useEffect(() => {
    let raf = 0
    lastRef.current = performance.now()
    const tick = (now) => {
      const dt = (now - lastRef.current) / 1000
      lastRef.current = now
      if (playing) {
        tRef.current = (tRef.current + dt * speed) % TOTAL
        setT(tRef.current)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed])

  const seek = useCallback((v) => {
    const next = Math.max(0, Math.min(TOTAL, v))
    tRef.current = next
    setT(next)
  }, [])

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
      else if (e.key === 'f') setFit((f) => !f)
      else if (e.key === 'ArrowLeft') { setPlaying(false); seek(tRef.current - (e.shiftKey ? 1 : 0.1)) }
      else if (e.key === 'ArrowRight') { setPlaying(false); seek(tRef.current + (e.shiftKey ? 1 : 0.1)) }
      else if (e.key >= '1' && e.key <= '4') { const s = SCENES[Number(e.key) - 1]; if (s) seek(s.from) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [seek])

  /* ---------------- derived timeline state ---------------- */
  const revealedKey = STEPS.filter((s) => s.show && t >= s.t + SETTLE).map((s) => s.show).join(',')
  const revealed = useMemo(() => new Set(revealedKey ? revealedKey.split(',') : []), [revealedKey])

  const hifi = easeInOutCubic(clamp01((t - 9) / 1.0))
  const montage = easeInOutCubic(clamp01((t - 14) / 5.5))
  const outro = clamp01((t - 19.5) / 0.9)

  const devScale = mix(LOFI_SCALE, HIFI_SCALE, hifi)

  const cursorPoints = [0, 1, 2].map((i) => {
    let p = HOME[i]
    for (const s of STEPS) {
      if (s.c !== i || s.t > t) continue
      p = s.p
    }
    return toStage(p, devScale)
  })
  const cursorsVisible = t > 0.1 && t < 8.6

  const guideOn = (k) => t >= GUIDES[k][0] && t < GUIDES[k][1]

  // Camera move for the montage: tilt + push in, with a touch of z-depth
  const cameraTransform = `perspective(2400px) translate3d(${-110 * montage}px, ${-54 * montage}px, 0) rotateX(${5 * montage}deg) rotateY(${9 * montage}deg) rotateZ(${-17 * montage}deg) scale(${mix(1, 1.52, montage)})`

  // Outro pieces come in one after another, still driven by t so scrubbing works
  const outroStep = (i) => clamp01((t - (19.5 + i * 0.13)) / 0.7)

  const sceneIndex = SCENES.findIndex((s) => t >= s.from && t < s.to)

  return (
    <section className='relative h-screen w-full overflow-hidden flex flex-col items-center justify-center bg-zinc-300/60'>
      {/* ------------------------ 1080 x 1920 STAGE ------------------------ */}
      <div
        style={{
          width: STAGE_W,
          height: STAGE_H,
          transform: `scale(${viewScale})`,
          transformOrigin: 'center center',
          position: fit ? 'relative' : 'absolute',
          background: CANVAS_BG,
        }}
        className='shrink-0 overflow-hidden'
      >
        {/* Camera group: canvas band + device move together during the montage */}
        <div
          className='absolute inset-0'
          style={{ transform: cameraTransform, transformOrigin: 'center center', opacity: 1 - outro }}
        >
          {/* Canvas band */}
          <div
            className='absolute left-0 right-0'
            style={{ top: BAND_TOP, height: BAND_H, background: BAND_BG }}
          />

          {/* Device */}
          <div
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
            {/* lo-fi */}
            <div className='absolute inset-0' style={{ opacity: 1 - hifi }}>
              <Lofi007 revealed={revealed} />
              <AnimatePresence>
                {(guideOn('outer') || guideOn('top') || guideOn('content')) && (
                  <GuideLayer key='guides' outer={guideOn('outer')} top={guideOn('top')} content={guideOn('content')} />
                )}
              </AnimatePresence>
            </div>
            {/* hi-fi */}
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
          </div>
        </div>

        {/* Swarm cursors — stage layer, so the name tags keep their real size */}
        {cursorPoints.map(([x, y], i) => (
          <SwarmCursor
            key={i}
            x={x}
            y={y}
            color={CURSOR_COLORS[i]}
            label={CURSOR_LABEL}
            visible={cursorsVisible}
          />
        ))}

        {/* Gradual side blur for the montage */}
        {montage > 0.01 && (
          <>
            <div
              className='pointer-events-none absolute top-0 bottom-0 left-0 z-[70]'
              style={{
                width: 300,
                opacity: montage,
                backdropFilter: `blur(${18 * montage}px)`,
                WebkitBackdropFilter: `blur(${18 * montage}px)`,
                maskImage: 'linear-gradient(to right, #000 0%, rgba(0,0,0,0.75) 35%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to right, #000 0%, rgba(0,0,0,0.75) 35%, transparent 100%)',
              }}
            />
            <div
              className='pointer-events-none absolute top-0 bottom-0 right-0 z-[70]'
              style={{
                width: 300,
                opacity: montage,
                backdropFilter: `blur(${18 * montage}px)`,
                WebkitBackdropFilter: `blur(${18 * montage}px)`,
                maskImage: 'linear-gradient(to left, #000 0%, rgba(0,0,0,0.75) 35%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to left, #000 0%, rgba(0,0,0,0.75) 35%, transparent 100%)',
              }}
            />
          </>
        )}

        {/* ------------------------ OUTRO ------------------------ */}
        {outro > 0 && (
          <div className='absolute inset-0 z-[80] flex flex-col items-center justify-center' style={{ background: CANVAS_BG, opacity: outro }}>
            <div className='flex flex-col items-center -mt-10'>
              {/* App tile — swap FMLogo for the avatar artwork when exporting */}
              <div
                className='flex-center size-[272px] rounded-[68px] bg-[#F6F6F6] shadow-2xl shadow-zinc-400/30'
                style={{ opacity: outroStep(0), transform: `translateY(${mix(28, 0, outroStep(0))}px) scale(${mix(0.92, 1, outroStep(0))})` }}
              >
                <img src={FMLogo} alt='fmDump' className='w-24 h-auto invert' />
              </div>
              <div
                className='mt-14 text-[78px] font-extrabold leading-none tracking-tight text-neutral-900'
                style={{ opacity: outroStep(1), transform: `translateY(${mix(26, 0, outroStep(1))}px)` }}
              >
                Follow for more!
              </div>
              <div
                className='mt-7 text-[36px] leading-none text-neutral-700'
                style={{ opacity: outroStep(2), transform: `translateY(${mix(26, 0, outroStep(2))}px)` }}
              >
                Visit fmDump:
              </div>
              <div
                className='mt-12 flex items-center gap-4 px-12 py-7 rounded-full bg-neutral-900 shadow-xl shadow-neutral-400/40'
                style={{ opacity: outroStep(3), transform: `translateY(${mix(26, 0, outroStep(3))}px) scale(${mix(0.96, 1, outroStep(3))})` }}
              >
                <span className='text-[38px] font-semibold leading-none text-white'>dump.fwedwicc.com</span>
                <TbArrowUpRight className='size-9 stroke-[2.4px] text-white' />
              </div>
            </div>
          </div>
        )}

        {/* ------------------------ FRAME CHROME ------------------------ */}
        <div className='pointer-events-none absolute inset-0 z-[90]'>
          <img src={FMLogo} alt='fm' className='absolute left-1/2 -translate-x-1/2 top-[62px] w-[34px] h-auto invert' />
          <div className='absolute left-[62px] bottom-[62px] flex items-center gap-4 bg-white rounded-[28px] pl-4 pr-9 py-4 shadow-lg shadow-zinc-300/60'>
            <div className='flex-center size-[52px] rounded-[18px] bg-neutral-900'>
              <img src={FMLogo} alt='fm' className='w-4 h-auto' />
            </div>
            <div className='space-y-1.5'>
              <p className='text-[21px] font-bold leading-none text-neutral-900'>Frederick Moreno</p>
              <p className='text-[18px] leading-none text-neutral-500'>fwedwicc.com</p>
            </div>
          </div>
          <div className='absolute right-[62px] bottom-[72px] flex items-center gap-3 bg-white rounded-[22px] px-7 py-5 shadow-lg shadow-zinc-300/60'>
            <TbBookmarkFilled className='size-6 text-neutral-900' />
            <p className='text-[20px] leading-none tracking-wide text-neutral-900'>007 - GARDENING UI</p>
          </div>
        </div>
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
            {t.toFixed(2)}s / {TOTAL}s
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
          <button onClick={() => setFit((f) => !f)} className='px-2.5 py-2 rounded-lg border border-zinc-200 text-[11px] leading-none cursor-pointer'>
            {fit ? 'Fit' : '1:1'}
          </button>
          <button onClick={() => setClean(true)} className='px-2.5 py-2 rounded-lg border border-zinc-200 text-[11px] leading-none cursor-pointer'>
            Clean (H)
          </button>
          <Link to='/' className='flex-center size-9 rounded-xl border border-zinc-200'>
            <TbSmartHome className='size-4' />
          </Link>
        </motion.div>
      )}
      {!clean && (
        <p className='fixed top-4 left-1/2 -translate-x-1/2 z-[200] text-[11px] text-zinc-500'>
          {SCENES[sceneIndex]?.name ?? 'Loop'} — space play/pause · ←/→ step · 1-4 scenes · F fit · H clean
        </p>
      )}
    </section>
  )
}

export default Motion007
