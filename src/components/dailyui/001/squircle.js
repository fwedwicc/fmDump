/*
 * Figma iOS corner smoothing (squircle) for the DOM.
 *
 * Port of the superellipse corner construction Figma uses for its
 * "corner smoothing" slider. Elements opt in with `data-sq`; the element's
 * computed `border-radius` is the corner radius and `--sq` (0..1) is the
 * smoothing amount (defaults to 1, Figma's slider at 100%).
 *
 * Figma strokes sit *inside* the shape and do not push content inward, so
 * borders are never real CSS borders here: an element declares `--bw` / `--bc`
 * and the stroke is drawn as an overlay path clipped by the same squircle,
 * which leaves exactly `--bw` of stroke visible on the inside edge.
 */
(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg'
  // Figma's corner smoothing slider at 100%.
  const DEFAULT_SMOOTHING = 1
  const toRadians = (deg) => (deg * Math.PI) / 180
  const round = (n) => Math.round(n * 100) / 100

  function cornerParams(radius, smoothing, budget) {
    let p = (1 + smoothing) * radius
    const maxSmoothing = budget / radius - 1
    const s = Math.min(smoothing, maxSmoothing)
    p = Math.min(p, budget)

    const arcMeasure = 90 * (1 - s)
    const arcSectionLength = Math.sin(toRadians(arcMeasure / 2)) * radius * Math.SQRT2

    const angleAlpha = (90 - arcMeasure) / 2
    const p3ToP4Distance = radius * Math.tan(toRadians(angleAlpha / 2))

    const angleBeta = 45 * s
    const c = p3ToP4Distance * Math.cos(toRadians(angleBeta))
    const d = c * Math.tan(toRadians(angleBeta))

    const b = (p - arcSectionLength - c - d) / 3
    const a = 2 * b

    return { a, b, c, d, p, l: arcSectionLength, r: radius }
  }

  function squirclePath(width, height, radius, smoothing) {
    const budget = Math.min(width, height) / 2
    const r = Math.min(radius, budget)
    if (r <= 0) return `M 0 0 L ${round(width)} 0 L ${round(width)} ${round(height)} L 0 ${round(height)} Z`

    const { a, b, c, d, p, l } = cornerParams(r, smoothing, budget)
    const n = round

    return [
      `M ${n(width - p)} 0`,
      `c ${n(a)} 0 ${n(a + b)} 0 ${n(a + b + c)} ${n(d)}`,
      `a ${n(r)} ${n(r)} 0 0 1 ${n(l)} ${n(l)}`,
      `c ${n(d)} ${n(c)} ${n(d)} ${n(b + c)} ${n(d)} ${n(a + b + c)}`,
      `L ${n(width)} ${n(height - p)}`,
      `c 0 ${n(a)} 0 ${n(a + b)} ${n(-d)} ${n(a + b + c)}`,
      `a ${n(r)} ${n(r)} 0 0 1 ${n(-l)} ${n(l)}`,
      `c ${n(-c)} ${n(d)} ${n(-(b + c))} ${n(d)} ${n(-(a + b + c))} ${n(d)}`,
      `L ${n(p)} ${n(height)}`,
      `c ${n(-a)} 0 ${n(-(a + b))} 0 ${n(-(a + b + c))} ${n(-d)}`,
      `a ${n(r)} ${n(r)} 0 0 1 ${n(-l)} ${n(-l)}`,
      `c ${n(-d)} ${n(-c)} ${n(-d)} ${n(-(b + c))} ${n(-d)} ${n(-(a + b + c))}`,
      `L 0 ${n(p)}`,
      `c 0 ${n(-a)} 0 ${n(-(a + b))} ${n(d)} ${n(-(a + b + c))}`,
      `a ${n(r)} ${n(r)} 0 0 1 ${n(l)} ${n(-l)}`,
      `c ${n(c)} ${n(-d)} ${n(b + c)} ${n(-d)} ${n(a + b + c)} ${n(-d)}`,
      'Z'
    ].join(' ')
  }

  function strokeOverlay(el, d, width, height, borderWidth, borderColor) {
    let svg = el.querySelector(':scope > svg.sq-stroke')
    if (!svg) {
      svg = document.createElementNS(SVG_NS, 'svg')
      svg.setAttribute('class', 'sq-stroke')
      svg.appendChild(document.createElementNS(SVG_NS, 'path'))
      el.appendChild(svg)
    }
    svg.setAttribute('width', width)
    svg.setAttribute('height', height)
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
    svg.setAttribute('preserveAspectRatio', 'none')

    const path = svg.firstChild
    path.setAttribute('d', d)
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', borderColor)
    // Half of the stroke falls outside the shape and is removed by the element's
    // clip-path, which is what makes it an inside stroke of exactly borderWidth.
    path.setAttribute('stroke-width', borderWidth * 2)
  }

  function apply(el) {
    const rect = el.getBoundingClientRect()
    const width = rect.width
    const height = rect.height
    if (!width || !height) return

    const style = getComputedStyle(el)
    if (el.dataset.sqRadius === undefined) {
      el.dataset.sqRadius = String(parseFloat(style.borderTopLeftRadius) || 0)
    }
    const radius = parseFloat(el.dataset.sqRadius)
    const smoothingProp = style.getPropertyValue('--sq').trim()
    const smoothing = smoothingProp === '' ? DEFAULT_SMOOTHING : parseFloat(smoothingProp)

    const d = squirclePath(width, height, radius, smoothing)
    el.style.clipPath = `path("${d}")`
    // `overflow: hidden` clips children to the *border-radius*, not to clip-path,
    // so a leftover radius would round the corners back off inside the squircle.
    // The radius lives in dataset.sqRadius from here on.
    el.style.borderRadius = '0'

    const borderWidth = parseFloat(style.getPropertyValue('--bw')) || 0
    const borderColor = style.getPropertyValue('--bc').trim()
    if (borderWidth > 0 && borderColor) {
      if (style.position === 'static') el.style.position = 'relative'
      strokeOverlay(el, d, width, height, borderWidth, borderColor)
    }
  }

  /*
   * The frame is centred, so whatever is left over after centring decides where
   * every edge in the design lands. A vertical scrollbar makes that leftover
   * odd, the frame starts on a half device pixel, and then every 1px border in
   * the mockup straddles two device pixels at 50% each — a soft grey smear
   * instead of a line. Nudge the frame back onto the device grid.
   *
   * This only fixes the global offset. Figma's own metrics are fractional in
   * places (284.67px columns, a 299.25px calendar, 35.25px date rows), so some
   * edges stay off-grid no matter what — they are off-grid in Figma's render
   * too, and matching it means keeping them.
   */
  function snapFrameToDeviceGrid() {
    const frame = document.querySelector('.frame')
    if (!frame) return
    frame.style.transform = 'none'
    const rect = frame.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    const offset = (v) => (Math.round(v * dpr) - v * dpr) / dpr
    const dx = offset(rect.left)
    const dy = offset(rect.top)
    if (dx || dy) frame.style.transform = `translate(${dx}px, ${dy}px)`
  }

  function applyAll() {
    snapFrameToDeviceGrid()
    document.querySelectorAll('[data-sq]').forEach(apply)
  }

  const run = () => requestAnimationFrame(applyAll)

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run)
  } else {
    run()
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(run)
  window.addEventListener('resize', run)
  window.addEventListener('load', run)
})()
