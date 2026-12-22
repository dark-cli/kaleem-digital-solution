// RULE: the bear's motion, as Compose moves him in the app (SignInBear.kt on the preview branch): its easings, its
// keyframes (an easing is for the stretch that STARTS at its keyframe, as Compose's `using`), its springs (mass 1,
// a damping ratio and a stiffness) and tweens. Time is in milliseconds of the bear's own clock, which stops while he
// is off screen or the tab is hidden.

export type Ease = (u: number) => number

export const linear: Ease = (u) => u

/** A CSS-style cubic Bézier easing (x1, y1, x2, y2), solved for x by Newton's method with bisection behind it */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const x = (t: number) => ((ax * t + bx) * t + cx) * t
  const y = (t: number) => ((ay * t + by) * t + cy) * t
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  return (u) => {
    if (u <= 0) return 0
    if (u >= 1) return 1
    let t = u
    for (let i = 0; i < 8; i++) {
      const e = x(t) - u
      if (Math.abs(e) < 1e-6) return y(t)
      const d = dx(t)
      if (Math.abs(d) < 1e-6) break
      t -= e / d
    }
    let lo = 0
    let hi = 1
    t = u
    for (let i = 0; i < 30; i++) {
      const v = x(t)
      if (Math.abs(v - u) < 1e-6) break
      if (v < u) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return y(t)
  }
}

/** Material's FastOutSlowInEasing */
export const fastOutSlowIn = cubicBezier(0.4, 0, 0.2, 1)

/** One keyframe: its time (ms), its value, and the easing of the stretch that starts at it (linear when none) */
export type Frame = [number, number, Ease?]

/** A keyframes spec: its length and its frames. With no frame at 0 it starts from where the value is; with none at
 *  the end it ends on the animation's target */
export interface Keys {
  duration: number
  frames: Frame[]
}

/** A keyframes spec's value at `t` ms, starting from `from` and ending on `to` */
export function keysAt(k: Keys, from: number, to: number, t: number): number {
  const f: Frame[] = []
  if (k.frames.length === 0 || k.frames[0][0] > 0) f.push([0, from])
  f.push(...k.frames)
  if (f[f.length - 1][0] < k.duration) f.push([k.duration, to])
  if (t <= 0) return f[0][1]
  for (let i = 0; i < f.length - 1; i++) {
    const [t0, v0, e] = f[i]
    const [t1, v1] = f[i + 1]
    if (t <= t1) {
      const u = t1 > t0 ? (t - t0) / (t1 - t0) : 1
      return v0 + (v1 - v0) * (e ?? linear)(u)
    }
  }
  return to
}

/** A value of an infinite transition from `a` to `b`, `ms` long, restarting or reversing; `t` the clock */
export function repeating(t: number, ms: number, a: number, b: number, ease: Ease, reverse: boolean): number {
  const n = Math.floor(t / ms)
  const u = (t - n * ms) / ms
  const v = reverse && n % 2 === 1 ? ease(1 - u) : ease(u)
  return a + (b - a) * v
}

/** An infinite keyframes transition (from `a` at 0 to `b` at its end) at clock `t` */
export function repeatingKeys(t: number, k: Keys, a: number, b: number): number {
  return keysAt(k, a, b, t % k.duration)
}

type Run =
  | { kind: 'spring'; target: number; damping: number; stiffness: number }
  | { kind: 'keys'; keys: Keys; start: number; from: number; target: number }
  | { kind: 'tween'; ms: number; start: number; from: number; target: number; ease: Ease }

/** A value that animates: Compose's Animatable (a new animation cuts the one running) and animate*AsState */
export class Anim {
  value: number
  velocity = 0
  private run: Run | null = null

  constructor(value: number) {
    this.value = value
  }

  /** Where it is going (its value when still) */
  get target(): number {
    return this.run ? this.run.target : this.value
  }

  get moving(): boolean {
    return this.run !== null
  }

  snap(v: number) {
    this.value = v
    this.velocity = 0
    this.run = null
  }

  /** A spring to `target`; a spring already running there keeps its course, as animate*AsState does */
  spring(target: number, damping: number, stiffness: number) {
    if (this.run?.kind === 'spring' && this.run.target === target) return
    if (!this.run && this.value === target) return
    this.run = { kind: 'spring', target, damping, stiffness }
  }

  keys(target: number, keys: Keys, now: number) {
    this.velocity = 0
    this.run = { kind: 'keys', keys, start: now, from: this.value, target }
  }

  tween(target: number, ms: number, now: number, ease: Ease = linear) {
    if (this.run?.kind === 'tween' && this.run.target === target) return
    if (!this.run && this.value === target) return
    this.velocity = 0
    this.run = { kind: 'tween', ms, start: now, from: this.value, target, ease }
  }

  /** Moves it to the clock's `now`; `dt` ms since the last step */
  step(now: number, dt: number) {
    const r = this.run
    if (!r) return
    switch (r.kind) {
      case 'keys': {
        const t = now - r.start
        if (t >= r.keys.duration) {
          this.snap(r.target)
          return
        }
        this.value = keysAt(r.keys, r.from, r.target, t)
        return
      }
      case 'tween': {
        const u = r.ms > 0 ? (now - r.start) / r.ms : 1
        if (u >= 1) {
          this.snap(r.target)
          return
        }
        this.value = r.from + (r.target - r.from) * r.ease(u)
        return
      }
      case 'spring': {
        // Mass 1: x'' = −k(x − target) − 2ζ√k·x', in 1 ms steps (semi-implicit Euler)
        const k = r.stiffness
        const c = 2 * r.damping * Math.sqrt(k)
        let left = Math.min(dt, 64) / 1000
        while (left > 0) {
          const h = Math.min(left, 0.001)
          const a = -k * (this.value - r.target) - c * this.velocity
          this.velocity += a * h
          this.value += this.velocity * h
          left -= h
        }
        if (Math.abs(this.value - r.target) < 0.001 && Math.abs(this.velocity) < 0.01) this.snap(r.target)
        return
      }
    }
  }
}
