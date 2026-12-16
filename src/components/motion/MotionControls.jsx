import React, { useContext } from 'react'
import { TbPlayerPlayFilled, TbPlayerPauseFilled, TbRefresh, TbDownload, TbX, TbVolume, TbVolumeOff } from "react-icons/tb"
import MotionDock, { DockHandle } from './MotionDock.jsx'
import { DockContext } from './dockContext.js'
import Tooltip from '../Tooltip.jsx'

const ICON = 'flex-center size-10 will-change-transform rounded-[12px] cursor-pointer outline-none focus:outline-none active:scale-95 transition-smooth shrink-0'
const GHOST = 'border border-neutral-700 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200'
const SOLID = 'bg-neutral-50 text-neutral-900 border border-neutral-800'
const ACTIVE = 'bg-neutral-700 text-neutral-50 border border-neutral-800'
const Divider = () => <span className='!h-[0.1px] w-6 bg-neutral-700 flex-shrink-0' />

const Tip = ({ content, children }) => {
  const { side } = useContext(DockContext)
  return (
    <div className='shrink-0'>
      <Tooltip
        content={content}
        animation={side === 'left' ? -8 : 8}
        styles={`-translate-y-1/2 top-1/2 text-nowrap text-xs ${side === 'left' ? 'left-12' : 'right-12'}`}
      >
        {children}
      </Tooltip>
    </div>
  )
}

const MotionControls = ({
  playing, onPlayToggle,
  t, total, onSeek, onScrub,
  scenes, sceneIndex,
  muted, onMuteToggle,
  exporting, exportPct, canExport, onExport, onCancelExport,
  stageW, stageH,
  reels, reelId, onReel,
}) => (
  <MotionDock className='flex flex-col items-center gap-1 rounded-2xl border border-neutral-800 bg-neutral-950/90 p-1 shadow-xl shadow-neutral-700/20 backdrop-blur-xl'>
    <DockHandle />
    <Tip content={playing ? 'Pause (space)' : 'Play (space)'}>
      <button onClick={onPlayToggle} className={`${ICON} ${SOLID}`}>
        {playing ? <TbPlayerPauseFilled className='size-4' /> : <TbPlayerPlayFilled className='size-4' />}
      </button>
    </Tip>
    <Tip content='Restart (R)'>
      <button onClick={() => onSeek(0)} className={`${ICON} ${GHOST}`}>
        <TbRefresh className='size-4' />
      </button>
    </Tip>
    {/* Scrub */}
    <div className='relative flex-center h-[132px] w-8 shrink-0'>
      <input
        type='range' min={0} max={total || 1} step={0.01} value={t}
        onChange={(e) => onScrub(Number(e.target.value))}
        className='w-[132px] -rotate-90 cursor-pointer accent-neutral-50 outline-none'
      />
    </div>
    <span className='text-[9px] leading-[1.35] tabular-nums text-neutral-400 text-center shrink-0'>
      {t.toFixed(2)}
      <br />
      <span className='text-neutral-500'>{total.toFixed(1)}s</span>
    </span>
    {scenes.length > 0 && <Divider />}
    {/* Scene buttons */}
    <div className='flex flex-col items-center gap-1 shrink-0'>
      {scenes.map((s, i) => (
        <Tip key={s.name} content={s.name}>
          <button
            onClick={() => onSeek(s.from)}
            className={`${ICON} text-[11px] leading-none ${sceneIndex === i ? ACTIVE : GHOST}`}
          >
            {i + 1}
          </button>
        </Tip>
      ))}
    </div>
    <Divider />
    <Tip content={muted ? 'Unmute swarm sound (M)' : 'Mute swarm sound (M)'}>
      <button onClick={onMuteToggle} className={`${ICON} ${muted ? GHOST : ACTIVE}`}>
        {muted ? <TbVolumeOff className='size-4' /> : <TbVolume className='size-4' />}
      </button>
    </Tip>
    <Divider />
    {exporting ? (
      <Tip content='Cancel export'>
        <button onClick={onCancelExport} className={`${ICON} flex-col gap-0.5 ${SOLID}`}>
          <TbX className='size-3' />
          <span className='text-[8px] leading-none tabular-nums'>{Math.round(exportPct * 100)}</span>
        </button>
      </Tip>
    ) : (
      <Tip content={`Render ${stageW}x${stageH} @ 60fps MP4`}>
        <button onClick={onExport} disabled={!canExport} className={`${ICON} ${SOLID} disabled:opacity-40`}>
          <TbDownload className='size-4' />
        </button>
      </Tip>
    )}
    {/* {reels.length > 1 && (
      <Tip content='Switch reel'>
        <select
          value={reelId}
          onChange={(e) => onReel(e.target.value)}
          disabled={exporting}
          className='w-10 rounded-[12px] border border-neutral-700 bg-neutral-800 px-1 py-1.5 text-[10px] text-neutral-200 cursor-pointer outline-none disabled:opacity-40'
        >
          {reels.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
      </Tip>
    )} */}
  </MotionDock>
)

export default MotionControls
