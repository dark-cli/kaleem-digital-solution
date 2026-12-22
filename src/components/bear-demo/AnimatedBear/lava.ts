// RULE: the blobs behind the bear, live like a lava lamp — BearLava.kt (preview branch) line for line: a big soft blob
// behind his head and body, a smaller one in another tone beside it and a tiny one, each slowly changing shape. A
// blob's edge is r(θ) = 1 + Σ a_k·sin(k·θ + p_k), k = 2, 3, 4, through 120 points; each phase turns at its own speed
// (periods 9–17 s) and each a_k breathes. With motion off, time stands at 0.

interface Wobble {
  phase: number[]
  period: number[]
  size: number[]
  breathe: number[]
}

const BIG: Wobble = { phase: [0.4, 2.1, 4.0], period: [11.3, -13.7, 16.9], size: [0.075, 0.06, 0.045], breathe: [9.1, 12.7, 15.3] }
const SMALL: Wobble = { phase: [1.7, 0.3, 2.9], period: [-9.7, 14.3, -12.1], size: [0.085, 0.07, 0.05], breathe: [10.3, 8.9, 13.9] }
const TINY: Wobble = { phase: [3.1, 1.2, 0.6], period: [10.9, -15.1, 13.3], size: [0.08, 0.06, 0.04], breathe: [11.7, 9.5, 16.1] }

const TURN = 2 * Math.PI
const POINTS = 120

/** Traces the blob centred at (cx, cy), `rx` by `ry` at rest, at time `t` (s) */
function blob(ctx: CanvasRenderingContext2D, w: Wobble, cx: number, cy: number, rx: number, ry: number, t: number) {
  const p0 = w.phase[0] + (TURN * t) / w.period[0]
  const p1 = w.phase[1] + (TURN * t) / w.period[1]
  const p2 = w.phase[2] + (TURN * t) / w.period[2]
  const a0 = w.size[0] * (1 + 0.2 * Math.sin((TURN * t) / w.breathe[0]))
  const a1 = w.size[1] * (1 + 0.2 * Math.sin((TURN * t) / w.breathe[1] + 1))
  const a2 = w.size[2] * (1 + 0.2 * Math.sin((TURN * t) / w.breathe[2] + 2))
  ctx.beginPath()
  for (let i = 0; i < POINTS; i++) {
    const th = (TURN * i) / POINTS
    const r = 1 + a0 * Math.sin(2 * th + p0) + a1 * Math.sin(3 * th + p1) + a2 * Math.sin(4 * th + p2)
    const x = cx + rx * r * Math.cos(th) * 0.95
    const y = cy + ry * r * Math.sin(th) * 1.05
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

/** A blob filled over what is under it, as the app's opaque tones do on its page: the place is cleared first, so a
 *  see-through tone never adds up where two blobs overlap, whatever the page's colour */
function cover(ctx: CanvasRenderingContext2D, fill: string) {
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = fill
  ctx.fill()
}

/** The lava at time `t` (s): `w` his width, `h` the zone's height, his middle at `mid`; `big`, `other` the two tones */
export function drawLava(ctx: CanvasRenderingContext2D, t: number, mid: number, w: number, h: number, big: string, other: string) {
  ctx.save()
  // The small one first, behind his right shoulder, drifting a little
  const sx = mid + w * (0.3 + 0.04 * Math.sin((TURN * t) / 19.3))
  const sy = h * (0.66 + 0.03 * Math.sin((TURN * t) / 14.1 + 1))
  blob(ctx, SMALL, sx, sy, w * 0.22, h * 0.2, t)
  cover(ctx, other)
  // The big one behind his head and body
  blob(ctx, BIG, mid, h * 0.6, w * 0.56, h * 0.38, t)
  cover(ctx, big)
  // The tiny one behind his left shoulder
  const tx = mid - w * (0.36 + 0.03 * Math.sin((TURN * t) / 17.9 + 2))
  const ty = h * (0.6 + 0.03 * Math.sin((TURN * t) / 12.3))
  blob(ctx, TINY, tx, ty, w * 0.09, h * 0.085, t)
  cover(ctx, other)
  ctx.restore()
}
