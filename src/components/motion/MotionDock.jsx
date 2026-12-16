import React, { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useSpring } from 'framer-motion'
import { DockContext } from './dockContext.js'

const MARGIN = 16
const THROW = 0.09
const FLICK = 2000
const LAG = { stiffness: 400, damping: 42, mass: 1, restDelta: 0.001 }
const STORE = 'motion-dock'

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi)

export const DockHandle = ({ className = '' }) => {
  const { start } = useContext(DockContext)
  return (
    <span
      onPointerDown={start}
      className={`flex w-full shrink-0 cursor-grab touch-none justify-center py-1 active:cursor-grabbing ${className}`}
    >
      <span className='h-1 w-5 rounded-full bg-neutral-600' />
    </span>
  )
}

const readPlace = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '')
    return { side: saved.side === 'left' ? 'left' : 'right', yr: clamp(Number(saved.yr) || 0.5, 0, 1) }
  } catch { return { side: 'right', yr: 0.5 } }
}

const MotionDock = ({ children, className = '' }) => {
  const ref = useRef(null)
  const placeRef = useRef(readPlace())
  const grab = useRef(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, LAG)
  const sy = useSpring(y, LAG)
  const [side, setSide] = useState(placeRef.current.side)
  const [dragging, setDragging] = useState(false)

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

  const park = useCallback((next, yWanted, instant = false) => {
    const m = measure()
    if (!m) return
    const tx = next === 'left' ? m.minX : m.maxX
    const ty = clamp(yWanted, m.minY, m.maxY)
    setSide(next)
    placeRef.current = { side: next, yr: m.maxY > m.minY ? (ty - m.minY) / (m.maxY - m.minY) : 0.5 }
    try { localStorage.setItem(STORE, JSON.stringify(placeRef.current)) } catch { /* private mode */ }
    x.set(tx)
    y.set(ty)
    if (instant) { sx.jump(tx); sy.jump(ty) }
  }, [measure, x, y, sx, sy])

  const reflow = useCallback((instant = true) => {
    const m = measure()
    if (!m) return
    const { side: saved, yr } = placeRef.current
    park(saved, m.minY + (m.maxY - m.minY) * yr, instant)
  }, [measure, park])

  useLayoutEffect(() => { reflow() }, [reflow])

  useEffect(() => {
    const onReflow = () => reflow()
    window.addEventListener('resize', onReflow)
    const ro = new ResizeObserver(onReflow)
    if (ref.current) ro.observe(ref.current)
    return () => {
      window.removeEventListener('resize', onReflow)
      ro.disconnect()
    }
  }, [reflow])

  const start = useCallback((e) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    grab.current = { id: e.pointerId, dx: e.clientX - x.get(), dy: e.clientY - y.get(), el: e.currentTarget }
    setDragging(true)
  }, [x, y])

  useEffect(() => {
    if (!dragging) return
    const move = (e) => {
      const g = grab.current
      const m = measure()
      if (!g || !m || e.pointerId !== g.id) return
      x.set(clamp(e.clientX - g.dx, m.minX, m.maxX))
      y.set(clamp(e.clientY - g.dy, m.minY, m.maxY))
    }
    const end = (e) => {
      const g = grab.current
      if (!g || e.pointerId !== g.id) return
      g.el.releasePointerCapture?.(g.id)
      grab.current = null
      setDragging(false)
      const m = measure()
      if (!m) return
      const vx = clamp(x.getVelocity(), -FLICK, FLICK)
      const vy = clamp(y.getVelocity(), -FLICK, FLICK)
      park(x.get() + m.w / 2 + vx * THROW > window.innerWidth / 2 ? 'right' : 'left', y.get() + vy * THROW)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
  }, [dragging, measure, park, x, y])

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: dragging ? 1.03 : 1 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      style={{ x: sx, y: sy, top: 0, left: 0, willChange: 'transform' }}
      className={`fixed z-[200] select-none ${className}`}
    >
      <DockContext.Provider value={{ side, start }}>{children}</DockContext.Provider>
    </motion.div>
  )
}

export default MotionDock
