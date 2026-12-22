// The path, the page's one island: the page itself holds only buttons (the hero's, the booking band's, the steps', the
// last call's, the phone's sticky one), and every one opens the questions' window (the owner, 2026-12-22: "the page has
// one action"). The window's first step is the name and the phone; then one question a screen; then building his test
// clinic. This file holds the page's few behaviours (the buttons, the sticky button, the Back key) and brings the
// window's code when it is first needed; the state is path-store.js.
import { lazy, Suspense, useEffect } from 'react'
import { track } from '../../lib/client/track'
import { usePath, boot, openWindow, followAddress } from './path-store'

const loadWindow = () => import('./PathWindow.jsx')
const PathWindow = lazy(loadWindow)

export default function Path({ words, config }) {
  const s = usePath()
  useEffect(() => {
    // What this browser kept, after the first paint (which is the server's HTML)
    boot({ ...config, words })
    followAddress()
    const onPop = () => followAddress()
    window.addEventListener('popstate', onPop)
    // The window's code comes when the browser is idle, so the first press opens it at once
    const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 1500))
    idle(() => void loadWindow())
    // Every button of the page opens the window: on step 1, or on the question he stopped at
    const onClick = (e) => {
      const contact = e.target.closest?.('[data-contact]')
      if (contact) track('contact_tapped', { how: contact.dataset.contact ?? '', where: contact.dataset.where ?? '' })
      const a = e.target.closest?.('[data-to-start]')
      if (!a) return
      e.preventDefault()
      openWindow(a.dataset.where ?? '')
    }
    document.addEventListener('click', onClick)
    // The phone's sticky button: only while none of the page's own buttons is on screen, so it never doubles one
    const sticky = document.querySelector('[data-sticky]')
    let io
    if (sticky && 'IntersectionObserver' in window) {
      const seen = new Set()
      io = new IntersectionObserver((entries) => {
        for (const en of entries) { if (en.isIntersecting) seen.add(en.target); else seen.delete(en.target) }
        const on = seen.size === 0
        sticky.toggleAttribute('data-on', on)
        sticky.setAttribute('aria-hidden', String(!on))
        sticky.querySelector('a')?.setAttribute('tabindex', on ? '0' : '-1')
      })
      for (const el of document.querySelectorAll('[data-to-start]:not([data-where=sticky])')) io.observe(el)
    }
    return () => { window.removeEventListener('popstate', onPop); document.removeEventListener('click', onClick); io?.disconnect() }
  }, [])
  if (!s.open) return null
  return <Suspense fallback={null}><PathWindow words={words} config={config} /></Suspense>
}
