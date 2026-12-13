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

   The sound comes in the same way. The reel's cues are a list of times, so
   the whole track is rendered offline in one pass (see swarmAudio.js) and
   encoded as a second track, rather than being captured while the preview
   plays — which could not work anyway, since the export steps the clock far
   faster than real time.
------------------------------------------------------------------ */

const FPS = 60
/* Frame size defaults. Every reel so far is a 1080x1920 vertical and the
   caller passes its own stage size, so a reel of another shape would encode at
   its own dimensions rather than being letterboxed into this one. */
const DEFAULT_WIDTH = 1080
const DEFAULT_HEIGHT = 1920
const BITRATE = 24_000_000 // ~24 Mbps, visually lossless for flat UI at 1080p
const KEYFRAME_EVERY = 2 * FPS

const AUDIO_CODEC = 'mp4a.40.2' // AAC-LC, the only thing every player agrees on
const AUDIO_BITRATE = 192_000
const AUDIO_CHUNK = 1024 // frames per AudioData handed to the encoder

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

/* Whether this browser can encode the track as AAC, asked before the muxer
   is built: a muxer told to expect an audio track and then given no chunks
   writes a broken file, so the track has to be declared or not from the
   start. A silent export is much better than no export, so an unsupported
   encoder is reported, not thrown. */
async function aacConfigFor(buffer) {
  if (!buffer || typeof AudioEncoder === 'undefined') return null
  const config = {
    codec: AUDIO_CODEC,
    sampleRate: buffer.sampleRate,
    numberOfChannels: buffer.numberOfChannels,
    bitrate: AUDIO_BITRATE,
  }
  const support = await AudioEncoder.isConfigSupported(config).catch(() => null)
  return support?.supported ? config : null
}

/* Feeds a rendered AudioBuffer through the AAC encoder into the muxer, never
   past the end of the video — a track that outruns the picture leaves the
   file playing on a frozen last frame. */
async function encodeAudio(buffer, config, muxer, duration, signal) {
  const { sampleRate, numberOfChannels: channels } = buffer
  const length = Math.min(buffer.length, Math.round(duration * sampleRate))
  let failure = null
  const encoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (e) => { failure = e },
  })
  encoder.configure(config)

  try {
    // Planar: every channel's samples for this slice, laid end to end
    const planar = new Float32Array(AUDIO_CHUNK * channels)
    for (let off = 0; off < length; off += AUDIO_CHUNK) {
      if (signal?.aborted) throw new Error('Export cancelled')
      const n = Math.min(AUDIO_CHUNK, length - off)
      const data = n === AUDIO_CHUNK ? planar : new Float32Array(n * channels)
      for (let c = 0; c < channels; c++) {
        buffer.copyFromChannel(data.subarray(c * n, (c + 1) * n), c, off)
      }
      const audio = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: n,
        numberOfChannels: channels,
        timestamp: Math.round((off / sampleRate) * 1e6),
        data,
      })
      encoder.encode(audio)
      audio.close()
      if (failure) throw failure
    }
    await encoder.flush()
    if (failure) throw failure
  } finally {
    if (encoder.state !== 'closed') encoder.close()
  }
}

export async function exportMp4({
  node,
  duration,
  seek,
  onProgress,
  signal,
  audio = null,
  width = DEFAULT_WIDTH,
  height = DEFAULT_HEIGHT,
}) {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error('This browser has no WebCodecs VideoEncoder — use Chrome 94+.')
  }
  const total = Math.round(duration * FPS)
  const aac = await aacConfigFor(audio)

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'avc', width, height },
    ...(aac ? { audio: { codec: 'aac', sampleRate: aac.sampleRate, numberOfChannels: aac.numberOfChannels } } : {}),
    fastStart: 'in-memory', // moov atom up front, so it scrubs immediately
  })

  let encodeError = null
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => { encodeError = e },
  })
  encoder.configure({
    /* H.264 High 5.2, which 1080x1920 @ 60 fits with headroom. A much larger
       frame would exceed the level and the encoder would refuse the config. */
    codec: 'avc1.640034',
    width,
    height,
    bitrate: BITRATE,
    framerate: FPS,
    latencyMode: 'quality',
  })

  /* Embedding the webfonts and images is the slow part, so the rasteriser
     context is built once and reused for every frame. */
  const ctx = await createContext(node, {
    width,
    height,
    scale: 1,
    backgroundColor: null,
    type: 'image/png',
    /* The stage carries `transform: scale(viewScale)` so it fits the window.
       That transform is part of the node and would be cloned too, rendering
       the reel at a third of its size inside the frame surrounded by
       transparency — which encodes as black bars. Neutralise it so the stage
       rasterises at its natural size.

       The override only reaches the cloned ROOT, so the fit scale has to live
       on the node handed in here and nowhere deeper: a transform on an inner
       node survives the clone and shrinks the reel inside the frame. */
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

    if (aac) await encodeAudio(audio, aac, muxer, duration, signal)

    muxer.finalize()
    return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), hasAudio: !!aac }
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
