// Each of the three sections puts its drawing together (the owner, 2026-12-23). On a computer the page follows the scroll:
// scrolling down draws it, scrolling up takes it apart, because every movement is a place on the scroll (GSAP's
// ScrollTrigger; the holding still is CSS, bear-demo.css "The page follows the scroll"). On a phone the same timelines are
// played by a presentation (deck.js).
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { deck } from './deck.js'
import { fileAt } from './calm-line.js'

const all = (root, what) => gsap.utils.toArray(root.querySelectorAll(what))

/** The points come with their part of the drawing. 'lit': all there, the present one bright. 'one': one at a time in one
    place. 'stay': each comes and stays, to be read after the drawing has played */
function points(tl, list, how, at) {
  const rest = how === 'lit' ? 0.3 : 0, move = how === 'lit' ? 0 : 18
  list.forEach((li, i) => {
    if (i > 0 || how === 'stay') tl.fromTo(li, { opacity: rest, y: move }, { opacity: 1, y: 0, duration: 0.12 }, at[i])
    if (i < list.length - 1 && how !== 'stay') tl.to(li, { opacity: rest, y: -move, duration: 0.1 }, at[i + 1] - (move ? 0.08 : 0))
  })
}

const SCENES = {
  // the patient's phone → the booking crosses into the queue → the reminder
  booking(tl, el, { phone, rtl }) {
    const side = rtl ? -1 : 1, pop = { transformOrigin: '50% 50%' }
    tl.from(all(el, '.bk-phone'), { y: 90, opacity: 0, duration: 0.35 }, 0)
      .from(all(el, '.bk-day'), { scale: 0, opacity: 0, ...pop, duration: 0.16, stagger: 0.012 }, 0.2)
      .from(all(el, '.bk-picked'), { scale: 0, ...pop, ease: 'back.out(2.5)', duration: 0.2 }, 0.5)
      .from(all(el, '.bk-slot'), { scaleX: 0, opacity: 0, ...pop, duration: 0.16, stagger: 0.04 }, 0.55)
      .from(all(el, '.bk-button'), { scale: 0.6, opacity: 0, ...pop, ease: 'back.out(2)', duration: 0.2 }, 0.68)
      .from(all(el, '.bk-queue'), { x: 90 * side, opacity: 0, duration: 0.32 }, 1)
      .from(all(el, '.bk-row'), { x: 40 * side, opacity: 0, duration: 0.2, stagger: 0.08 }, 1.18)
      .from(all(el, '.bk-way'), { scaleX: 0, transformOrigin: rtl ? '100% 50%' : '0% 50%', ease: 'none', duration: 0.3 }, 1.4)
      .from(all(el, '.bk-fresh'), { x: -46 * side, opacity: 0, duration: 0.25 }, 1.66)
      .from(all(el, '.bk-bell'), { scale: 0, ...pop, ease: 'back.out(2.2)', duration: 0.3 }, 2.1)
      .to(all(el, '.bk-bell'), { keyframes: { rotation: [0, 18, -15, 10, 0] }, ...pop, ease: 'none', duration: 0.4 }, 2.38)
    points(tl, all(el, '.scene-points > li'), phone ? 'stay' : 'lit', phone ? [0.3, 1.1, 2.1] : [0, 1.02, 2])
  },
  // the day's mess → one file on one quiet line → it goes round by itself, the lab's result back to the doctor
  calm(tl, el, { phone, rtl }) {
    const one = (what) => el.querySelector(what), pop = { transformOrigin: '50% 50%' }
    const line = one('.cm-line'), file = one('.cm-file'), stations = all(el, '.cm-station'), lit = all(el, '.cm-lit')
    // from one station to the next along the line, never straight across
    const leg = (i, at, seconds) => {
      const steps = Array.from({ length: 9 }, (_, k) => fileAt((i + k / 8) / 3, rtl))
      tl.fromTo(file, { x: steps[0][0], y: steps[0][1] }, { keyframes: { x: steps.map((p) => p[0]), y: steps.map((p) => p[1]), easeEach: 'none' }, ease: 'sine.inOut', duration: seconds, immediateRender: false }, at)
        .fromTo(one('.cm-gone'), { strokeDashoffset: 1 - i / 3 }, { strokeDashoffset: 1 - (i + 1) / 3, ease: 'sine.inOut', duration: seconds, immediateRender: i === 0 }, at)
        .from(lit[i + 1], { opacity: 0, duration: 0.12 }, at + seconds - 0.1)
    }
    const [x, y] = fileAt(0, rtl)
    all(el, '.cm-sheet').forEach((sheet, i) => {
      const { x: sx, y: sy, turn } = sheet.dataset
      tl.fromTo(sheet, { x: +sx, y: +sy, rotation: +turn }, { y: +sy + (i % 2 ? 5 : -5), rotation: -turn * 0.6, ease: 'sine.inOut', duration: 0.45 }, 0)
        .to(sheet, { x, y, scale: 0.25, rotation: 0, ease: 'power2.in', duration: 0.32 }, 0.45 + i * 0.03)
        .to(sheet, { opacity: 0, duration: 0.05 }, 0.74 + i * 0.03)
    })
    tl.fromTo(line, { attr: { d: line.dataset.tangle } }, { attr: { d: line.getAttribute('d') }, ease: 'power2.inOut', duration: 0.6 }, 0.45)
      .set(file, { x, y }, 0)
      .from(file, { scale: 0, ...pop, ease: 'back.out(2)', duration: 0.25 }, 0.8)
      .from(stations, { scale: 0, ...pop, ease: 'back.out(1.7)', duration: 0.25, stagger: 0.06 }, 0.95)
      .from(one('.cm-gone'), { opacity: 0, duration: 0.02 }, 1.3)
      .from(lit[0], { opacity: 0, duration: 0.12 }, 1.2)
    leg(0, 1.32, 0.3)
    leg(1, 1.72, 0.3)
    const lab = fileAt(2 / 3, rtl)
    tl.from(one('.cm-result'), { x: lab[0], y: lab[1] + 40, ease: 'sine.inOut', duration: 0.36 }, 2.08)
      .from(one('.cm-result'), { opacity: 0, duration: 0.08 }, 2.06)
      .from(one('.cm-back'), { opacity: 0, duration: 0.2 }, 2.2)
    leg(2, 2.5, 0.3)
    tl.from(one('.cm-done'), { scale: 0, ...pop, ease: 'back.out(2.4)', duration: 0.22 }, 2.8)
    points(tl, all(el, '.scene-points > li'), phone ? 'stay' : 'lit', [phone ? 1.2 : 0, 2.08, 2.7])
  },
  // one clinic, from the doctor and the reception to every department
  sizes(tl, el, { phone }) {
    const floe = all(el, '.scene-only .grow-floe'), far = { transformOrigin: '50% 100%' }
    const blocks = (n) => all(el, `.scene-only [data-stage="${n}"]`)
    const land = (n, at, each) => tl.from(blocks(n), { y: -70, opacity: 0, duration: 0.24, stagger: each }, at)
    tl.fromTo(floe, { scale: 0.3, ...far }, { scale: 0.54, ...far, duration: 0.3 }, 0)
      .from(all(el, '.scene-only .grow-seed'), { y: -60, opacity: 0, duration: 0.3 }, 0.05)
    land(1, 0.4, 0)
    tl.to(floe, { scale: 0.8, duration: 0.35 }, 0.95)
    land(2, 1.08, 0.07)
    tl.to(floe, { scale: 1, duration: 0.35 }, 1.95)
    land(3, 2.08, 0.08)
    points(tl, all(el, '.scene-points > li'), phone ? 'one' : 'lit', [0, 1, 2])
  },
}

