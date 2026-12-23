// The calm section's one line (illustrations.jsx CalmIllustration draws it, scenes.js moves it): the same points once in a
// tangle and once as the quiet wave through the four stations, so one can turn into the other. In a 360 × 206 box, from
// the start side; Arabic mirrors it (x → 360 − x).
const N = 90
export const WAVE = (t) => [44 + 272 * t, 116 - 19 * Math.cos(3 * Math.PI * t)]
const TANGLE = (t) => [180 + (70 + 78 * Math.sin(Math.PI * t)) * Math.sin(12.1 * t + 0.6), 104 + (44 + 24 * Math.cos(5 * t)) * Math.sin(19.7 * t + 1.1)]
const line = (at, rtl) => Array.from({ length: N + 1 }, (_, i) => at(i / N)).map(([x, y], i) => `${i ? 'L' : 'M'}${(rtl ? 360 - x : x).toFixed(1)} ${y.toFixed(1)}`).join('')
export const wavePath = (rtl) => line(WAVE, rtl)
export const tanglePath = (rtl) => line(TANGLE, rtl)
/** Where the patient's file stands at t along the line: over it */
export const fileAt = (t, rtl) => { const [x, y] = WAVE(t); return [rtl ? 360 - x : x, y - 50] }
