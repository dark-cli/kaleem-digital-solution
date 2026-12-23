// Illustrations of the page's ideas, in the brochures' style (bear-brand/brochure-ideas): abstract rounded rows, grey
// bars for text, the queue-number circles. Not screens; the few words inside are labels that say what a thing is
// (the owner, 2026-12-22: a drawing must read at a glance), given by the page in its language.
// Inline SVG in the page's role colours (card, primary, muted, selected, border), drawn by Astro with no JS. Mirrored
// for Arabic by placing every shape from the other side (x → W − x); the digits are never flipped. Decorative
// (aria-hidden): the section's words carry the meaning.
// The three sizes (GrowthScene, the owner's pick of 2026-12-22) are a small isometric world on the brand's ice: THE
// FLOE (a white slab) is The Bear, the system under a clinic; THE BLOCKS on it are the clinic (plain blocks: they show
// how much there is, never real departments); THE DEEP BLOCK, the doctor's badge over it, is the doctor who began. Their motion is CSS only
// (bear-demo.css "It grows").
import { Activity, Bell, Calculator, Check, ConciergeBell, FlaskConical, HeartPulse, Pill, Stethoscope } from 'lucide-react'
import { WAVE, fileAt, tanglePath, wavePath } from './calm-line.js'

const C = { card: 'var(--card)', primary: 'var(--primary)', onPrimary: 'var(--primary-foreground)', muted: 'var(--muted)', selected: 'var(--selected)', line: 'var(--border)', bar: 'var(--input)' }

/** Positions from the start side: in Arabic the start is the right */
const sideOf = (W, rtl) => ({
  x: (x, w = 0) => (rtl ? W - x - w : x),
  cx: (x) => (rtl ? W - x : x),
})

/** A card's top band: both top corners rounded (the same shape from either side) */
const topBand = (x, y, w, h, r) => `M${x} ${y + h}V${y + r}a${r} ${r} 0 0 1 ${r} ${-r}H${x + w - r}a${r} ${r} 0 0 1 ${r} ${r}V${y + h}Z`

const bottomBand = (x, y, w, h, r) => `M${x} ${y}H${x + w}V${y + h - r}a${r} ${r} 0 0 1 ${-r} ${r}H${x + r}a${r} ${r} 0 0 1 ${-r} ${-r}Z`

/** From the patient's phone to the clinic's queue (the brochure's own drawing), read in the page's direction: he
    picks a time on his phone, a line carries it across, and the same time is a new numbered row in
    the clinic's queue (named in its header, the row tagged "new booking"); the bell is his reminder. The words inside are
    the page's (labels), at a size that stays readable on a phone. */
