// RULE: the bear at work — SignInBear.kt's drawing (preview branch) on one canvas, driven by one requestAnimationFrame
// clock: breathing, blinking, the light across his lenses (one clock for every pose, kept inside the glass), his arms
// shifting while he watches, his eyes after a field's caret or the pointer, a mood's reactions, a pose's 250 ms
// cross-fade, his blues turned to a theme colour, the lava behind him. The clock stops while he is off screen or the
// tab is hidden; with motion off he stands still in the mood's pose and the lava's time is 0. Nothing here touches the
// page's layout: the box's size is fixed by its aspect, the canvas only paints.
import {
  ARMS, BEAR_ASPECT, BODY, BOTTOM, COVER_POSES, EYE_X, EYE_Y, FACES, GLASSES, MARGIN, NOSE, OWN_LAYERS, PANEL, PANEL_DARK,
  PICTURES, SLIDE_TURN, SLIDE_Y, TOP, moodFace, shownPose,
  type BearMood, type BearPose, type FaceName, type Picture, type Spot,
} from './art'
import { hueTurn, tintedMask, turned } from './colour'
import { drawLava } from './lava'
import { Anim, fastOutSlowIn as FOSI, repeating, repeatingKeys, type Keys } from './motion'

/** The box is wider than the bear's zone so the lava has room beside him */
export const BOX_ASPECT = BEAR_ASPECT * 1.35
/** How much the canvas reaches above the box (a hop's ears never cut), a share of the box's height */
export const HEAD = 0.07
/** How much of the zone, at its foot, his waist fades out over */
const FADE = 0.09

/** A one-off reaction (the app's: a choice's nod, the right code's laugh, the wrong code's shock) */
export type BearReaction = 'nod' | 'laugh' | 'shock'

export interface BearSettings {
  mood: BearMood
  pose: BearPose
  /** Where a field's caret is, 0 (its start) … 1 (its end); null while no field is followed */
  caret: number | null
  followPointer: boolean
  lava: boolean
  tint: string
  dark: boolean
  motion: boolean
  /** The clock held at this many ms (a still frame of the motion, for checks and pictures); null: it runs */
  at: number | null
}

// The app's infinite transitions
const BLINK: Keys = { duration: 3600, frames: [[1100, 1], [1170, 0.08], [1210, 0.08], [1310, 1]] }
// The light: across (2600 → 3200, linear), then back the way it came (3200 → 4200, eased), as Compose runs the app's
// keyframes (an easing is for the stretch after its keyframe; the end is the target, −1.4)
const GLINT: Keys = { duration: 4200, frames: [[2600, -1.4], [3200, 1.4, FOSI]] }
const SHIFT: Keys = { duration: 5200, frames: [[0, 0], [900, 0], [1700, 1, FOSI], [3300, 1], [4100, 0, FOSI]] }
// The reactions
const NOD_BOB: Keys = { duration: 760, frames: [[0, 0], [170, 14], [380, -3], [530, 7], [760, 0]] }
const NOD_STRETCH: Keys = { duration: 760, frames: [[0, 1], [170, 0.985], [380, 1.005], [530, 0.993], [760, 1]] }
const SHOCK_BOB: Keys = { duration: 420, frames: [[0, 0], [90, -26, FOSI], [420, 0]] }
const SHOCK_STRETCH: Keys = { duration: 420, frames: [[0, 1], [90, 1.04], [260, 0.985], [420, 1]] }
const SHOCK_POP: Keys = { duration: 360, frames: [[0, 0.7], [110, 1.18], [360, 1]] }
const SHOCK_SHAKE: Keys = { duration: 640, frames: [[120, 0], [180, 22], [250, -20], [320, 15], [390, -10], [460, 5], [540, -2], [640, 0]] }
const LAUGH_BOB: Keys = { duration: 900, frames: [[0, 0], [90, 6], [280, -44, FOSI], [450, 0], [620, -20, FOSI], [760, 0], [900, 0]] }
const LAUGH_STRETCH: Keys = { duration: 900, frames: [[0, 1], [90, 0.96], [230, 1.035], [340, 1], [460, 0.96], [600, 1.02], [770, 0.98], [900, 1]] }

/** Where the light is on the canvas */
interface Light {
  x: number
  y: number
}

const over = (l: Light, s: Spot) => l.x > s.x - 60 && l.x < s.x + s.w + 60
const cx = (s: Spot) => s.x + s.w / 2
const cy = (s: Spot) => s.y + s.h / 2

