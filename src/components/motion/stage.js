/* The frame every reel is composed for, and the ground it sits on.

   Kept out of the Reel*.jsx files so each of those exports nothing but its
   component — a module that mixes the two loses fast refresh.

   The page applies `style` to the stage div itself, which is also the node the
   MP4 rasteriser clones, so the dotted ground is part of every exported frame
   without being part of the shot: it does not move with the camera, because it
   is the surface the subject sits on.

   Reels 001, 004 and 007 all share the default `Stage`. A reel that needs a
   different ground calls `makeStage` instead of copying this file. */

const STAGE_W = 1080
const STAGE_H = 1920

// Zinc-100, the same as the site body background on the /view/ui* pages.
const CANVAS_BG = '#F4F4F5'
const GRID_DOT = '#D7D7DC'
const GRID_SIZE = 46
const GRID_R = 2.1
// Nudges the whole dot pattern right, so the first column is not flush to the
// frame edge. Vertical stays on 0.
const GRID_OFFSET_X = 12

export const makeStage = ({
  w = STAGE_W,
  h = STAGE_H,
  bg = CANVAS_BG,
  dot = GRID_DOT,
  gridSize = GRID_SIZE,
  dotRadius = GRID_R,
  offsetX = GRID_OFFSET_X,
  offsetY = 0,
} = {}) => ({
  w,
  h,
  style: {
    backgroundColor: bg,
    backgroundImage: `radial-gradient(circle, ${dot} ${dotRadius}px, transparent ${dotRadius}px)`,
    backgroundSize: `${gridSize}px ${gridSize}px`,
    backgroundPosition: `${offsetX}px ${offsetY}px`,
  },
})

export const Stage = makeStage()
