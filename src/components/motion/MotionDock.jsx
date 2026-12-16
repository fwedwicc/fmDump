import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion, animate, useMotionValue } from 'framer-motion'

/* ------------------------------------------------------------------
   MotionDock
   A messenger-bubble shell: drag it anywhere, let go, and it flies to
   whichever screen edge it was heading for. Position is driven entirely by
   two motion values on a fixed top-left box, so x/y read as plain viewport
   coordinates and the snap is one spring per axis.
   ------------------------------------------------------------------ */

const MARGIN = 16
// Release velocity counts for this many seconds of travel when picking a side,
// so a quick flick lands on the far edge instead of the nearer one.
const THROW = 0.09
const FLICK = 2000 // px/s, the fastest release still read as a throw
const SNAP = { type: 'spring', stiffness: 520, damping: 42, mass: 0.9 }
const STORE = 'motion-dock'

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi)

const readPlace = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '')
    return { side: saved.side === 'left' ? 'left' : 'right', yr: clamp(Number(saved.yr) || 0.5, 0, 1) }
  } catch { return { side: 'right', yr: 0.5 } }
}

const MotionDock = ({ children, className = '' }) => {
  const ref = useRef(null)
  const placeRef = useRef(readPlace())
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const [cons, setCons] = useState({ left: MARGIN, right: MARGIN, top: MARGIN, bottom: MARGIN })

  /* offsetWidth/Height, not the bounding rect: whileDrag scales the node and a
     measured rect would feed that scale back into the constraints. */
  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return null
    const w = el.offsetWidth
    const h = el.offsetHeight
    return {
      w,
      h,
      minX: MARGIN,
      maxX: Math.max(MARGIN, window.innerWidth - w - MARGIN),
      minY: MARGIN,
      maxY: Math.max(MARGIN, window.innerHeight - h - MARGIN),
    }
  }, [])

  const place = useCallback((side, yWanted, animated = true) => {
    const m = measure()
    if (!m) return
    const tx = side === 'left' ? m.minX : m.maxX
    const ty = clamp(yWanted, m.minY, m.maxY)
    placeRef.current = { side, yr: m.maxY > m.minY ? (ty - m.minY) / (m.maxY - m.minY) : 0.5 }
    try { localStorage.setItem(STORE, JSON.stringify(placeRef.current)) } catch { /* private mode */ }
    setCons({ left: m.minX, right: m.maxX, top: m.minY, bottom: m.maxY })
    if (animated) {
      animate(x, tx, SNAP)
      animate(y, ty, SNAP)
    } else {
      x.set(tx)
      y.set(ty)
    }
  }, [measure, x, y])

  // Park it on the stored edge before the first paint, so it never flashes at 0,0.
  useLayoutEffect(() => {
    const m = measure()
    if (!m) return
    const { side, yr } = placeRef.current
    place(side, m.minY + (m.maxY - m.minY) * yr, false)
  }, [measure, place])

  /* The rail grows as the reel reports its scenes, and the viewport moves under
     it on resize. Both re-park it on the same edge at the same relative height. */
  useEffect(() => {
    const reflow = () => {
      const m = measure()
      if (!m) return
      const { side, yr } = placeRef.current
      place(side, m.minY + (m.maxY - m.minY) * yr, false)
    }
    window.addEventListener('resize', reflow)
    const ro = new ResizeObserver(reflow)
    if (ref.current) ro.observe(ref.current)
    return () => {
      window.removeEventListener('resize', reflow)
      ro.disconnect()
    }
  }, [measure, place])

  const onDragEnd = useCallback((_e, info) => {
    const m = measure()
    if (!m) return
    /* A hand flick tops out near 2000px/s; a trackpad flick or a synthetic
       event can report ten times that, and unclamped the throw term would
       decide the side on its own, wherever the panel was let go. */
    const vx = clamp(info.velocity.x, -FLICK, FLICK)
    const vy = clamp(info.velocity.y, -FLICK, FLICK)
    const side = x.get() + m.w / 2 + vx * THROW > window.innerWidth / 2 ? 'right' : 'left'
    place(side, y.get() + vy * THROW)
  }, [measure, place, x, y])

  /* Framer listens for pointerdown on the shell. Swallowing the bubble from any
     real control keeps a slider drag or a select from towing the whole dock —
     the gaps and the grip still start a drag. */
  const guard = useCallback((e) => {
    if (e.target.closest('button, input, select, a, [data-no-drag]')) e.stopPropagation()
  }, [])

  return (
    <motion.div
      ref={ref}
      drag
      dragMomentum={false}
      dragElastic={0.12}
      dragConstraints={cons}
      onDragEnd={onDragEnd}
      whileDrag={{ scale: 1.04 }}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      style={{ x, y, top: 0, left: 0, willChange: 'transform' }}
      className={`fixed z-[200] cursor-grab touch-none select-none active:cursor-grabbing ${className}`}
    >
      <div onPointerDown={guard} className='contents'>{children}</div>
    </motion.div>
  )
}

export default MotionDock