export function BookingIllustration({ rtl, labels }) {
  const W = 460
  const s = sideOf(W, rtl)
  const px = 12, py = 56, pw = 184, ph = 272 // the phone, at the start
  const qx = 248, qy = 112, qw = 200 // the clinic's queue, at the end
  const rows = [5, 6, 7]
  const at = py + 222 // the phone's button and the queue's new row sit on one line
  const time = '10:30'
  const text = { fontSize: 15, fontWeight: 500 }
  const days = []
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
    const picked = r === 1 && c === 3
    days.push(<rect key={`${r}${c}`} className={picked ? 'bk-picked' : 'bk-day'} x={s.x(px + 20 + c * 25, 18)} y={py + 78 + r * 25} width="18" height="18" rx="5" fill={picked ? C.primary : C.muted} />)
  }
  const tip = [[qx - 4, at], [qx - 14, at - 6], [qx - 14, at + 6]].map(([x, y]) => `${s.cx(x)},${y}`).join(' ')
  return (
    <svg viewBox={`0 32 ${W} 302`} overflow="visible" className="scene-svg h-auto w-full max-w-lg" aria-hidden="true" focusable="false">
      <g className="bk-queue drawing-lift">
        <rect x={s.x(qx, qw)} y={qy} width={qw} height={36 + rows.length * 52} rx="16" fill={C.card} />
        <path d={topBand(s.x(qx, qw), qy, qw, 36, 16)} fill={C.primary} />
        <text x={s.cx(qx + 16)} y={qy + 23.5} textAnchor="start" fill={C.onPrimary} style={text}>{labels.queue}</text>
        {rows.map((n, i) => {
          const y = qy + 36 + i * 52
          const fresh = n === 7
          return (
            <g key={n} className={fresh ? 'bk-fresh' : 'bk-row'}>
              {fresh && <path d={bottomBand(s.x(qx, qw), y, qw, 52, 16)} fill={C.selected} />}
              {i > 0 && <line x1={s.cx(qx)} x2={s.cx(qx + qw)} y1={y} y2={y} stroke={C.line} strokeWidth="1" />}
              <circle cx={s.cx(qx + 28)} cy={y + 26} r="14" fill={fresh ? C.primary : C.muted} />
              <text x={s.cx(qx + 28)} y={y + 30.5} textAnchor="middle" fontSize="13" fontWeight="600"
                fill={fresh ? C.onPrimary : 'var(--foreground)'} style={{ fontVariantNumeric: 'tabular-nums' }}>{n}</text>
              {fresh ? (
                <>
                  <text x={s.cx(qx + 52)} y={y + 22} textAnchor="start" fill="var(--color-brochure-deep)" style={{ fontSize: 15, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{time}</text>
                  <text x={s.cx(qx + 52)} y={y + 41} textAnchor="start" fill={C.primary} style={{ fontSize: 14, fontWeight: 500 }}>{labels.fresh}</text>
                </>
              ) : (
                <>
                  <rect x={s.x(qx + 52, 96 - i * 12)} y={y + 17} width={96 - i * 12} height="7" rx="3.5" fill={C.bar} />
                  <rect x={s.x(qx + 52, 56)} y={y + 30} width="56" height="5" rx="2.5" fill={C.muted} />
                </>
              )}
            </g>
          )
        })}
      </g>
      <g className="bk-phone drawing-lift">
        <rect x={s.x(px, pw)} y={py} width={pw} height={ph} rx="28" fill={C.card} />
        <rect x={s.x(px + 68, 48)} y={py + 12} width="48" height="5" rx="2.5" fill={C.muted} />
        <circle cx={s.cx(px + 34)} cy={py + 48} r="14" fill={C.selected} />
        <Stethoscope x={s.cx(px + 34) - 8} y={py + 40} width="16" height="16" color={C.primary} strokeWidth={1.75} />
        <rect x={s.x(px + 56, 80)} y={py + 39} width="80" height="7" rx="3.5" fill={C.bar} />
        <rect x={s.x(px + 56, 52)} y={py + 52} width="52" height="5" rx="2.5" fill={C.muted} />
        {days}
        {[0, 1, 2].map((i) => (
          <rect key={i} className="bk-slot" x={s.x(px + 20 + i * 50, 44)} y={py + 160} width="44" height="24" rx="12"
            fill={i === 1 ? C.card : C.card} stroke={C.line} strokeWidth="1.5" />
        ))}
        <g className="bk-button">
        <rect x={s.x(px + 18, pw - 36)} y={py + 202} width={pw - 36} height="40" rx="12" fill={C.primary} />
        <text x={s.cx(px + pw / 2)} y={py + 227.5} textAnchor="middle" fill={C.onPrimary} style={{ fontSize: 16, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{time}</text>
        </g>
      </g>
      {/* the booking on its way: from the phone's picked time to the queue's new row */}
      <clipPath id={`way-${rtl ? 'ar' : 'en'}`}><rect className="bk-way" x={s.x(px + pw, qx - px - pw)} y={at - 12} width={qx - px - pw} height="24" /></clipPath>
      <g clipPath={`url(#way-${rtl ? 'ar' : 'en'})`}>
      <path d={`M${s.cx(px + pw + 6)} ${at}H${s.cx(qx - 12)}`} fill="none" stroke="var(--color-brochure-sky)" strokeWidth="2.5" strokeDasharray="7 6" strokeLinecap="round" />
      <polygon points={tip} fill="var(--color-brochure-sky)" />
      </g>
      <g className="bk-bell">
      <circle cx={s.cx(px + pw - 12)} cy={py + 6} r="22" fill="var(--color-brochure-sky)" stroke="var(--color-brochure-deep)" strokeWidth="4" />
      <Bell x={s.cx(px + pw - 12) - 11} y={py - 5} width="22" height="22" color="var(--color-brochure-deep)" strokeWidth={1.75} />
      </g>
    </svg>
  )
}


// ── The three sizes ──
const K = 0.866 // cos 30°
const n = (v) => +v.toFixed(1)
const pts = (list) => list.map(([x, y]) => `${n(x)},${n(y)}`).join(' ')

/** The projection: a unit of `u` px, the floor's origin at (ox, oy); in Arabic every point from the other side */
function world(u, ox, oy, W, rtl) {
  const P = (x, y, z = 0) => {
    const sx = ox + (x - y) * K * u
    return [rtl ? W - sx : sx, oy + (x + y) * 0.5 * u - z * u]
  }
  return { P, u, rtl }
}

const PAINT = {
  floe: ['var(--color-iso-floe)', 'var(--color-iso-floe-side)', 'var(--color-iso-floe-shade)'],
  seed: ['var(--color-iso-seed)', 'var(--color-brochure-navy)', 'var(--color-brochure-deep)'],
  near: ['var(--color-iso-near)', 'var(--color-iso-near-side)', 'var(--color-iso-near-shade)'],
  far: ['var(--color-iso-far)', 'var(--color-iso-far-side)', 'var(--color-iso-far-shade)'],
}

/** A box standing at (x, y, z), w along x, d along y, h high: its top and its two near walls */
function Box({ w3, at: [x, y, z = 0], size: [w, d, h], paint, className, style }) {
  const { P } = w3
  const [top, side, shade] = PAINT[paint]
  const a = P(x, y, z + h), b = P(x + w, y, z + h), c = P(x + w, y + d, z + h), e = P(x, y + d, z + h)
  const c0 = P(x + w, y + d, z), e0 = P(x, y + d, z), b0 = P(x + w, y, z)
  return (
    <g className={className} style={style}>
      <polygon points={pts([e, c, c0, e0])} fill={side} />
      <polygon points={pts([c, b, b0, c0])} fill={shade} />
      <polygon points={pts([a, b, c, e])} fill={top} />
    </g>
  )
}

// The kinds of block (the owner, 2026-12-22: "more block types"): plain shapes that differ, so a bigger clinic reads as more
// KINDS of work and not only more of it. None stands for a department.

/** A round block: r its radius in the floor's units; with `dome`, a round roof */
function Round({ w3, at: [x, y], size: [w, , h], paint, id, dome, className, style }) {
  const [top, side, shade] = PAINT[paint]
  const r = w / 2, [cx, cy] = w3.P(x + r, y + r, h), [, by] = w3.P(x + r, y + r, 0)
  const u = w3.u, rx = n(r * u * 1.2247), ry = n(r * u * 0.7071), l = n(cx - rx), e = n(cx + rx)
  return (
    <g className={className} style={style}>
      <linearGradient id={id} x1={w3.rtl ? 1 : 0} x2={w3.rtl ? 0 : 1} y1="0" y2="0"><stop offset="0.3" stopColor={side} /><stop offset="0.8" stopColor={shade} /></linearGradient>
      <path d={`M${l} ${n(cy)}V${n(by)}A${rx} ${ry} 0 0 0 ${e} ${n(by)}V${n(cy)}Z`} fill={`url(#${id})`} />
      {dome ? <path d={`M${l} ${n(cy)}A${rx} ${n(rx * 0.92)} 0 0 1 ${e} ${n(cy)}A${rx} ${ry} 0 0 1 ${l} ${n(cy)}Z`} fill={top} />
        : <ellipse cx={n(cx)} cy={n(cy)} rx={rx} ry={ry} fill={top} />}
    </g>
  )
}

/** Two steps: a lower block and a taller, narrower one at its back */
function Steps({ w3, at: [x, y], size: [w, d, h], paint, className, style }) {
  return (
    <g className={className} style={style}>
      <Box w3={w3} at={[x, y, 0]} size={[w, d, h * 0.55]} paint={paint} />
      <Box w3={w3} at={[x, y, h * 0.55]} size={[w * 0.62, d * 0.62, h * 0.45]} paint={paint} />
    </g>
  )
}

/** Layers: slabs of the two blues, one on another */
function Layers({ w3, at: [x, y], size: [w, d, h], paint, className, style }) {
  const count = Math.max(2, Math.round(h / 0.42)), t = h / count, other = paint === 'near' ? 'far' : 'near'
  return (
    <g className={className} style={style}>
      {Array.from({ length: count }, (_, i) => <Box key={i} w3={w3} at={[x, y, i * t]} size={[w, d, t]} paint={(count - i) % 2 ? paint : other} />)}
    </g>
  )
}

/** A pitched roof, its ridge along x */
function Roof({ w3, at: [x, y], size: [w, d, h], paint, className, style }) {
  const { P } = w3, [top, side, shade] = PAINT[paint]
  const wall = h * 0.58, m = y + d / 2
  return (
    <g className={className} style={style}>
      <polygon points={pts([P(x, y, wall), P(x + w, y, wall), P(x + w, m, h), P(x, m, h)])} fill={side} />
      <polygon points={pts([P(x, y + d, wall), P(x + w, y + d, wall), P(x + w, y + d, 0), P(x, y + d, 0)])} fill={side} />
      <polygon points={pts([P(x + w, y, wall), P(x + w, m, h), P(x + w, y + d, wall), P(x + w, y + d, 0), P(x + w, y, 0)])} fill={shade} />
      <polygon points={pts([P(x, m, h), P(x + w, m, h), P(x + w, y + d, wall), P(x, y + d, wall)])} fill={top} />
    </g>
  )
}

/** A block with the medical cross on its front wall, upright (lying on the top it read as an X) */
function Cross({ w3, at: [x, y], size: [w, d, h], paint, className, style }) {
  const a = 0, b = 0.33, c = 0.67, e = 1, m = Math.min(w, h) * 0.56
  const plus = [[b, a], [c, a], [c, b], [e, b], [e, c], [c, c], [c, e], [b, e], [b, c], [a, c], [a, b], [b, b]]
  return (
    <g className={className} style={style}>
      <Box w3={w3} at={[x, y, 0]} size={[w, d, h]} paint={paint} />
      <polygon points={pts(plus.map(([i, j]) => w3.P(x + (w - m) / 2 + i * m, y + d, h - (Math.min(w, h) - m) / 2 - j * m)))} fill={paint === 'near' ? 'var(--color-iso-floe)' : 'var(--color-iso-seed)'} />
    </g>
  )
}

/** A line icon on a block's wall, lying in the wall's plane and never mirrored: `wall` front (along x) or side (along y) */
function Mark({ w3, at: [x, y], size: [w, d, h], kind, wall, icon: Icon, paint }) {
  const k = kind === 'steps' ? 0.62 : 1 // on steps, the upper one's wall
  const W = w * k, D = d * k, along = wall === 'front' ? W : D
  const m = Math.min(along * 0.74, h * 0.72, 0.62), gap = (along - m) / 2, top = h - Math.min(gap, (h - m) / 2)
  const on = (i) => (wall === 'front' ? w3.P(x + i, y + D, top) : w3.P(x + W, y + i, top))
  // read from the wall's left end on the screen, whichever that is
  const [a, b] = on(gap)[0] < on(gap + m)[0] ? [on(gap), on(gap + m)] : [on(gap + m), on(gap)]
  return (
    <g transform={`matrix(${[(b[0] - a[0]) / 24, (b[1] - a[1]) / 24, 0, (m * w3.u) / 24, a[0], a[1]].map((v) => +v.toFixed(3)).join(' ')})`}>
      <Icon width="24" height="24" color={paint === 'near' ? 'var(--color-iso-floe)' : 'var(--color-iso-seed)'} strokeWidth={2.4} />
    </g>
  )
}

const Dome = (props) => <Round {...props} dome />
const KINDS = { box: Box, round: Round, dome: Dome, steps: Steps, layers: Layers, roof: Roof, cross: Cross }

/** The floe: a thin slab whose top is the floor (z = 0), and its flat shadow on the band under it */
function Floe({ w3, size: [w, d], shadow = 'var(--color-iso-shadow)', paint = 'floe', className }) {
  const { P } = w3
  const t = 0.26, drop = 0.42
  return (
    <g className={className}>
      <polygon points={pts([P(0, d, -t - drop), P(w, d, -t - drop), P(w, 0, -t - drop), P(0, 0, -t - drop)])} fill={shadow} />
      <Box w3={w3} at={[0, 0, -t]} size={[w, d, t]} paint={paint} />
    </g>
  )
}

/** The doctor who began: the deep block, and over it a round badge pointing at it with the doctor, flat and facing the
    reader: a head, a white coat with a V collar, a stethoscope (the owner's pick of four, 2026-12-22) */
function Seed({ w3, at: [x, y], size: [w, d, h], id, className, style }) {
  const [tx, ty] = w3.P(x + w / 2, y + d / 2, h)
  const ink = 'var(--color-brochure-deep)', white = 'var(--color-brochure-on)'
  return (
    <g className={className} style={style}>
      <Box w3={w3} at={[x, y, 0]} size={[w, d, h]} paint="seed" />
      <g transform={`translate(${n(tx)} ${n(ty)})`}>
        <path d="M-5.5 -12L0 0L5.5 -12Z" fill={ink} />
        <clipPath id={id}><circle cx="0" cy="-29" r="18" /></clipPath>
        <circle cx="0" cy="-29" r="18.7" fill="var(--color-iso-seed)" stroke={ink} strokeWidth="2" />
        <g clipPath={`url(#${id})`}>
          <path d="M-12.5 -8V-18.5a9.5 9.5 0 0 1 9.5 -9.5H3a9.5 9.5 0 0 1 9.5 9.5V-8Z" fill={white} />
          <path d="M-4 -28L0 -21L4 -28Z" fill="var(--color-iso-seed)" />
          <path d="M-6.3 -27.6C-6.3 -17 6.3 -17 6.3 -27.6" fill="none" stroke={ink} strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="6" cy="-17.6" r="2.3" fill={ink} />
        </g>
        <circle cx="0" cy="-35.6" r="6.2" fill={white} />
      </g>
    </g>
  )
}

/** It grows with you: the same clinic at three sizes, drawn at one scale. The deep block is where he began and
    keeps the front corner; the blocks behind it only say how much there is. The floe under them is the system:
    at every size exactly as big as the clinic. Each block: [x, y, w, d, h, paint, kind, { wall: icon }]; a block
    has one sign at most, on one wall (the owner, 2026-12-22): a cross block takes no icon. */
const SEED = [1.15, 1.15, 1]
const GROWTH = {
  // one doctor is already two blocks: the doctor and the reception (the owner, 2026-12-22); its bell stays beside the
  // doctor at every size
  small: { floe: [3.15, 2.1], blocks: [[0.35, 0.5, 0.95, 1, 0.75, 'near', 'box', { front: ConciergeBell }]] },
  mid: {
    floe: [3.5, 3.5],
    blocks: [[0.35, 0.35, 0.9, 0.9, 1.5, 'near', 'steps', { side: HeartPulse }], [1.5, 0.35, 0.8, 0.8, 0.7, 'far', 'round'], [0.35, 1.5, 0.9, 0.8, 1.25, 'far', 'cross'], [0.35, 2.55, 0.9, 0.4, 0.65, 'near', 'box', { front: ConciergeBell }], [2.55, 0.35, 0.4, 0.9, 0.65, 'near', 'box', { side: Pill }]],
  },
  big: {
    floe: [5.5, 5.5],
    blocks: [
      [0.35, 0.35, 1.1, 1.1, 2.7, 'near', 'steps', { front: Activity }], [1.7, 0.35, 0.9, 1.1, 1.9, 'far', 'layers'], [0.35, 1.7, 1.1, 0.9, 2.1, 'far', 'cross'], [2.85, 0.35, 0.9, 0.9, 1.2, 'near', 'round'],
      [0.35, 2.85, 0.9, 0.9, 1.4, 'near', 'layers'], [4, 0.35, 1.15, 0.9, 0.85, 'far', 'roof'], [0.35, 4, 0.9, 1.15, 0.95, 'far', 'steps'], [1.7, 1.7, 1.2, 1.2, 1.5, 'near', 'cross'],
      [3.15, 1.5, 0.95, 0.95, 0.55, 'far', 'dome'], [1.5, 3.15, 1.2, 0.9, 1.05, 'far', 'roof'], [4.3, 1.5, 0.85, 1, 0.7, 'near', 'box', { side: Pill }], [1.5, 4.3, 0.85, 0.85, 0.55, 'near', 'round'],
      [3.15, 2.95, 0.9, 0.9, 0.6, 'near'], [2.95, 4.1, 0.9, 1.05, 0.6, 'far', 'box', { front: ConciergeBell }], [4.3, 2.75, 0.85, 1.1, 0.6, 'far', 'box', { side: FlaskConical }],
    ],
  },
}
// The day's mess before: loose papers and notes, [x, y, turn, note?]. Only seen while the scene plays
const SHEETS = [[52, 58, -16], [112, 138, 12], [96, 34, 8, true], [176, 88, -9], [214, 152, 18, true], [246, 44, 14], [300, 122, -14], [318, 60, 9, true], [40, 142, 10, true]]

/** A calmer clinic (the owner, 2026-12-23: "the weakest one"): the day's loose papers and tangled line gather into one
    file on one quiet line, and the patient's file (7) goes along it by itself: reception, doctor, lab (whose result goes
    back to the doctor), accounts. Drawn finished; scenes.js plays it from the mess (the .cm- parts). */
export function CalmIllustration({ rtl, labels }) {
  const W = 360
  const s = sideOf(W, rtl)
  const icons = [ConciergeBell, Stethoscope, FlaskConical, Calculator]
  const stations = icons.map((Icon, i) => { const [x, y] = WAVE(i / 3); return { Icon, x: s.cx(x), y, label: labels[i] } })
  const [, doctor, lab, accounts] = stations
  const way = rtl ? -1 : 1
  const [fx, fy] = fileAt(1, rtl)
  return (
    <svg viewBox={`0 0 ${W} 206`} overflow="visible" className="scene-svg h-auto w-full max-w-xl" aria-hidden="true" focusable="false">
      <path className="cm-line" d={wavePath(rtl)} data-tangle={tanglePath(rtl)} fill="none" stroke="var(--color-iso-far-side)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path className="cm-gone" d={wavePath(rtl)} pathLength="1" strokeDasharray="1 1" fill="none" stroke={C.primary} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      {stations.map(({ Icon, x, y, label }) => (
        <g key={label} className="cm-station">
          <rect x={x - 26} y={y - 26} width="52" height="52" rx="16" fill={C.card} stroke="var(--color-iso-far-side)" strokeWidth="2" />
          <Icon x={x - 12} y={y - 12} width="24" height="24" color="var(--color-brochure-navy)" strokeWidth={1.75} />
          <g className="cm-lit">
            <rect x={x - 26} y={y - 26} width="52" height="52" rx="16" fill={C.primary} />
            <Icon x={x - 12} y={y - 12} width="24" height="24" color={C.onPrimary} strokeWidth={1.75} />
          </g>
          <text x={x} y={y + 47} textAnchor="middle" fill="var(--foreground)" style={{ fontSize: 14, fontWeight: 500 }}>{label}</text>
        </g>
      ))}
      {/* the result's way back, over the line */}
      <path className="cm-back" d={`M${lab.x - way * 22} ${lab.y - 32}Q${(lab.x + doctor.x) / 2 + way * 8} ${lab.y - 62} ${doctor.x + way * 32} ${doctor.y - 58}`} fill="none" stroke={C.primary} strokeWidth="2" strokeLinecap="round" strokeDasharray="2 6" />
      <g className="cm-result" transform={`translate(${doctor.x + way * 24} ${doctor.y - 32})`}>
        <rect x="-13" y="-16" width="26" height="32" rx="6" fill={C.card} stroke={C.primary} strokeWidth="2" />
        <path d="M-7 -7h14M-7 -1h9" stroke="var(--color-iso-far-shade)" strokeWidth="2.5" strokeLinecap="round" />
        <Check x={-7} y={1} width="14" height="14" color={C.primary} strokeWidth={3} />
      </g>
      {SHEETS.map(([x, y, turn, note], i) => (
        <g key={i} className="cm-sheet" data-x={s.cx(x)} data-y={y} data-turn={turn} transform={`translate(${s.cx(x)} ${y}) rotate(${turn})`}>
          {note
            ? <><rect x="-13" y="-13" width="26" height="26" rx="4" fill="var(--color-brochure-sky)" /><path d="M-7 -4h14M-7 3h8" stroke="var(--color-iso-seed)" strokeWidth="2" strokeLinecap="round" opacity=".6" /></>
            : <><rect x="-16" y="-20" width="32" height="40" rx="5" fill={C.card} stroke="var(--color-iso-far-shade)" strokeWidth="1.5" /><path d="M-9 -10h18M-9 -3h18M-9 4h11" stroke="var(--color-iso-far-side)" strokeWidth="2.5" strokeLinecap="round" /></>}
        </g>
      ))}
      <g className="cm-file" transform={`translate(${fx} ${fy})`}>
        <path d="M-22 -12a5 5 0 0 1 5 -5h10l5 5h19a5 5 0 0 1 5 5v18a5 5 0 0 1 -5 5h-34a5 5 0 0 1 -5 -5Z" fill="var(--color-brochure-deep)" stroke={C.card} strokeWidth="2.5" />
        <text x="0" y="8.5" textAnchor="middle" fill={C.onPrimary} style={{ fontSize: 17, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>7</text>
      </g>
      <g className="cm-done">
        <circle cx={accounts.x + way * 24} cy={accounts.y + 20} r="11" fill="var(--color-brochure-sky)" stroke={C.card} strokeWidth="2.5" />
        <Check x={accounts.x + way * 24 - 7} y={accounts.y + 13} width="14" height="14" color="var(--color-brochure-deep)" strokeWidth={3} />
      </g>
    </svg>
  )
}

/** For the page that follows the scroll (scenes.js): the big clinic's blocks in the order it grows, one clinic all the way.
    1 the reception beside the doctor, 2 the blocks round them, 3 the outer rows */
const stageOf = ([x, y, , , , , , icons]) => (icons?.front === ConciergeBell ? 1 : x > 1.3 && y > 1.3 ? 2 : 3)

export function GrowthScene({ size, rtl, staged }) {
  const { floe: [fw, fd], blocks } = GROWTH[size]
  const u = 33, W = 340, top = Math.max(1.5, ...blocks.map((b) => b[4] - (b[0] + b[1]) * 0.5)) * u + 10
  const H = Math.round(top + ((fw + fd) / 2) * u + 0.68 * u + 8)
  const w3 = world(u, W / 2 - ((fw - fd) / 2) * K * u, top, W, rtl)
  const seedAt = [fw - 0.35 - SEED[0], fd - 0.35 - SEED[1]] // the front corner
  const order = [...blocks].sort((a, b) => a[0] + a[2] + a[1] + a[3] - (b[0] + b[2] + b[1] + b[3]))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`h-auto w-full ${staged ? 'scene-svg' : ''}`} aria-hidden="true" focusable="false">
      <Floe w3={w3} size={[fw, fd]} className="grow-floe" />
      {order.map(([x, y, w, d, h, paint, kind = 'box', icons = {}], i) => {
        const Kind = KINDS[kind]
        const block = { w3, at: [x, y], size: [w, d, h], paint }
        return (
          <g key={i} className="grow-block" data-stage={staged ? stageOf([x, y, w, d, h, paint, kind, icons]) : undefined}>
            <Kind {...block} id={`round-${size}-${staged ? 's' : ''}${i}`} />
            {Object.entries(icons).map(([wall, icon]) => <Mark key={wall} {...block} kind={kind} wall={wall} icon={icon} />)}
          </g>
        )
      })}
      <Seed w3={w3} at={seedAt} size={SEED} id={`doctor-${size}${staged ? '-s' : ''}`} className="grow-seed" />
    </svg>
  )
}
