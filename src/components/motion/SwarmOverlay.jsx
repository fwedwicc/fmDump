import React from 'react'
import { BLUE, RED, sampleElement } from './swarmPlan'

/* The tool chrome the swarm leaves behind while it works: the gray placeholder
   a box is dragged out of, the Figma-style selection with corner handles, the
   live W x H badge, the pen-tool polyline and the red spacing measure on a
   duplicate. Drawn in stage space so the chrome keeps its size no matter how
   far the device itself is scaled up.

   Sizes are the original's, scaled for a 1080-wide frame. */

const STROKE = 2
const HANDLE = 12
const PLACEHOLDER = '#D8D8D8'

const Badge = ({ x, y, color, children }) => (
  <div
    className='absolute px-2 py-[3px] rounded-[3px] font-semibold tabular-nums whitespace-nowrap'
    style={{ left: x, top: y, transform: 'translateX(-50%)', background: color, color: '#fff', fontSize: 20, lineHeight: '26px' }}
  >
    {children}
  </div>
)

const Handles = ({ b, color }) =>
  [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(([hx, hy], i) => (
    <rect
      key={i}
      x={hx - HANDLE / 2} y={hy - HANDLE / 2}
      width={HANDLE} height={HANDLE}
      fill='#fff' stroke={color} strokeWidth={STROKE}
    />
  ))

const SwarmOverlay = ({ elements, t, width, height }) => {
  const shapes = []
  const badges = []

  for (const [key, el] of Object.entries(elements)) {
    const s = sampleElement(el, t)
    if (!s || s.done) continue

    if (el.kind === 'line') {
      // Pen tool: anchor down, rubber band out to the cursor, anchor down
      const a = el.a
      const b = { x: el.a.x + (el.b.x - el.a.x) * s.e, y: el.a.y + (el.b.y - el.a.y) * s.e }
      shapes.push(
        <g key={key}>
          <polyline points={`${a.x},${a.y} ${b.x},${b.y}`} fill='none' stroke={BLUE} strokeWidth={STROKE} />
          <circle cx={a.x} cy={a.y} r={5} fill='#fff' stroke={BLUE} strokeWidth={STROKE} />
          {s.e >= 1 && <circle cx={b.x} cy={b.y} r={5} fill='#fff' stroke={BLUE} strokeWidth={STROKE} />}
        </g>,
      )
      continue
    }

    if (el.kind === 'dup') {
      // Alt-drag: master stays selected, a ghost of it rides to the new slot
      const m = el.from
      const r = el.rect
      const g = { x: m.x + (r.x - m.x) * s.e, y: m.y + (r.y - m.y) * s.e, w: m.w, h: m.h }
      const gap = Math.round(Math.abs(r.y - (m.y + m.h)))
      shapes.push(
        <g key={key}>
          <rect x={m.x} y={m.y} width={m.w} height={m.h} fill='none' stroke={BLUE} strokeWidth={STROKE} />
          {!s.styled && <rect x={g.x} y={g.y} width={g.w} height={g.h} fill={PLACEHOLDER} opacity={0.85} />}
          <rect x={g.x} y={g.y} width={g.w} height={g.h} fill='none' stroke={RED} strokeWidth={STROKE} />
          <line x1={m.x + m.w / 2} y1={m.y + m.h} x2={m.x + m.w / 2} y2={g.y} stroke={RED} strokeWidth={STROKE} />
          <Handles b={g} color={RED} />
        </g>,
      )
      if (s.e > 0.15) badges.push(<Badge key={key} x={m.x + m.w / 2 + 34} y={(m.y + m.h + g.y) / 2 - 13} color={RED}>{gap}</Badge>)
      continue
    }

    if (el.kind === 'text') {
      // A short label is clicked, a long one gets a text box dragged out.
      // Either way the selection stays up while the characters are typed.
      const r = el.rect
      const b = el.small ? r : { x: r.x, y: r.y, w: r.w * s.e, h: r.h * s.e }
      shapes.push(
        <g key={key}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} fill='none' stroke={BLUE} strokeWidth={STROKE} />
          {!el.small && <Handles b={b} color={BLUE} />}
        </g>,
      )
      if (!el.small && s.e < 1 && b.w > 1) {
        badges.push(
          <Badge key={key} x={b.x + b.w / 2} y={b.y + b.h + 14} color={BLUE}>
            {Math.round(b.w)} × {Math.round(b.h)}
          </Badge>,
        )
      }
      continue
    }

    // rect: a gray box grows out from the top-left under the crosshair
    const r = el.rect
    const b = { x: r.x, y: r.y, w: r.w * s.e, h: r.h * s.e }
    shapes.push(
      <g key={key}>
        {!s.styled && <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={PLACEHOLDER} />}
        <rect x={b.x} y={b.y} width={b.w} height={b.h} fill='none' stroke={BLUE} strokeWidth={STROKE} />
        <Handles b={b} color={BLUE} />
      </g>,
    )
    if (b.w > 1) {
      badges.push(
        <Badge key={key} x={b.x + b.w / 2} y={b.y + b.h + 14} color={BLUE}>
          {Math.round(b.w)} × {Math.round(b.h)}
        </Badge>,
      )
    }
  }

  return (
    <div className='pointer-events-none absolute inset-0 z-[75]' style={{ overflow: 'hidden' }}>
      <svg width={width} height={height} className='absolute left-0 top-0' style={{ overflow: 'visible' }}>
        {shapes}
      </svg>
      {badges}
    </div>
  )
}

export default SwarmOverlay
