// RULE: his colour, as the app turns it (SignInBear.kt "His colour"): his blues — the tint masks' pixels — and his blob
// are turned round the hue circle from the brand's blue to the theme's, by the luminance-keeping hue matrix (SVG's and
// CSS's hue-rotate), so the shading stays. At the brand's own blue nothing is turned and the masks aren't drawn.
import { BRAND } from './art'

type Rgb = [number, number, number]

/** A `#rrggbb` (or `#rgb`) colour's channels, 0 … 1 */
export function rgbOf(hex: string): Rgb {
  let h = hex.trim().replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const n = parseInt(h.slice(0, 6), 16)
  if (Number.isNaN(n)) return rgbOf(BRAND)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function hueOf([r, g, b]: Rgb): number {
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const d = mx - mn
  if (d === 0) return 0
  let h: number
  if (mx === r) h = (((g - b) / d) % 6 + 6) % 6
  else if (mx === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return h * 60
}

/** How far round the hue circle (degrees, the short way) from the brand's blue to `colour` */
export function hueTurn(colour: string): number {
  const d = hueOf(rgbOf(colour)) - hueOf(rgbOf(BRAND))
  return ((d + 540) % 360) - 180
}

/** The hue rotation that keeps each pixel's lightness, row by row */
export function hueMatrix(degrees: number): number[] {
  const a = (degrees * Math.PI) / 180
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
  ]
}

/** `hex` turned `degrees` round, at `alpha`, as a CSS colour */
export function turned(hex: string, degrees: number, alpha: number): string {
  const [r, g, b] = rgbOf(hex)
  let out: Rgb = [r, g, b]
  if (Math.abs(degrees) >= 0.5) {
    const m = hueMatrix(degrees)
    const ch = (i: number) => Math.min(1, Math.max(0, m[i] * r + m[i + 1] * g + m[i + 2] * b))
    out = [ch(0), ch(3), ch(6)]
  }
  return `rgba(${Math.round(out[0] * 255)}, ${Math.round(out[1] * 255)}, ${Math.round(out[2] * 255)}, ${alpha})`
}

/** A tint mask turned `degrees` round, once (its alpha kept): null if the picture can't be read (another origin) */
export function tintedMask(img: HTMLImageElement, degrees: number): HTMLCanvasElement | null {
  const c = document.createElement('canvas')
  c.width = img.naturalWidth
  c.height = img.naturalHeight
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(img, 0, 0)
  let data: ImageData
  try {
    data = ctx.getImageData(0, 0, c.width, c.height)
  } catch {
    return null
  }
  const m = hueMatrix(degrees)
  const p = data.data
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] === 0) continue
    const r = p[i]
    const g = p[i + 1]
    const b = p[i + 2]
    p[i] = m[0] * r + m[1] * g + m[2] * b
    p[i + 1] = m[3] * r + m[4] * g + m[5] * b
    p[i + 2] = m[6] * r + m[7] * g + m[8] * b
  }
  ctx.putImageData(data, 0, 0)
  return c
}
