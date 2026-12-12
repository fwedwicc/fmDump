import React, { useEffect, useRef } from 'react'
import { motion, useMotionValue } from 'framer-motion'

/* Cursor shapes and hotspots ported from Swarm Rebuild. The SVG rotates to the
   direction of travel and shrinks on a click; the name tag does not, so it
   stays readable — same split as the original. */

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

// Stage is 1080 wide, so the original's 28px cursor is scaled up to read in frame
const SIZE = 46
const K = SIZE / 28

const SwarmCursor = ({ x, y, press = 0, shape = 'arrow', color = '#101012', label, visible = true }) => {
  const rot = useMotionValue(0)
  const last = useRef({ x, y, a: 0 })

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
      {/* Label is the Figma frame's cursor-container (node 1385:815), verbatim:
          47px tall, 18px side padding, 16px radius, neutral/800 on a tight
          16px shadow, Inter Medium 20px. Its fill is fixed rather than
          following the cursor colour, which is how the design has it. */}
      {label && (
        <div
          className='absolute left-[26px] top-[30px] flex h-[47px] items-center overflow-clip px-[18px] py-[22px] rounded-[16px]'
          style={{ background: '#262626', boxShadow: '0px 9px 16px 0px #00000029' }}
        >
          <span
            className='text-box-trim shrink-0 text-[20px] font-medium leading-[normal] not-italic whitespace-nowrap'
            style={{ fontFamily: 'Inter, sans-serif', color: '#fafafa' }}
          >
            {label}
          </span>
        </div>
      )}
    </motion.div>
  )
}

export default SwarmCursor