export class BearEngine {
  private ctx: CanvasRenderingContext2D
  private s: BearSettings
  private images = new Map<string, HTMLImageElement | 'loading' | 'failed'>()
  private hue = 0
  private tinted = new Map<string, HTMLCanvasElement>()
  private scratch: HTMLCanvasElement[] = []
  private depth = 0

  // The clock (ms), and what is waiting on it
  private now = 0
  private raf = 0
  private last = -1
  private visible = true
  private alive = true
  private timers: { at: number; gen: number; fn: () => void }[] = []
  private gen = 0
  private reactionGen = 0

  // Size (CSS px) and the device's pixels
  private width = 0
  private dpr = 1

  // The values that move
  private lookX = new Anim(0)
  private lookY = new Anim(0)
  private lean = new Anim(0)
  private turn = new Anim(0)
  private cover = new Anim(0)
  private bob = new Anim(0)
  private shake = new Anim(0)
  private stretch = new Anim(1)
  private pop = new Anim(1)
  private slide = new Anim(0)
  private fade = new Anim(1)
  private face: FaceName
  private picNow: Picture | null = null
  private picFrom: Picture | null = null
  private pointer: { x: number; y: number } | null = null
  private ready = false

  constructor(
    private canvas: HTMLCanvasElement,
    private url: (name: string) => string,
    settings: BearSettings,
    private onReady: () => void,
  ) {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('No 2D canvas')
    this.ctx = ctx
    this.s = settings
    this.face = moodFace(settings.mood)
    this.picNow = this.wantedPicture()
    this.picFrom = this.picNow
    this.cover.snap(settings.mood === 'covering' ? 1 : 0)
    this.retint()
    this.load(OWN_LAYERS)
    // The first mood's own moves, as the app's LaunchedEffect(mood) runs on its first composition
    if (settings.motion) this.onMood(settings.mood)
  }

  // ── Settings, size, visibility ──

  set(next: BearSettings) {
    const was = this.s
    this.s = next
    if (next.tint !== was.tint) this.retint()
    if (next.mood !== was.mood && next.motion) this.onMood(next.mood)
    if (!next.motion) {
      this.face = moodFace(next.mood)
      this.picNow = this.wantedPicture()
      this.picFrom = this.picNow
      this.fade.snap(1)
    }
    if (!next.followPointer) this.pointer = null
    this.wake()
  }

  resize(width: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    if (width === this.width && dpr === this.dpr) return
    this.width = width
    this.dpr = dpr
    const h = width / BOX_ASPECT
    this.canvas.width = Math.round(width * dpr)
    this.canvas.height = Math.round(h * (1 + HEAD) * dpr)
    this.wake()
  }

  setVisible(v: boolean) {
    this.visible = v
    this.wake()
  }

  /** The pointer, from the page (client px); null when it left */
  pointAt(clientX: number | null, clientY: number | null, box: DOMRect) {
    if (clientX === null || clientY === null || !this.s.followPointer) {
      this.pointer = null
      return
    }
    // From the middle of his eyes (row 212, column 505 of the canvas)
    const H = box.width / BOX_ASPECT
    const w = H * BEAR_ASPECT
    const k = w / (1024 - 2 * MARGIN)
    const ex = box.left + (box.width - w) / 2 + (505 - MARGIN) * k
    const ey = box.top + (212 - TOP) * k
    const clamp = (v: number) => Math.max(-1, Math.min(1, v))
    this.pointer = { x: clamp((clientX - ex) / 360), y: clamp((clientY - ey) / 300) }
  }

  /** A reaction now (a click's laugh): its face for 1.3 s, then the mood's again */
  play(r: BearReaction) {
    if (!this.s.motion) return
    const gen = ++this.reactionGen
    switch (r) {
      case 'nod':
        this.face = 'happy'
        this.nod()
        break
      case 'laugh':
        this.face = 'laugh'
        this.bob.keys(0, LAUGH_BOB, this.now)
        this.stretch.keys(1, LAUGH_STRETCH, this.now)
        break
      case 'shock':
        this.face = 'shock'
        this.shock()
        break
    }
    this.after(1300, () => {
      if (gen !== this.reactionGen) return
      this.face = moodFace(this.s.mood)
      if (this.s.mood !== 'shocked') this.slide.spring(0, 0.9, 300)
    }, false)
    this.wake()
  }

  destroy() {
    this.alive = false
    cancelAnimationFrame(this.raf)
  }

  // ── Pictures ──

