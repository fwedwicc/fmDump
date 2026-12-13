import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { MotionData } from '../data/motion'
import { MotionControls } from '../components/motion'
import { renderCueTrack } from '../components/motion/swarmAudio'
import { exportMp4, downloadBlob } from '../components/motion/exportMp4'
import '../components/motion/motion.css'

/* ------------------------------------------------------------------
   The reel player. One route for every reel, the way /view/:id serves
   every dump.

   This page owns the clock, the editor controls and the MP4 export; the reel
   it is handed owns the picture. The two meet at `t`: the page advances it,
   the reel renders a frame from it, and nothing in a reel reads the wall
   clock — which is what lets the whole thing scrub, pause, loop and be
   stepped frame by frame by the exporter.

   The reel reports its own scene table, its length and its cue list back up
   through `onTimeline`. None of that exists until the reel has measured
   itself, so until `ready` the clock is held at 0 rather than running
   against a placeholder length.
------------------------------------------------------------------ */

// Stable identity, so the bail-out in onTimeline below has something to match.
const EMPTY_TIMELINE = { scenes: [], total: 0, cues: [], ready: false }

const MotionUI = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const reel = MotionData.find((m) => m.id === id)
  const stage = reel?.stage

  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [fit, setFit] = useState(true)
  const [clean, setClean] = useState(false)
  const [viewScale, setViewScale] = useState(0.4)
  const [muted, setMuted] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportPct, setExportPct] = useState(0)
  const [timeline, setTimeline] = useState(EMPTY_TIMELINE)

  const tRef = useRef(0)
  const lastRef = useRef(0)
  const stageRef = useRef(null)
  const abortRef = useRef(null)

  const { scenes, total, cues, ready } = timeline

  /* The reel hands this one memoized object. Bailing out when nothing in it
     changed identity means a reel that forgets to memoize costs a wasted
     render rather than an endless loop. */
  const onTimeline = useCallback((next) => {
    setTimeline((prev) => (
      prev.ready === next.ready &&
        prev.total === next.total &&
        prev.cues === next.cues &&
        prev.scenes === next.scenes
        ? prev
        : next
    ))
  }, [])

  const seek = useCallback((v) => {
    const next = Math.max(0, Math.min(total, v))
    tRef.current = next
    setT(next)
  }, [total])

  /* Switching reels does not remount this page, so the clock and the old
     reel's timeline would carry over and the new reel would be sampled past
     its own end. The reel itself is keyed on the id, so its measurements
     reset with it. */
  useEffect(() => {
    setTimeline(EMPTY_TIMELINE)
    setPlaying(true)
    tRef.current = 0
    setT(0)
  }, [id])

  /* ---------------- clock ---------------- */
  useEffect(() => {
    let raf = 0
    lastRef.current = performance.now()
    const tick = (now) => {
      const dt = (now - lastRef.current) / 1000
      lastRef.current = now
      /* Held at 0 until the reel reports in, or the build would start against
         a length it is about to replace. `total || 1` because a modulo by 0
         is NaN, and one NaN here blanks the whole frame. */
      if (playing && ready && !exporting) {
        tRef.current = (tRef.current + dt * speed) % (total || 1)
        setT(tRef.current)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, ready, total, exporting])

  /* ---------------- stage fit ----------------
     The scale lives on the stage div and nowhere deeper: that is the node the
     MP4 rasteriser clones, and it neutralises the transform on the clone's
     root only. */
  useEffect(() => {
    if (!stage) return
    const update = () => {
      if (!fit) return setViewScale(1)
      const pad = clean ? 0 : 150
      setViewScale(Math.min(window.innerWidth / stage.w, (window.innerHeight - pad) / stage.h))
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [fit, clean, stage])

  /* ---------------- clean mode hides the site cursor ---------------- */
  useEffect(() => {
    document.body.classList.toggle('hide-smooth-cursor', clean)
    return () => document.body.classList.remove('hide-smooth-cursor')
  }, [clean])

  /* ---------------- keyboard ---------------- */
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space') { e.preventDefault(); setPlaying((p) => !p) }
      else if (e.key === 'r') seek(0)
      else if (e.key === 'h') setClean((c) => !c)
      else if (e.key === 'm') setMuted((m) => !m)
      else if (e.key === 'f') setFit((f) => !f)
      else if (e.key === 'ArrowLeft') { setPlaying(false); seek(tRef.current - (e.shiftKey ? 1 : 0.1)) }
      else if (e.key === 'ArrowRight') { setPlaying(false); seek(tRef.current + (e.shiftKey ? 1 : 0.1)) }
      else if (e.key >= '1' && e.key <= '9') { const s = scenes[Number(e.key) - 1]; if (s) seek(s.from) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [seek, scenes])

  /* ---------------- export ----------------
     Renders off the same clock the preview uses: pause, step every 1/60s,
     rasterise, encode. See components/motion/exportMp4.js. */
  const runExport = useCallback(async () => {
    if (!ready || exporting || !reel) return
    setPlaying(false)
    setExporting(true)
    setExportPct(0)
    const controller = new AbortController()
    abortRef.current = controller
    const resumeAt = tRef.current
    try {
      /* The sound is rendered in one offline pass off the same cue list the
         preview plays, so the MP4 carries the mix that was tuned here rather
         than a recording of it. */
      const audio = await renderCueTrack(cues, total)
      const { blob, hasAudio } = await exportMp4({
        node: stageRef.current,
        duration: total,
        seek,
        signal: controller.signal,
        onProgress: setExportPct,
        audio,
        width: reel.stage.w,
        height: reel.stage.h,
      })
      downloadBlob(blob, reel.exportName)
      if (!hasAudio) {
        console.warn('[export] no AAC encoder in this browser — the MP4 is silent')
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        console.error('[export]', err)
        window.alert('Export failed: ' + err.message)
      }
    } finally {
      abortRef.current = null
      setExporting(false)
      setExportPct(0)
      seek(resumeAt)
    }
  }, [ready, exporting, reel, total, cues, seek])

  const sceneIndex = scenes.findIndex((s) => t >= s.from && t < s.to)

  if (!reel) {
    return (
      <section className='relative h-screen w-full flex-center bg-zinc-300/60'>
        <div className='flex flex-col items-center gap-4'>
          <p className='text-[13px] text-zinc-600'>Reel not found</p>
          <Link to='/' className='button-base button-primary'>Home</Link>
        </div>
      </section>
    )
  }

  const Reel = reel.Reel

  return (
    <section className='relative h-screen w-full overflow-hidden flex flex-col items-center justify-center bg-zinc-300/60'>
      {/* ------------------------ STAGE ------------------------ */}
      <div
        ref={stageRef}
        style={{
          width: stage.w,
          height: stage.h,
          transform: `scale(${viewScale})`,
          transformOrigin: 'center center',
          position: fit ? 'relative' : 'absolute',
          ...stage.style,
        }}
        className='shrink-0 overflow-hidden'
      >
        <Reel
          key={reel.id}
          t={t}
          playing={playing}
          muted={muted}
          exporting={exporting}
          onTimeline={onTimeline}
        />
      </div>

      {/* ------------------------ EDITOR CONTROLS (not part of the frame) ------------------------ */}
      {!clean && (
        <MotionControls
          playing={playing}
          onPlayToggle={() => setPlaying((p) => !p)}
          t={t}
          total={total}
          onSeek={seek}
          onScrub={(v) => { setPlaying(false); seek(v) }}
          scenes={scenes}
          sceneIndex={sceneIndex}
          speed={speed}
          onSpeed={setSpeed}
          muted={muted}
          onMuteToggle={() => setMuted((m) => !m)}
          fit={fit}
          onFitToggle={() => setFit((f) => !f)}
          onClean={() => setClean(true)}
          exporting={exporting}
          exportPct={exportPct}
          canExport={ready}
          onExport={runExport}
          onCancelExport={() => abortRef.current?.abort()}
          stageW={stage.w}
          stageH={stage.h}
          reels={MotionData}
          reelId={reel.id}
          onReel={(next) => navigate(`/motion/${next}`)}
        />
      )}
    </section>
  )
}

export default MotionUI
