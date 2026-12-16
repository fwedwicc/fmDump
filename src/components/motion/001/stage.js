const STAGE_W = 1080
const STAGE_H = 1920

const CANVAS_BG = '#F4F4F5'
const GRID_DOT = '#D7D7DC'
const GRID_SIZE = 46
const GRID_R = 2.1
const GRID_OFFSET_X = 12

const CANVAS_STYLE = {
  backgroundColor: CANVAS_BG,
  backgroundImage: `radial-gradient(circle, ${GRID_DOT} ${GRID_R}px, transparent ${GRID_R}px)`,
  backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
  backgroundPosition: `${GRID_OFFSET_X}px 0`,
}

export const Stage001 = { w: STAGE_W, h: STAGE_H, style: CANVAS_STYLE }