  private load(spots: Spot[], withTint = this.hue !== 0) {
    let all = true
    for (const s of spots) {
      for (const name of [s.name, withTint ? s.tint : undefined]) {
        if (!name) continue
        const have = this.images.get(name)
        if (have instanceof HTMLImageElement || have === 'failed') continue
        all = false
        if (have === 'loading') continue
        this.images.set(name, 'loading')
        const img = new Image()
        img.decoding = 'async'
        img.src = this.url(name)
        img.decode().then(
          () => {
            if (!this.alive) return
            this.images.set(name, img)
            if (this.hue !== 0 && name.endsWith('_tint')) this.tintOne(name, img)
            this.wake()
          },
          () => this.images.set(name, 'failed'),
        )
      }
    }
    return all
  }

  private loaded(s: Spot) {
    return this.images.get(s.name) instanceof HTMLImageElement
  }

  private pictureSpots(p: Picture): Spot[] {
    return p.lens ? [p.spot, p.lens] : [p.spot]
  }

  private wantedPicture(): Picture | null {
    const pose = shownPose(this.s.pose, this.s.mood)
    if (pose === 'own') return null
    const p = PICTURES[pose]
    // A picture comes in once it is here; until then the one shown stays
    return this.load(this.pictureSpots(p)) && this.loaded(p.spot) ? p : this.picNow
  }

  private retint() {
    this.hue = Math.abs(hueTurn(this.s.tint)) < 0.5 ? 0 : hueTurn(this.s.tint)
    this.tinted.clear()
    if (this.hue === 0) return
    for (const [name, img] of this.images) if (name.endsWith('_tint') && img instanceof HTMLImageElement) this.tintOne(name, img)
    this.load(OWN_LAYERS, true)
  }

  private tintOne(name: string, img: HTMLImageElement) {
    const c = tintedMask(img, this.hue)
    if (c) this.tinted.set(name, c)
  }

  // ── The clock ──

  private get running() {
    return this.s.motion && this.visible && this.alive
  }

  /** Asks for a frame (or, still, one drawing) */
  private wake() {
    if (!this.alive || this.raf) return
    this.raf = requestAnimationFrame(this.frame)
  }

  private frame = (ts: number) => {
    this.raf = 0
    const held = this.s.at
    if (held !== null && this.s.motion) {
      // Held: the infinite motions at that moment, the springs settled where they are going
      this.now = held
      this.tick(0)
      for (const a of [this.lookX, this.lookY, this.lean, this.turn, this.cover, this.fade, this.slide]) a.snap(a.target)
      this.last = -1
      this.draw()
      return
    }
    if (this.running) {
      const dt = this.last < 0 ? 16 : Math.min(ts - this.last, 100)
      this.last = ts
      this.now += dt
      this.tick(dt)
    } else {
      this.last = -1
    }
    this.draw()
    if (this.running) this.raf = requestAnimationFrame(this.frame)
  }

  private after(ms: number, fn: () => void, moodBound = true) {
    this.timers.push({ at: this.now + ms, gen: moodBound ? this.gen : -1, fn })
  }

  private tick(dt: number) {
    const due = this.timers.filter((t) => t.at <= this.now)
    if (due.length) {
      this.timers = this.timers.filter((t) => t.at > this.now)
      for (const t of due) if (t.gen === -1 || t.gen === this.gen) t.fn()
    }
    const s = this.s
    const watching = s.mood === 'watching' || s.mood === 'pleased'
    const look = s.caret !== null ? -0.8 + 1.6 * Math.max(0, Math.min(1, s.caret)) : 0
    const p = watching ? null : this.pointer
    this.lookX.spring(watching ? look : p ? p.x : 0, 0.75, 260)
    this.lookY.spring(watching ? 1 : p ? p.y : 0, 0.8, 160)
    this.lean.spring(watching ? 1 : 0, 0.7, 60)
    this.turn.spring(watching ? look : p ? p.x : 0, 0.7, 120)
    const covering = s.mood === 'covering'
    if (covering) this.load(COVER_POSES)
    this.cover.tween(covering ? 1 : 0, covering ? 620 : 480, this.now)
    // A change of pose: the one going fades out under the one coming (250 ms)
    const want = this.wantedPicture()
    if (want !== this.picNow) {
      this.picFrom = this.picNow
      this.picNow = want
      this.fade.snap(0)
      this.fade.tween(1, 250, this.now)
    }
    for (const a of [this.lookX, this.lookY, this.lean, this.turn, this.cover, this.bob, this.shake, this.stretch, this.pop, this.slide, this.fade]) {
      a.step(this.now, dt)
    }
  }

