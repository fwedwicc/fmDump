import React from 'react'
import { TbPlayerPlayFilled, TbPlayerPauseFilled, TbRefresh, TbDownload, TbX, TbVolume, TbVolumeOff } from "react-icons/tb"
import MotionDock from './MotionDock.jsx'

const ICON = 'flex-center size-10 rounded-[12px] cursor-pointer transition-smooth shrink-0'
const GHOST = 'border border-neutral-700 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200'
const SOLID = 'bg-neutral-50 text-neutral-900'
const ACTIVE = 'bg-neutral-700 text-neutral-50'
const Divider = () => <span className='!h-[0.1px] w-6 bg-neutral-700 flex-shrink-0' />

const MotionControls = ({
  playing, onPlayToggle,
  t, total, onSeek, onScrub,
  scenes, sceneIndex,
  muted, onMuteToggle,
  exporting, exportPct, canExport, onExport, onCancelExport,
  stageW, stageH,
  reels, reelId, onReel,
}) => (
  <MotionDock className='flex max-h-[calc(100dvh-32px)] flex-col items-center gap-1 overflow-y-auto overflow-x-hidden rounded-2xl border border-neutral-800 bg-neutral-950/90 p-1 shadow-xl shadow-neutral-700/20 backdrop-blur-xl [scrollbar-width:none]'>
    {/* Drag handle */}
    <span className='flex w-full cursor-grab justify-center py-0.5 active:cursor-grabbing shrink-0'>
      <span className='h-1 w-5 rounded-full bg-neutral-600' />
    </span>
    <button onClick={onPlayToggle} className={`${ICON} ${SOLID}`} title={playing ? 'Pause (space)' : 'Play (space)'}>
      {playing ? <TbPlayerPauseFilled className='size-4' /> : <TbPlayerPlayFilled className='size-4' />}
    </button>
    <button onClick={() => onSeek(0)} className={`${ICON} ${GHOST}`} title='Restart (R)'>
      <TbRefresh className='size-4' />
    </button>
    {/* Scrub */}
    <div className='relative flex-center h-[132px] w-8 shrink-0'>
      <input
        type='range' min={0} max={total || 1} step={0.01} value={t}
        onChange={(e) => onScrub(Number(e.target.value))}
        className='w-[132px] -rotate-90 cursor-pointer accent-neutral-50'
        title='Scrub'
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
        <button
          key={s.name}
          onClick={() => onSeek(s.from)}
          title={s.name}
          className={`flex-center size-10 rounded-[12px] text-[11px] leading-none cursor-pointer transition-smooth ${sceneIndex === i ? ACTIVE : GHOST}`}
        >
          {i + 1}
        </button>
      ))}
    </div>
    <Divider />
    <button
      onClick={onMuteToggle}
      className={`${ICON} ${muted ? GHOST : ACTIVE}`}
      title={muted ? 'Unmute swarm sound (M)' : 'Mute swarm sound (M)'}
    >
      {muted ? <TbVolumeOff className='size-4' /> : <TbVolume className='size-4' />}
    </button>
    <Divider />
    {exporting ? (
      <button
        onClick={onCancelExport}
        className={`flex-center size-8 flex-col gap-0.5 rounded-[11px] cursor-pointer shrink-0 ${SOLID}`}
        title='Cancel export'
      >
        <TbX className='size-3' />
        <span className='text-[8px] leading-none tabular-nums'>{Math.round(exportPct * 100)}</span>
      </button>
    ) : (
      <button
        onClick={onExport}
        disabled={!canExport}
        className={`${ICON} ${SOLID} disabled:opacity-40`}
        title={`Render ${stageW}x${stageH} @ 60fps MP4`}
      >
        <TbDownload className='size-4' />
      </button>
    )}
    {reels.length > 1 && (
      <select
        value={reelId}
        onChange={(e) => onReel(e.target.value)}
        disabled={exporting}
        className='w-8 rounded-[9px] border border-neutral-700 bg-neutral-800 px-1 py-1.5 text-[10px] text-neutral-200 cursor-pointer disabled:opacity-40 shrink-0'
        title='Switch reel'
      >
        {reels.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
      </select>
    )}
  </MotionDock>
)

export default MotionControls
