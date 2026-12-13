import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { TbSmartHome, TbPlayerPlayFilled, TbPlayerPauseFilled, TbRefresh, TbDownload, TbX, TbVolume, TbVolumeOff } from "react-icons/tb"

/* The editor controls — not part of the frame. The reel knows nothing about
   these: everything here drives the player's clock, which is the same clock
   the picture and the MP4 export are sampled from.

   Rendered by the page only when it is not in clean mode, so hiding them for a
   screen capture unmounts them rather than fading them out. */

const SPEEDS = [0.25, 0.5, 1, 1.5]

const MotionControls = ({
  playing, onPlayToggle,
  t, total, onSeek, onScrub,
  scenes, sceneIndex,
  speed, onSpeed,
  muted, onMuteToggle,
  fit, onFitToggle,
  onClean,
  exporting, exportPct, canExport, onExport, onCancelExport,
  stageW, stageH,
  reels, reelId, onReel,
}) => (
  <>
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className='fixed bottom-5 left-1/2 -translate-x-1/2 z-[200] flex items-center gap-3 bg-white/90 backdrop-blur-xl border border-zinc-200 rounded-[20px] px-4 py-3 shadow-xl shadow-zinc-500/20'
    >
      <button onClick={onPlayToggle} className='flex-center size-9 rounded-xl bg-zinc-900 text-white cursor-pointer'>
        {playing ? <TbPlayerPauseFilled className='size-4' /> : <TbPlayerPlayFilled className='size-4' />}
      </button>
      <button onClick={() => onSeek(0)} className='flex-center size-9 rounded-xl border border-zinc-200 cursor-pointer'>
        <TbRefresh className='size-4' />
      </button>
      <input
        type='range' min={0} max={total} step={0.01} value={t}
        onChange={(e) => onScrub(Number(e.target.value))}
        className='w-[280px] cursor-pointer accent-zinc-900'
      />
      <span className='text-[11px] tabular-nums text-zinc-500 w-20'>
        {t.toFixed(2)}s / {total.toFixed(1)}s
      </span>
      <div className='flex items-center gap-1'>
        {scenes.map((s, i) => (
          <button
            key={s.name}
            onClick={() => onSeek(s.from)}
            className={`px-2.5 py-2 rounded-lg text-[11px] leading-none cursor-pointer transition-smooth ${sceneIndex === i ? 'bg-zinc-900 text-white' : 'border border-zinc-200 text-zinc-600'}`}
          >
            {i + 1}
          </button>
        ))}
      </div>
      {reels.length > 1 && (
        <select
          value={reelId}
          onChange={(e) => onReel(e.target.value)}
          disabled={exporting}
          className='text-[11px] rounded-lg border border-zinc-200 px-2 py-2 cursor-pointer disabled:opacity-40'
          title='Switch reel'
        >
          {reels.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
      )}
      <select
        value={speed}
        onChange={(e) => onSpeed(Number(e.target.value))}
        className='text-[11px] rounded-lg border border-zinc-200 px-2 py-2 cursor-pointer'
      >
        {SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}
      </select>
      <button
        onClick={onMuteToggle}
        className={`flex-center size-9 rounded-xl cursor-pointer ${muted ? 'border border-zinc-200 text-zinc-400' : 'bg-zinc-900 text-white'}`}
        title={muted ? 'Unmute swarm sound (M)' : 'Mute swarm sound (M)'}
      >
        {muted ? <TbVolumeOff className='size-4' /> : <TbVolume className='size-4' />}
      </button>
      <button onClick={onFitToggle} className='px-2.5 py-2 rounded-lg border border-zinc-200 text-[11px] leading-none cursor-pointer'>
        {fit ? 'Fit' : '1:1'}
      </button>
      <button onClick={onClean} className='px-2.5 py-2 rounded-lg border border-zinc-200 text-[11px] leading-none cursor-pointer'>
        Clean (H)
      </button>
      {exporting ? (
        <button
          onClick={onCancelExport}
          className='flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-zinc-900 text-white text-[11px] leading-none tabular-nums cursor-pointer'
          title='Cancel export'
        >
          <TbX className='size-3.5' />
          {Math.round(exportPct * 100)}%
        </button>
      ) : (
        <button
          onClick={onExport}
          disabled={!canExport}
          className='flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-zinc-900 text-white text-[11px] leading-none cursor-pointer disabled:opacity-40'
          title={`Render ${stageW}x${stageH} @ 60fps MP4`}
        >
          <TbDownload className='size-3.5' />
          MP4
        </button>
      )}
      <Link
        to='/'
        className={`flex-center size-9 rounded-xl border border-zinc-200 ${exporting ? 'pointer-events-none opacity-40' : ''}`}
      >
        <TbSmartHome className='size-4' />
      </Link>
    </motion.div>
    <p className='fixed top-4 left-1/2 -translate-x-1/2 z-[200] text-[11px] text-zinc-500'>
      {scenes[sceneIndex]?.name ?? 'Loop'} — space play/pause · ←/→ step · 1-{scenes.length} scenes · F fit · M mute · H clean
    </p>
  </>
)

export default MotionControls