  /** A new mood's own moves, after what the last one left half done settles */
  private onMood(mood: BearMood) {
    this.gen++
    for (const [a, rest] of [[this.bob, 0], [this.shake, 0], [this.stretch, 1], [this.pop, 1]] as const) {
      if (a.value !== rest) a.spring(rest, 0.8, 300)
    }
    if (mood !== 'shocked') this.slide.spring(0, 0.9, 300)
    switch (mood) {
      case 'pleased':
        this.face = 'happy'
        this.nod()
        break
      case 'shocked':
        // The paws come down first (480 ms from over the eyes)
        if (this.cover.value > 0) {
          this.after(this.cover.value * 480, () => {
            this.face = 'shock'
            this.shock()
          })
        } else {
          this.face = 'shock'
          this.shock()
        }
        break
      case 'delighted':
        this.face = 'laugh'
        this.bob.keys(0, LAUGH_BOB, this.now)
        this.stretch.keys(1, LAUGH_STRETCH, this.now)
        break
      case 'idle':
      case 'watching':
      case 'covering':
        this.face = moodFace(mood)
        break
    }
  }

  private nod() {
    this.bob.keys(0, NOD_BOB, this.now)
    this.stretch.keys(1, NOD_STRETCH, this.now)
  }

  private shock() {
    this.slide.spring(1, 0.45, 420)
    this.bob.keys(0, SHOCK_BOB, this.now)
    this.stretch.keys(1, SHOCK_STRETCH, this.now)
    this.pop.keys(1, SHOCK_POP, this.now)
    this.shake.keys(0, SHOCK_SHAKE, this.now)
  }

  // ── Drawing ──

