// RULE: The Bear's S1 doctor bear, animated as in the patients' app's sign-in (SignInBear.kt, BearLava.kt on the
// preview branch), as one React part with no dependency beyond React. It sits in a box of fixed aspect (no layout
// shift); the canvas paints only. Decorative: hidden from screen readers. Motion follows prefers-reduced-motion
// (off: he stands still, the lava at time 0) unless `motion` says otherwise; the clock stops off screen and in a hidden
// tab. On a phone he scrolls with the page (nothing here is fixed or sticky).
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { BRAND, type BearMood, type BearPose } from './art'
import { LAYER_URLS } from './assets'
import { BOX_ASPECT, BearEngine, HEAD, type BearReaction, type BearSettings } from './engine'

export type { BearMood, BearPose, BearReaction }

export interface AnimatedBearProps {
  /** The box's width: px, or any CSS width (default 100%); its height follows (width / 1.52) */
  size?: number | string
  /** What he feels (default: idle, or watching while `field` or `caret` has a caret) */
  mood?: BearMood
  /** A step pose of the app (default his own: arms crossed). Its picture loads when first asked for */
  pose?: BearPose
  /** A field whose caret his eyes follow while it is focused (the app's number field) */
  field?: RefObject<HTMLInputElement | HTMLTextAreaElement | null>
  /** Or the caret's place yourself: 0 (start) … 1 (end); null: none */
  caret?: number | null
  /** His eyes follow the pointer, on a device with a mouse (default true) */
  followPointer?: boolean
  /** The lava behind him (default true) */
  lava?: boolean
  /** The theme's colour: his blues and blob are turned to its hue (default the brand's blue, nothing turned) */
  tint?: string
  /** The page is dark: the blob goes deep and quiet (default: the system's colour scheme) */
  dark?: boolean
  /** Motion on or off (default: off when the system asks for reduced motion) */
  motion?: boolean
  /** A click on him plays this (default 'laugh': the happy hop); null: nothing */
  onClickReaction?: BearReaction | null
  /** The clock held at this many ms: one still frame of the motion (checks, a poster); default it runs */
  at?: number
  /** Where the layers are served, if not bundled (e.g. '/bear'): each is `${assetBase}/bear_s1_<name>.webp` */
  assetBase?: string
  className?: string
  style?: CSSProperties
}

export interface AnimatedBearHandle {
  /** A reaction now: 'nod', 'laugh' or 'shock' (its face for 1.3 s) */
  play(reaction: BearReaction): void
}

function useMedia(query: string, fallback: boolean): boolean {
  const [on, setOn] = useState(fallback)
  useEffect(() => {
    const m = window.matchMedia(query)
    setOn(m.matches)
    const f = () => setOn(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [query])
  return on
}

/** The caret's place in a field, 0 … 1 of its length (its maxLength, or its text) */
function caretOf(el: HTMLInputElement | HTMLTextAreaElement): number {
  let at: number | null = null
  try {
    at = el.selectionEnd
  } catch {
    at = null
  }
  const len = el.maxLength > 0 ? el.maxLength : Math.max(el.value.length, 1)
  return Math.max(0, Math.min(1, (at ?? el.value.length) / len))
}

export const AnimatedBear = forwardRef<AnimatedBearHandle, AnimatedBearProps>(function AnimatedBear(
  {
    size = '100%', mood, pose = 'own', field, caret, followPointer = true, lava = true, tint = BRAND, dark, motion,
    onClickReaction = 'laugh', at, assetBase, className, style,
  },
  ref,
) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<BearEngine | null>(null)
  const [ready, setReady] = useState(false)
  const reduced = useMedia('(prefers-reduced-motion: reduce)', false)
  const systemDark = useMedia('(prefers-color-scheme: dark)', false)
  const mouse = useMedia('(hover: hover) and (pointer: fine)', false)
  const [fieldCaret, setFieldCaret] = useState<number | null>(null)

  const caretAt = caret !== undefined ? caret : fieldCaret
  const settings: BearSettings = {
    mood: mood ?? (caretAt !== null && caretAt !== undefined ? 'watching' : 'idle'),
    pose,
    caret: caretAt ?? null,
    followPointer: followPointer && mouse,
    lava,
    tint,
    dark: dark ?? systemDark,
    motion: motion ?? !reduced,
    at: at ?? null,
  }
  const latest = useRef(settings)
  latest.current = settings

  // The engine, once per canvas
  useEffect(() => {
    const c = canvas.current
    const b = box.current
    if (!c || !b) return
    const url = (name: string) => (assetBase ? `${assetBase.replace(/\/$/, '')}/bear_s1_${name}.webp` : LAYER_URLS[name])
    const e = new BearEngine(c, url, latest.current, () => setReady(true))
    engine.current = e
    const size = () => e.resize(b.clientWidth)
    size()
    const ro = new ResizeObserver(size)
    ro.observe(b)
    let seen = true
    const onScreen = (v: boolean) => {
      seen = v
      e.setVisible(seen && !document.hidden)
    }
    const io = new IntersectionObserver(([entry]) => onScreen(entry.isIntersecting), { rootMargin: '64px' })
    io.observe(b)
    const onVisibility = () => e.setVisible(seen && !document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    const onPointer = (ev: PointerEvent) => {
      if (ev.pointerType !== 'mouse') return
      e.pointAt(ev.clientX, ev.clientY, b.getBoundingClientRect())
    }
    const onLeave = () => e.pointAt(null, null, b.getBoundingClientRect())
    window.addEventListener('pointermove', onPointer, { passive: true })
    document.documentElement.addEventListener('mouseleave', onLeave)
    return () => {
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointermove', onPointer)
      document.documentElement.removeEventListener('mouseleave', onLeave)
      e.destroy()
      engine.current = null
    }
  }, [assetBase])

  // The settings, as they change
  useEffect(() => {
    engine.current?.set(settings)
  })

  // A field's caret, while it is focused
  useEffect(() => {
    const el = field?.current
    if (!el) return
    const update = () => setFieldCaret(document.activeElement === el ? caretOf(el) : null)
    const onSelection = () => {
      if (document.activeElement === el) update()
    }
    const events = ['focus', 'blur', 'input', 'keyup', 'click', 'select'] as const
    for (const ev of events) el.addEventListener(ev, update)
    document.addEventListener('selectionchange', onSelection)
    update()
    return () => {
      for (const ev of events) el.removeEventListener(ev, update)
      document.removeEventListener('selectionchange', onSelection)
    }
  }, [field])

  useImperativeHandle(ref, () => ({ play: (r) => engine.current?.play(r) }), [])

  const width = typeof size === 'number' ? `${size}px` : size
  return (
    <div
      ref={box}
      className={className}
      aria-hidden="true"
      onClick={onClickReaction ? () => engine.current?.play(onClickReaction) : undefined}
      style={{
        position: 'relative',
        width,
        maxWidth: '100%',
        aspectRatio: `${BOX_ASPECT}`,
        cursor: onClickReaction ? 'pointer' : undefined,
        WebkitTapHighlightColor: 'transparent',
        userSelect: 'none',
        ...style,
      }}
    >
      <canvas
        ref={canvas}
        style={{
          position: 'absolute',
          left: 0,
          top: `${-HEAD * 100}%`,
          width: '100%',
          height: `${(1 + HEAD) * 100}%`,
          pointerEvents: 'none',
          opacity: ready ? 1 : 0,
          transition: settings.motion ? 'opacity 240ms ease-out' : undefined,
        }}
      />
    </div>
  )
})
