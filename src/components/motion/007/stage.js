/* The frame reel 007 is composed for, and the ground it sits on. Kept out of
   Reel007.jsx so that file exports nothing but its component — a module that
   mixes the two loses fast refresh.

   The page applies `style` to the stage div itself, which is also the node the
   MP4 rasteriser clones, so the dotted ground is part of every exported frame
   without being part of the shot: it does not move with the camera, because it
   is the surface the device sits on. */

const STAGE_W = 1080
const STAGE_H = 1920

// Zinc-100, the same as the site body background on /view/ui007.
const CANVAS_BG = '#F4F4F5'
const GRID_DOT = '#D7D7DC'
const GRID_SIZE = 46
const GRID_R = 2.1
// Nudges the whole dot pattern right, so the first column is not flush to the
// frame edge. Vertical stays on 0.
const GRID_OFFSET_X = 12

const CANVAS_STYLE = {
  backgroundColor: CANVAS_BG,
  backgroundImage: `radial-gradient(circle, ${GRID_DOT} ${GRID_R}px, transparent ${GRID_R}px)`,
  backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
  backgroundPosition: `${GRID_OFFSET_X}px 0`,
}

export const Stage007 = { w: STAGE_W, h: STAGE_H, style: CANVAS_STYLE }
