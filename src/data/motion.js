import { Reel001 } from '../components/motion/001'
import { Reel004 } from '../components/motion/004'
import { Reel007 } from '../components/motion/007'
import { Stage } from '../components/motion/stage'

export const MotionData = [
  {
    id: 'ui001',
    to: '/motion/ui001',
    title: '001',
    label: 'Apple card',
    exportName: 'Dump 001 (Motion).mp4',
    stage: Stage,
    Reel: Reel001,
  },
  {
    id: 'ui004',
    to: '/motion/ui004',
    title: '004',
    label: 'Distance Widget',
    exportName: 'Dump 004 (Motion).mp4',
    stage: Stage,
    Reel: Reel004,
  },
  {
    id: 'ui007',
    to: '/motion/ui007',
    title: '007',
    label: 'Gardening UI',
    exportName: 'Dump 007 (Motion).mp4',
    stage: Stage,
    Reel: Reel007,
  },
]
