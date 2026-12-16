import React, { useEffect, useLayoutEffect, useRef } from 'react'
import { motion, useMotionValue } from 'framer-motion'

const ARROW_D =
  'M4.6 3.9 C4.2 3.1 4.9 2.4 5.7 2.8 L20.6 9.4 C21.5 9.8 21.4 11.1 20.4 11.3 L13.9 12.9 C13.4 13 13 13.4 12.9 13.9 L11.3 20.4 C11.1 21.4 9.8 21.5 9.4 20.6 Z'

const HOT = {
  arrow: [5, 3.5],
  dup: [5, 3.5],
  pen: [3, 3],
  'pen-add': [3, 3],
  cross: [12, 12],
}

const cursorPaths = (shape, c) => {
  const st = { stroke: '#fff', strokeWidth: 1.5, strokeLinejoin: 'round' }
  switch (shape) {
    case 'dup':
      return (
        <>
          <path d={ARROW_D} transform='translate(4 3.5)' fill='#fff' stroke={c} strokeWidth={1.3} strokeLinejoin='round' />
          <path d={ARROW_D} fill={c} {...st} />
        </>
      )
    case 'pen':
    case 'pen-add':
      return (
        <>
          <path d='M17.4 10.6 L20.6 13.8 L13.8 20.6 L10.6 17.4 Z' fill={c} {...st} />
          <path d='M3 3 L13.1 6.3 L17.4 10.6 L10.6 17.4 L6.3 13.1 Z' fill={c} {...st} />
          <path d='M3.6 3.6 L8.9 8.9' stroke='#fff' strokeWidth={1.2} strokeLinecap='round' />
          <circle cx='10.2' cy='10.2' r='1.75' fill='none' stroke='#fff' strokeWidth={1.2} />
          {shape === 'pen-add' && (
            <g strokeLinecap='round'>
              <path d='M23 19.5 V26.5 M19.5 23 H26.5' stroke='#fff' strokeWidth={3.4} />
              <path d='M23 19.5 V26.5 M19.5 23 H26.5' stroke='#1E1E1E' strokeWidth={1.3} />
            </g>
          )}
        </>
      )
    case 'cross':
      return (
        <g strokeLinecap='round'>
          <path d='M12 3.5 V20.5 M3.5 12 H20.5' stroke='#fff' strokeWidth={3.6} />
          <path d='M12 3.5 V20.5 M3.5 12 H20.5' stroke={c} strokeWidth={1.5} />
        </g>
      )
    default:
      return <path d={ARROW_D} fill={c} {...st} />
  }
}

const SIZE = 46
const K = SIZE / 28

const TAG_W = 42 // rad/s
const TAG_Z = 0.38 // damping ratio
const TAG_STIFF = TAG_W * TAG_W
const TAG_DAMP = 2 * TAG_Z * TAG_W
const TAG_MAX = 70 // px of trail, clamped
const TAG_STEP = 1 / 120 // integration sub-step
// A backwards or outsized jump in `t` is a scrub or a loop wrap, not motion
const TAG_RESET = 0.25

const SwarmCursor = ({ x, y, press = 0, shape = 'arrow', color = '#101012', label, clock = null, visible = true }) => {
  const rot = useMotionValue(0)
  const last = useRef({ x, y, a: 0 })
  const tagX = useMotionValue(0)
  const tagY = useMotionValue(0)
  const tag = useRef({ x, y, vx: 0, vy: 0, t: null })

  useLayoutEffect(() => {
    if (clock == null) return
    const s = tag.current

    // First frame, a scrub, or the loop wrapping: sit on the cursor
    if (s.t == null || clock < s.t || clock - s.t > TAG_RESET) {
      s.x = x; s.y = y; s.vx = 0; s.vy = 0; s.t = clock
      tagX.set(0)
      tagY.set(0)
      return
    }

    const dt = clock - s.t
    s.t = clock
    const steps = Math.min(16, Math.max(1, Math.ceil(dt / TAG_STEP)))
    const h = dt / steps
    for (let i = 0; i < steps; i++) {
      s.vx += (TAG_STIFF * (x - s.x) - TAG_DAMP * s.vx) * h
      s.vy += (TAG_STIFF * (y - s.y) - TAG_DAMP * s.vy) * h
      s.x += s.vx * h
      s.y += s.vy * h
    }

    const dx = s.x - x
    const dy = s.y - y
    const d = Math.hypot(dx, dy)
    const k = d > 1e-3 ? (TAG_MAX * Math.tanh(d / TAG_MAX)) / d : 1
    tagX.set(dx * k)
    tagY.set(dy * k)
  }, [x, y, clock, tagX, tagY])

  useEffect(() => {
    const dx = x - last.current.x
    const dy = y - last.current.y
    last.current.x = x
    last.current.y = y
    // Below ~0.5px/frame the heading is noise — keep the last angle
    if (Math.hypot(dx, dy) < 0.5) return
    const target = (Math.atan2(dy, dx) * 180) / Math.PI + 128
    const d = ((((target - last.current.a + 540) % 360) + 360) % 360) - 180
    last.current.a += d * 0.13 // ~dt*8 at 60fps, same lerp as the original
    rot.set(last.current.a)
  }, [x, y, rot])

  const [hx, hy] = HOT[shape] || HOT.arrow

  return (
    <motion.div
      style={{ position: 'absolute', left: 0, top: 0, x, y, zIndex: 80, pointerEvents: 'none' }}
      initial={false}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <motion.svg
        width={SIZE}
        height={SIZE}
        viewBox='0 0 28 28'
        style={{
          position: 'absolute',
          overflow: 'visible',
          rotate: rot,
          x: -hx * K,
          y: -hy * K,
          scale: 1 - press * 0.12,
          transformOrigin: `${hx * K}px ${hy * K}px`,
          filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.28))',
        }}
      >
        {cursorPaths(shape, color)}
      </motion.svg>
      {label && (
        <motion.div className='absolute left-[26px] top-[30px] flex h-[47px] items-center overflow-clip px-[18px] py-[22px] rounded-[16px] bg-[#262626] shadow-lg shadow-neutral-700/20' style={{ x: tagX, y: tagY }}>
          <span className='text-box-trim shrink-0 text-[20px] font-medium leading-[normal] not-italic text-[#fafafa] whitespace-nowrap inter-font'>
            {label}
          </span>
        </motion.div>
      )}
    </motion.div>
  )
}

export default SwarmCursor
