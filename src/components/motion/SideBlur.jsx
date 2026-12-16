import React from 'react'

const sideMask = (reach) =>
  `linear-gradient(to right, #000 0%, transparent ${reach}%, transparent ${100 - reach}%, #000 100%)`

const SideBlur = ({ layers, strength, amount, children }) => (
  <>
    {layers.map((layer) => {
      const mask = sideMask(layer.reach)
      return (
        <div
          key={layer.reach}
          className='pointer-events-none absolute inset-0 z-[70]'
          style={{
            opacity: amount,
            filter: `blur(${strength * layer.blur * amount}px)`,
            maskImage: mask,
            WebkitMaskImage: mask,
          }}
        >
          {children}
        </div>
      )
    })}
  </>
)

export default SideBlur
