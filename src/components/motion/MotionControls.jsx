import React from 'react'
import { TbPlayerPlayFilled, TbPlayerPauseFilled, TbRefresh, TbDownload, TbX, TbVolume, TbVolumeOff, TbEyeOff } from "react-icons/tb"
import MotionDock from './MotionDock.jsx'

const ICON = 'flex-center size-8 rounded-[11px] cursor-pointer transition-smooth shrink-0'
const GHOST = 'border border-zinc-200 text-zinc-600 hover:bg-zinc-100'
const SOLID = 'bg-zinc-900 text-white'
const Divider = () => <span className='h-px w-5 bg-zinc-200 shrink-0' />

const MotionControls = ({
  playing, onPlayToggle,
  t, total, onSeek, onScrub,
  scenes, sceneIndex,
  muted, onMuteToggle,
  onClean,
  exporting, exportPct, canExport, onExport, onCancelExport,
  stageW, stageH,
  reels, reelId, onReel,
}) => (
  <MotionDock className='flex max-h-[calc(100dvh-32px)] w-12 flex-col items-center gap-1.5 overflow-y-auto overflow-x-hidden rounded-[22px] border border-zinc-200 bg-white/90 px-2 py-2.5 shadow-xl shadow-zinc-500/20 backdrop-blur-xl [scrollbar-width:none]'>
    {/* Drag handle — the gaps between controls drag the rail too. */}
    <span className='flex w-full cursor-grab justify-center py-0.5 active:cursor-grabbing shrink-0'>
      <span className='h-1 w-5 rounded-full bg-zinc-300' />
    </span>

    <button onClick={onPlayToggle} className={`${ICON} ${SOLID}`} title={playing ? 'Pause (space)' : 'Play (space)'}>
      {playing ? <TbPlayerPauseFilled className='size-4' /> : <TbPlayerPlayFilled className='size-4' />}
    </button>
    <button onClick={() => onSeek(0)} className={`${ICON} ${GHOST}`} title='Restart (R)'>
      <TbRefresh className='size-4' />
    </button>

    {/* Vertical scrub. Rotated rather than writing-mode so the native thumb
        and accent survive in every browser. */}
    <div className='relative flex-center h-[132px] w-8 shrink-0'>
      <input
        type='range' min={0} max={total || 1} step={0.01} value={t}
        onChange={(e) => onScrub(Number(e.target.value))}
        className='w-[132px] -rotate-90 cursor-pointer accent-zinc-900'
        title='Scrub'
      />
    </div>
    <span className='text-[9px] leading-[1.35] tabular-nums text-zinc-500 text-center shrink-0'>
      {t.toFixed(2)}
      <br />
      <span className='text-zinc-400'>{total.toFixed(1)}s</span>
    </span>

    {scenes.length > 0 && <Divider />}
    <div className='flex flex-col items-center gap-1 shrink-0'>
      {scenes.map((s, i) => (
        <button
          key={s.name}
          onClick={() => onSeek(s.from)}
          title={s.name}
          className={`flex-center size-7 rounded-[9px] text-[11px] leading-none cursor-pointer transition-smooth ${sceneIndex === i ? SOLID : GHOST}`}
        >
          {i + 1}
        </button>
      ))}
    </div>
    <Divider />

    <button
      onClick={onMuteToggle}
      className={`${ICON} ${muted ? 'border border-zinc-200 text-zinc-400' : SOLID}`}
      title={muted ? 'Unmute swarm sound (M)' : 'Mute swarm sound (M)'}
    >
      {muted ? <TbVolumeOff className='size-4' /> : <TbVolume className='size-4' />}
    </button>
    <button onClick={onClean} className={`${ICON} ${GHOST}`} title='Clean view (H)'>
      <TbEyeOff className='size-4' />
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
        className='w-8 rounded-[9px] border border-zinc-200 px-1 py-1.5 text-[10px] cursor-pointer disabled:opacity-40 shrink-0'
        title='Switch reel'
      >
        {reels.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
      </select>
    )}
  </MotionDock>
)

export default MotionControls
