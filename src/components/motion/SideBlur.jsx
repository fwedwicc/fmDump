import React from 'react'

/* Progressive edge blur. Renders blurred, edge-masked COPIES of whatever it is
   given, over the top of the sharp original.

   A blurred copy rather than backdrop-filter: backdrop-filter cannot be
   rasterised off-screen, so the MP4 export would lose the effect entirely.

   Masking ONE blurred copy only changes its opacity — the blur radius stays
   flat across the band, so it reads as a fading ghost rather than as blur
   that strengthens toward the edge. A real gradient needs a stack: each layer
   is blurrier than the last AND confined closer to the frame edge, drawn
   mildest first. At the extreme edge the blurriest layer is opaque and wins;
   moving inward it falls away to reveal the gentler ones, then the sharp
   original. "reach" is how far toward the centre that layer survives, in %.

   `layers` is ordered mildest first, each `{ blur, reach }` where blur is a
   fraction of `strength`. `amount` is the 0-1 progress of the move the blur
   belongs to, so the whole stack fades up with it. Mount this only while that
   move is actually running: every layer is a full second copy of the subtree,
   and the frame they first mount on pays for all of them at once.

   Whatever is passed as children is drawn once per layer, so it has to be the
   already-transformed subtree — this component adds no transform of its own. */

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
