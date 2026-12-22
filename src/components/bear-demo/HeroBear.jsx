// The hero's bear, animated as in the patients' app (AnimatedBear: breathing, blinking, the glasses' glint; a tap makes
// him laugh). An island hydrated when the browser is idle, inside BearFigure's box, over its static picture until his
// layers are drawn. Reduced motion keeps him still.
import { AnimatedBear } from './AnimatedBear'

export default function HeroBear() {
  // The full-body variant (?bear=full) shows a still pose in his place
  if (typeof document !== 'undefined' && document.documentElement.dataset.bear === 'full') return null
  // The page has one light look (no dark theme): the blob stays light
  const dark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  return <AnimatedBear size="100%" tint="#0A6FC2" lava dark={dark} style={{ position: 'absolute', inset: 0 }} />
}
