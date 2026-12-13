/* ------------------------------------------------------------------
   Curves shared by every reel.

   All of these are pure functions of a normalised 0-1 position, so a reel
   stays scrubbable: sample at `t` and you get the same frame whether the clock
   is playing, paused, dragged backwards or stepped by the MP4 export.
------------------------------------------------------------------ */

export const clamp01 = (v) => Math.min(1, Math.max(0, v))
export const mix = (a, b, p) => a + (b - a) * p
export const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
export const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3)

/* Overshooting ease-out. `back` is how hard it bounces past its target; 0
   lands flat. Built per reel, because the overshoot is a tuning decision and
   anything derived from the curve (see firstLand) has to be derived from the
   same instance. */
export const easeOutBackWith = (back) => (x) =>
  1 + (back + 1) * Math.pow(x - 1, 3) + back * Math.pow(x - 1, 2)

/* Spring taken verbatim from the Figma frame's keyframe tracks (node 1373:525).
   Its segment there runs from 31.01% to 99.98% of a 2s loop, i.e. 1.38s.

   `damp` 1 is the file's own curve (9.5% overshoot); higher settles with less
   bounce. The phase term tracks the decay so the curve always starts at 0 with
   zero velocity, which is how Figma's own coefficients are related. It
   overshoots past 1, so anything clamped (opacity) is clamped by the consumer. */
export const figmaSpring = (x, damp = 1) => {
  const d = 7.4674 * damp
  const w = 9.9565
  return 1 - Math.exp(-x * d) * (Math.cos(x * w) + (d / w) * Math.sin(x * w))
}
export const SPRING_DUR = 1.38

/* Where an overshooting ease first reaches its target. Both the Figma spring
   and an easeOutBack settle cross 1 long before they stop moving, and that
   crossing — not the end of the duration — is the frame a piece visually
   lands on. Scanned rather than solved, so either curve can be retuned
   without re-deriving anything. */
export const firstLand = (ease) => {
  for (let u = 0; u <= 1; u += 0.002) if (ease(u) >= 1) return u
  return 1
}
export const springLand = (damp = 1) => firstLand((u) => figmaSpring(u, damp))

/* Turns a SPEED profile into an easing curve by integrating it.

   Blending easing curves end to end visibly stalls at each join, because
   velocity jumps there. Describing the move as speed over the shot and
   integrating keeps velocity continuous, and normalising the result means the
   move always finishes exactly at the end of its span whatever the speeds are
   set to — so the profile can be retuned without re-timing anything.

   `speed` is sampled at bin midpoints, which is what makes the accumulated
   table a midpoint-rule integral rather than a left-edge one. */
export const integrateSpeed = (speed, N = 256) => {
  const acc = new Float64Array(N + 1)
  let sum = 0
  for (let i = 1; i <= N; i++) {
    sum += speed((i - 0.5) / N)
    acc[i] = sum
  }
  for (let i = 0; i <= N; i++) acc[i] /= sum

  return (x) => {
    const s = clamp01(x) * N
    const i = Math.min(N - 1, Math.floor(s))
    return acc[i] + (acc[i + 1] - acc[i]) * (s - i)
  }
}
