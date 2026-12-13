// Reel Imports
import { Reel007, Stage007 } from '../components/motion/007'

/* One entry per reel, the way data/index.js carries one per dump. Kept in its
   own file so the dumps registry — which the home grid and every /view/:id
   page pull in — never drags the motion module graph along with it. */
export const MotionData = [
  {
    id: 'ui007',
    to: '/motion/ui007',
    title: '007',
    label: 'Gardening UI',
    exportName: 'Dump 007 (Motion).mp4',
    stage: Stage007,
    Reel: Reel007,
  },
]
