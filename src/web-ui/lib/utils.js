// shadcn/ui's class joiner, for the new design's parts (src/ui): Tailwind with no prefix
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

// A focus given back, not moved there by the person (a window or a menu closed and its button has the focus again:
// nothing had it before), opens no tooltip: it would stay on the page until the focus moved on (a "Shortcut: N" left on
// New sale after its window closed). Tab still opens it, and so does the pointer.
export const givenBack = e => { if (!e.relatedTarget) e.preventDefault() }