  private draw() {
    const ctx = this.ctx
    const W = this.width
    if (!W) return
    if (!this.ready) {
      if (!OWN_LAYERS.every((s) => this.loaded(s))) return
      this.ready = true
      this.onReady()
    }
    const H = W / BOX_ASPECT
    const dpr = this.dpr
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    // The zone's coordinates (CSS px), its top HEAD below the canvas's
    ctx.setTransform(dpr, 0, 0, dpr, 0, HEAD * H * dpr)
    const moving = this.s.motion
    const w = H * BEAR_ASPECT
    if (this.s.lava) {
      const tone = this.s.dark ? PANEL_DARK : PANEL
      const t = moving ? this.now / 1000 : 0
      drawLava(ctx, t, W / 2, Math.min(w, W * 0.8), H, turned(tone, this.hue, this.s.dark ? 0.42 : 0.2), turned(tone, this.hue, this.s.dark ? 0.28 : 0.12))
    }
    ctx.save()
    ctx.translate((W - w) / 2, 0)
    const k = w / (1024 - 2 * MARGIN)
    ctx.scale(k, k)
    ctx.translate(-MARGIN, -TOP)
    if (moving) this.drawMoving(ctx)
    else this.drawStill(ctx)
    ctx.restore()
    // His waist fades out over the zone's foot, the lava with him
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const ch = this.canvas.height
    const g = ctx.createLinearGradient(0, 0, 0, ch)
    g.addColorStop(0, '#000')
    g.addColorStop((HEAD + 1 - FADE) / (1 + HEAD), '#000')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = g
    ctx.fillRect(0, 0, this.canvas.width, ch)
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Motion off: the mood's pose, still (no light, eyes open) */
  private drawStill(ctx: CanvasRenderingContext2D) {
    const mood = this.s.mood
    const covering = mood === 'covering'
    if (covering) this.load(COVER_POSES)
    const pic = this.wantedPicture()
    if (pic) {
      this.drawLayer(ctx, pic.spot)
      return
    }
    const coverPose = covering && COVER_POSES.every((s) => this.loaded(s)) ? COVER_POSES.length : 0
    this.drawOwn(ctx, moodFace(mood), coverPose, 0, 0, 0, 0, 1, 1, mood === 'shocked' ? 1 : 0, null)
  }

  private drawMoving(ctx: CanvasRenderingContext2D) {
    const t = this.now
    const blink = repeatingKeys(t, BLINK, 1, 1)
    const glint = repeatingKeys(t, GLINT, -1.4, -1.4)
    const breath = repeating(t, 2600, 0, 1, FOSI, true)
    const sway = repeating(t, 1900, -1, 1, FOSI, true)
    const shift = repeatingKeys(t, SHIFT, 0, 0)
    const lean = this.lean.value
    const turn = this.turn.value
    const lookX = this.lookX.value
    const lookY = this.lookY.value
    const slide = this.slide.value
    // The paws' way up on sixes, as drawn animation: each picture holds, then cuts straight to the next
    const n = COVER_POSES.length
    const p = Math.max(0, Math.min(1, this.cover.value)) * n
    const i = Math.min(Math.floor(p), n - 1)
    let pose = p - i >= 0.5 ? i + 1 : i
    if (pose > 0 && !this.loaded(COVER_POSES[pose - 1])) pose = 0

    ctx.translate(this.shake.value, this.bob.value + 7 * lean)
    rotateAbout(ctx, turn * 1 + sway * 0.5 * lean, 512, BOTTOM + 300)
    scaleAbout(ctx, 1 + 0.004 * breath, (1 + 0.012 * breath - 0.008 * lean) * this.stretch.value, 512, BOTTOM)

    const g = GLASSES
    const light = (pic: Picture | null): Light | null => {
      if (pic) return pic.lens ? { x: cx(pic.lens) + (glint * pic.lens.w) / 2, y: cy(pic.lens) } : null
      return { x: cx(g) + ((glint + lookX * 0.35) * g.w) / 2 + lookX * 2 + turn * 7, y: cy(g) + SLIDE_Y * slide + lookY * 1.5 }
    }
    // The context drawn on: the canvas, or a fading pose's layer
    let target = ctx
    const ctx2 = () => target
    const own = (l: Light | null) =>
      this.drawOwn(ctx2(), this.face, pose, 0.85 * shift * lean, turn, lookX, lookY, blink, this.pop.value, slide, l)
    const posed = (pic: Picture, l: Light | null) => {
      const c = ctx2()
      this.drawLayer(c, pic.spot)
      if (pic.lens && l) this.drawLensLight(c, pic.lens, l)
    }
    const fade = this.fade.value
    const now = this.picNow
    const from = this.picFrom
    if (fade >= 1) {
      if (now) posed(now, light(now))
      else own(light(null))
      return
    }
    // One light through the change, between its places on the two pairs, so it is never seen twice
    const a = light(from)
    const b = light(now)
    const l = a && b ? { x: a.x + (b.x - a.x) * fade, y: a.y + (b.y - a.y) * fade } : (a ?? b)
    const whole = { name: '', x: -200, y: 0, w: 1424, h: 1324 }
    this.inLayer(ctx, whole, 1 - fade * fade, (c) => {
      target = c
      if (from) posed(from, l)
      else own(l)
    })
    this.inLayer(ctx, whole, fade, (c) => {
      target = c
      if (now) posed(now, l)
      else own(l)
    })
    target = ctx
  }

  /** His own pose: body, arms, face and eyes, glasses (or the paws' pictures, 1 … 6) */
  private drawOwn(
    c: CanvasRenderingContext2D, face: FaceName, pose: number, arms: number, turn: number, lookX: number, lookY: number,
    blink: number, pop: number, slide: number, light: Light | null,
  ) {
    if (pose > 0) {
      this.drawLayer(c, COVER_POSES[pose - 1])
      return
    }
    this.drawLayer(c, BODY)
    if (arms > 0.01) this.drawLayer(c, ARMS, arms)
    const headX = turn * 7
    const f = FACES[face]
    c.save()
    c.translate(headX, 0)
    this.drawLayer(c, NOSE)
    this.drawLayer(c, f.patch)
    c.restore()
    const open = face === 'open' ? blink : 1
    for (const e of [f.eye0, f.eye1]) {
      c.save()
      c.translate(lookX * EYE_X + headX, lookY * EYE_Y)
      scaleAbout(c, pop, pop * open, cx(e), cy(e))
      this.drawLayer(c, e)
      c.restore()
    }
    const g = GLASSES
    const ax = lookX * 2 + headX
    const ay = SLIDE_Y * slide + lookY * 1.5
    c.save()
    c.translate(ax, ay)
    rotateAbout(c, SLIDE_TURN * slide, cx(g), cy(g))
    const here = light ? { x: light.x - ax, y: light.y - ay } : null
    if (here && over(here, g)) {
      // The glasses catch the light: a soft band across them, kept on the glasses only
      this.inLayer(c, g, 1, (s) => {
        this.drawLayer(s, g)
        s.globalCompositeOperation = 'source-atop'
        band(s, here, g.h / 2 + 80)
      })
    } else {
      this.drawLayer(c, g)
    }
    c.restore()
  }

  /** The light on a pose's lenses: the band, kept where the glass is seen, as strong as on his own glasses */
  private drawLensLight(c: CanvasRenderingContext2D, lens: Spot, l: Light) {
    const img = this.images.get(lens.name)
    if (!(img instanceof HTMLImageElement) || !over(l, lens)) return
    this.inLayer(c, lens, 0.6, (s) => {
      s.beginPath()
      s.rect(lens.x, lens.y, lens.w, lens.h)
      s.clip()
      band(s, l, lens.h / 2 + 80)
      s.globalCompositeOperation = 'destination-in'
      s.drawImage(img, lens.x, lens.y, lens.w, lens.h)
    })
  }

  /** A layer, and over it its blues turned to the theme's colour (none at the brand's blue) */
  private drawLayer(c: CanvasRenderingContext2D, s: Spot, alpha = 1) {
    const img = this.images.get(s.name)
    if (!(img instanceof HTMLImageElement)) return
    const was = c.globalAlpha
    c.globalAlpha = was * alpha
    c.drawImage(img, s.x, s.y, s.w, s.h)
    if (this.hue !== 0 && s.tint) {
      const t = this.tinted.get(s.tint)
      if (t) c.drawImage(t, s.x, s.y, s.w, s.h)
    }
    c.globalAlpha = was
  }

  /** What `body` draws, in a layer of its own the size of `rect` (in the current coordinates), put down at `alpha` —
   *  the app's saveLayer */
  private inLayer(c: CanvasRenderingContext2D, rect: Spot, alpha: number, body: (s: CanvasRenderingContext2D) => void) {
    if (alpha <= 0.001) return
    const m = c.getTransform()
    const xs: number[] = []
    const ys: number[] = []
    for (const [x, y] of [[rect.x, rect.y], [rect.x + rect.w, rect.y], [rect.x, rect.y + rect.h], [rect.x + rect.w, rect.y + rect.h]]) {
      xs.push(m.a * x + m.c * y + m.e)
      ys.push(m.b * x + m.d * y + m.f)
    }
    const cw = c.canvas.width
    const chh = c.canvas.height
    const bx = Math.max(0, Math.floor(Math.min(...xs)))
    const by = Math.max(0, Math.floor(Math.min(...ys)))
    const bw = Math.min(cw, Math.ceil(Math.max(...xs))) - bx
    const bh = Math.min(chh, Math.ceil(Math.max(...ys))) - by
    if (bw <= 0 || bh <= 0) return
    let sc = this.scratch[this.depth]
    if (!sc) {
      sc = document.createElement('canvas')
      this.scratch[this.depth] = sc
    }
    if (sc.width < bw || sc.height < bh) {
      sc.width = Math.max(sc.width, bw)
      sc.height = Math.max(sc.height, bh)
    }
    const s = sc.getContext('2d')
    if (!s) return
    s.setTransform(1, 0, 0, 1, 0, 0)
    s.globalCompositeOperation = 'source-over'
    s.globalAlpha = 1
    s.clearRect(0, 0, bw, bh)
    s.save()
    s.imageSmoothingEnabled = true
    s.imageSmoothingQuality = 'high'
    s.setTransform(m.a, m.b, m.c, m.d, m.e - bx, m.f - by)
    this.depth++
    try {
      body(s)
    } finally {
      this.depth--
      s.restore()
    }
    c.save()
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = alpha
    c.drawImage(sc, 0, 0, bw, bh, bx, by, bw, bh)
    c.restore()
  }
}

function rotateAbout(c: CanvasRenderingContext2D, degrees: number, x: number, y: number) {
  if (degrees === 0) return
  c.translate(x, y)
  c.rotate((degrees * Math.PI) / 180)
  c.translate(-x, -y)
}

function scaleAbout(c: CanvasRenderingContext2D, sx: number, sy: number, x: number, y: number) {
  c.translate(x, y)
  c.scale(sx, sy)
  c.translate(-x, -y)
}

/** The band of light: soft white (0.55 at its middle), 52 px wide, leaning 24° */
function band(c: CanvasRenderingContext2D, l: Light, reach: number) {
  c.save()
  c.translate(l.x, l.y)
  c.rotate((-24 * Math.PI) / 180)
  const g = c.createLinearGradient(-26, 0, 26, 0)
  g.addColorStop(0, 'rgba(255,255,255,0)')
  g.addColorStop(0.5, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(-26, -reach, 52, 2 * reach)
  c.restore()
}