export async function follow() {
  // the words' real size decides whether a scene fits its screen
  await document.fonts.ready
  gsap.registerPlugin(ScrollTrigger)
  // a phone's address bar coming and going is not a new size
  ScrollTrigger.config({ ignoreMobileResize: true })
  const rtl = document.documentElement.dir === 'rtl'
  gsap.matchMedia().add({ phone: '(max-width: 47.99rem)', wide: '(min-width: 48rem)', upright: '(orientation: portrait)' }, (context) => {
    const { phone } = context.conditions
    const tracks = all(document, '[data-scene]')
    // a scene taller than its screen (a phone on its side, very large letters) is not held: it would hide its foot. On a
    // small phone the booking's points first give up their second line; a phone holds all three scenes or none
    const tall = (track) => {
      const pin = track.firstElementChild
      if (!phone) return pin.scrollHeight > pin.clientHeight + 2
      // on a phone the foot belongs to Previous and Next: nothing may reach under them
      const foot = pin.getBoundingClientRect().bottom - parseFloat(getComputedStyle(pin).paddingBottom)
      return all(pin, '.scene-points > li, .flow-step').some((el) => el.getBoundingClientRect().bottom > foot + 6)
    }
    for (const track of tracks) { delete track.dataset.loose; delete track.dataset.tight }
    if (phone) for (const track of tracks) if (tall(track)) track.dataset.tight = ''
    const over = tracks.filter(tall)
    for (const track of phone && over.length ? tracks : over) track.dataset.loose = ''
    const held = phone && !over.length
    const scenes = tracks.map((track) => {
      const loose = 'loose' in track.dataset
      const tl = gsap.timeline({
        defaults: { ease: 'power2.out' },
        paused: held,
        scrollTrigger: held ? undefined : loose
          ? { trigger: track.querySelector('.scene-draw'), start: 'top 85%', end: 'bottom 75%', scrub: 0.4 }
          : { trigger: track, start: 'top 45%', end: 'bottom bottom', scrub: 0.4 },
      })
      SCENES[track.dataset.scene](tl, track, { phone: held, rtl })
      // the finished drawing stands a moment before the page goes on
      if (!held) tl.to({}, { duration: 0.35 })
      return { track, tl }
    })
    gsap.to('.hero-scene', { '--away': 1, ease: 'none', scrollTrigger: { trigger: '.hero-scene', start: 'top top', end: 'bottom top', scrub: true } })
    const leave = held ? deck(scenes) : () => {}
    return () => { leave(); for (const track of tracks) { delete track.dataset.loose; delete track.dataset.tight } }
  })
}
