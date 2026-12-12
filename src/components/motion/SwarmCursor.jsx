import React, { useEffect } from 'react'
import { motion, useSpring } from 'framer-motion'

// Travel feel of the cursor. Low stiffness + mid damping reads as a smooth,
// slightly lazy glide instead of a snap, which is what sells the "swarm" look.
const TRAVEL = { stiffness: 82, damping: 17, mass: 1.05, restDelta: 0.01 }

const SwarmCursor = ({ x, y, color, label = 'fwedwicc', visible = true }) => {
  const sx = useSpring(x, TRAVEL)
  const sy = useSpring(y, TRAVEL)

  useEffect(() => { sx.set(x) }, [x, sx])
  useEffect(() => { sy.set(y) }, [y, sy])

  return (
    <motion.div
      style={{ position: 'absolute', left: 0, top: 0, x: sx, y: sy, zIndex: 80, pointerEvents: 'none' }}
      initial={false}
      animate={{ opacity: visible ? 1 : 0, scale: visible ? 1 : 0.65 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <svg
        width='28' height='32' viewBox='0 0 16 18' fill='none'
        style={{ filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.28))' }}
      >
        <path
          d='M1.2 1.1 L1.2 15.5 L5.1 11.9 L7.5 16.9 L10.2 15.6 L7.8 10.8 L12.9 10.5 Z'
          fill={color} stroke='#ffffff' strokeWidth='1.2' strokeLinejoin='round'
        />
      </svg>
      <div
        style={{ background: color }}
        className='absolute left-[21px] top-[26px] px-2 py-[4px] rounded-[8px] shadow-md shadow-black/15'
      >
        <span className='text-white text-[13px] font-semibold leading-none tracking-tight whitespace-nowrap'>
          {label}
        </span>
      </div>
    </motion.div>
  )
}

export default SwarmCursor
