import { createContext, destroyContext, domToCanvas } from 'modern-screenshot'
import { Muxer, ArrayBufferTarget } from 'mp4-muxer'

/* ------------------------------------------------------------------
   Deterministic MP4 export.

   The reel is driven entirely by `t`, so it can be rendered frame by frame
   rather than recorded in real time: the clock is stepped to each exact
   1/60s, the DOM is rasterised at its true 1080x1920, and the frame is handed
   to the encoder. Nothing is dropped if the machine is slow — a slow machine
   only makes the export take longer, never the video stutter.

   Screen or tab recording cannot do this: a 1920px-tall stage does not fit
   on screen at 1:1, so a capture is always downscaled and tied to real time.
------------------------------------------------------------------ */

const FPS = 60
const WIDTH = 1080
const HEIGHT = 1920
const BITRATE = 24_000_000 // ~24 Mbps, visually lossless for flat UI at 1080p
const KEYFRAME_EVERY = 2 * FPS

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

export async function exportMp4({ node, duration, seek, onProgress, signal }) {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error('This browser has no WebCodecs VideoEncoder — use Chrome 94+.')
  }
  const total = Math.round(duration * FPS)

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'avc', width: WIDTH, height: HEIGHT },
    fastStart: 'in-memory', // moov atom up front, so it scrubs immediately
  })

  let encodeError = null
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => { encodeError = e },
  })
  encoder.configure({
    codec: 'avc1.640034', // H.264 High 5.2 — needed for 1080x1920 @ 60
    width: WIDTH,
    height: HEIGHT,
    bitrate: BITRATE,
    framerate: FPS,
    latencyMode: 'quality',
  })

  /* Embedding the webfonts and images is the slow part, so the rasteriser
     context is built once and reused for every frame. */
  const ctx = await createContext(node, {
    width: WIDTH,
    height: HEIGHT,
    scale: 1,
    backgroundColor: null,
    type: 'image/png',
    /* The stage carries `transform: scale(viewScale)` so it fits the window.
       That transform is part of the node and would be cloned too, rendering
       the reel at a third of its size inside a 1080x1920 frame surrounded by
       transparency — which encodes as black bars. Neutralise it so the stage
       rasterises at its natural 1080x1920. */
    style: { transform: 'none', transformOrigin: 'top left' },
  })

  try {
    for (let i = 0; i < total; i++) {
      if (signal?.aborted) throw new Error('Export cancelled')

      seek(i / FPS)
      await nextFrame() // let React commit and the browser lay out

      const canvas = await domToCanvas(ctx)
      const frame = new VideoFrame(canvas, {
        timestamp: Math.round((i * 1e6) / FPS),
        duration: Math.round(1e6 / FPS),
      })
      encoder.encode(frame, { keyFrame: i % KEYFRAME_EVERY === 0 })
      frame.close()

      // Keep the encoder from running away with memory on long reels
      if (encoder.encodeQueueSize > 8) {
        await new Promise((r) => {
          const wait = () => (encoder.encodeQueueSize <= 4 ? r() : setTimeout(wait, 8))
          wait()
        })
      }
      if (encodeError) throw encodeError
      onProgress?.((i + 1) / total)
    }

    await encoder.flush()
    if (encodeError) throw encodeError
    muxer.finalize()
    return new Blob([muxer.target.buffer], { type: 'video/mp4' })
  } finally {
    destroyContext(ctx)
    if (encoder.state !== 'closed') encoder.close()
  }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
