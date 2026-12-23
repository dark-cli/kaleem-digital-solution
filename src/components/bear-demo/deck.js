// The page on a phone (the owner, 2026-12-23): the first section scrolls; from the second on it is a presentation. A
// thumb was stopped by the sections that hold still and did not know to go on swiping, so free scrolling ends there:
// Previous and Next move it (and one swipe counts as one of them, so a swipe is never without an answer). A section
// plays its drawing by itself when it is reached; only the sizes have steps, each one a clinic to look at alone.
import { gsap } from 'gsap'

// where a scene stops in its timeline, and the seconds each part takes; null is its end
const PLAYS = { booking: [[null, 5]], calm: [[null, 6]], sizes: [[0.9, 1.4], [1.91, 1.4], [null, 1.6]] }

/** scenes: [{ track, tl }], their timelines paused */
export function deck(scenes) {
  const root = document.documentElement, bar = document.querySelector('[data-step-bar]'), last = document.querySelector('#last')
  const marks = bar.querySelector('[data-step-marks]')
  const list = [...scenes.flatMap(({ track, tl }) => PLAYS[track.dataset.scene].map(([to, seconds]) => ({ el: track.closest('section'), tl, to: to ?? tl.duration(), seconds }))), { el: last }]
  const places = [...document.querySelectorAll('body > header, main > *'), last]
  marks.replaceChildren(...list.slice(0, -1).map(() => document.createElement('i')))
  let at = -1, move = null, before = scrollY
  const topOf = (el) => Math.round(el.getBoundingClientRect().top + scrollY)
  const put = (y) => scrollTo({ top: y, behavior: 'instant' })

  function show(waits) {
    const on = at >= 0
    root.toggleAttribute('data-deck', on)
    // the bar leaves with the last section, and comes back once the page has gone back up
    if (!on || at === list.length - 1) bar.removeAttribute('data-steps')
    else if (!waits) bar.setAttribute('data-steps', '')
    list.slice(0, -1).forEach((_, i) => marks.children[i].toggleAttribute('data-on', i <= at))
    // what is off the screen is not reached by the keyboard or a screen reader either
    for (const el of places) el.inert = on && el !== list[at].el
  }
  function go(to, still) {
    if (to >= list.length || to < -1) return
    const from = at, step = list[to], old = list[from]
    at = to
    show(!still && from === list.length - 1)
    move?.kill()
    const play = () => step?.tl && gsap.to(step.tl, { time: step.to, duration: still ? 0 : step.seconds, ease: 'none', overwrite: true })
    if (old && step && old.el === step.el) return play()
    // going on, the drawing starts from nothing; coming back to it, it stands finished
    if (step?.tl) { gsap.killTweensOf(step.tl); step.tl.time(to > from ? 0 : step.to) }
    let played = to < from
    const start = { y: scrollY }, y = step ? topOf(step.el) : 0
    const arrive = () => {
      move = null
      put(y)
      show()
      if (!played) { played = true; play() }
      // the ones ahead play again when they are reached again
      for (const s of list) if (s.tl && s.el !== step?.el && (!step || topOf(s.el) > y)) { gsap.killTweensOf(s.tl); s.tl.time(0) }
      before = scrollY
    }
    if (still) return arrive()
    move = gsap.to(start, { y, duration: step?.el === last || old?.el === last ? 0.65 : 0.5, ease: 'power2.out', onUpdate() {
      put(start.y)
      if (!played && this.progress() > 0.5) { played = true; play() }
    }, onComplete: arrive })
  }

  // from the first section a swipe reaches the second: it takes over once that one is well in view
  const scrolled = () => {
    const y = scrollY, down = y > before
    before = y
    if (at < 0 && !move && down && y > topOf(list[0].el) - innerHeight * 0.7) go(0)
  }
  const tap = (e) => { const b = e.target.closest('[data-step]'); if (b) go(at + Number(b.dataset.step)) }
  // one swipe, one move. The last section may be taller than a small screen: then it scrolls inside itself
  let touch = null
  const inner = (e) => last.contains(e.target) && last.scrollHeight > last.clientHeight + 2
  const begin = (e) => { touch = at >= 0 && !move && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, top: !inner(e) || last.scrollTop <= 0 } : null }
  const drag = (e) => { if (at >= 0 && e.cancelable && !inner(e) && e.touches.length === 1) e.preventDefault() }
  const end = (e) => {
    if (!touch) return
    const dy = e.changedTouches[0].clientY - touch.y, dx = e.changedTouches[0].clientX - touch.x, { top } = touch
    touch = null
    if (Math.abs(dy) < 48 || Math.abs(dy) < Math.abs(dx) * 1.3 || (dy > 0 && !top)) return
    go(at + (dy < 0 ? 1 : -1))
  }
  // the phone's bars came or went, or it was turned: the section keeps its place
  const sized = () => { if (at >= 0 && !move) put(topOf(list[at].el)) }

  const areas = [document.querySelector('main'), last]
  for (const el of [bar, last]) el.addEventListener('click', tap)
  addEventListener('scroll', scrolled, { passive: true })
  addEventListener('resize', sized)
  for (const el of areas) {
    el.addEventListener('touchstart', begin, { passive: true })
    el.addEventListener('touchmove', drag, { passive: false })
    el.addEventListener('touchend', end)
  }
  // opened again in the middle of the page
  if (scrollY > topOf(list[0].el) - innerHeight * 0.5) go(list.findLastIndex((s, i) => topOf(s.el) - innerHeight * 0.5 <= scrollY && list[i - 1]?.el !== s.el), true)
  return () => {
    move?.kill()
    at = -1
    show()
    for (const { tl } of scenes) gsap.killTweensOf(tl)
    for (const el of [bar, last]) el.removeEventListener('click', tap)
    removeEventListener('scroll', scrolled)
    removeEventListener('resize', sized)
    for (const el of areas) {
      el.removeEventListener('touchstart', begin)
      el.removeEventListener('touchmove', drag)
      el.removeEventListener('touchend', end)
    }
  }
}
