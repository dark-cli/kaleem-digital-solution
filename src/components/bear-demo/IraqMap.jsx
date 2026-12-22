// Where the clinic is: a map of Iraq, clicked (the owner, 2026-12-22: "an illustration for the Iraq, and I can choose
// … by clicking … it is more of a district"). First the governorates; one clicked, the map moves in on it and its districts
// are the choices. Another governorate beside it can be clicked straight away; the button over the map goes back to the
// whole country. The place picked is written under it, so a small district's name is read there too. Each shape is a
// radio by keyboard (Tab, then Enter or Space).
import { useState } from 'react'
import { Undo2 } from 'lucide-react'
import { Button } from '@/ui/button'
import { cn } from '@/lib/utils'
import { DISTRICTS as PLACES } from '../../lib/leads/districts.ts'
import { SIZE, GOVERNORATES, DISTRICTS } from './iraq-shapes.js'
import { fill } from './path-store'

// The drawing's size, one unit a pixel so its names stay readable: taller on a phone, where the window is the screen
const WIDE = [448, 344], TALL = [350, 400]
const FONT = 13
// Where a name may move to when its own place is taken
const NUDGES = [[0, 0], [0, 9], [0, -9], [-12, 0], [12, 0], [-14, 9], [14, 9], [-14, -9], [14, -9], [0, 15], [0, -15], [-24, 4], [24, 4]]

/** The names that fit: the larger places first, a name left out where it would lie on another */
function fitting(items, [W, H], letter) {
  const taken = []
  return [...items].sort((a, b) => b.area - a.area).flatMap((item) => {
    const w = item.name.length * FONT * letter + 4, h = FONT + 2
    for (const [nx, ny] of NUDGES) {
      const x = Math.min(W - w / 2 - 2, Math.max(w / 2 + 2, item.x + nx)), y = item.y + ny
      const box = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]
      if (box[1] < 0 || box[3] > H || taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue
      taken.push(box)
      return [{ ...item, x, y }]
    }
    return []
  })
}

export default function IraqMap({ words, cities, lang, governorate, district, onPick, error }) {
  const w = words
  const [VIEW] = useState(() => (matchMedia('(min-width: 48rem)').matches ? WIDE : TALL))
  // Which governorate the map is in on; it opens on the one picked before
  const [inside, setInside] = useState(GOVERNORATES[governorate] ? governorate : null)
  const name = Object.fromEntries(PLACES.map(([id, , en, ar]) => [id, lang === 'ar' ? ar : en]))
  const box = inside ? GOVERNORATES[inside].box : [0, 0, ...SIZE]
  const pad = inside ? 26 : 8
  const scale = Math.min((VIEW[0] - pad * 2) / box[2], (VIEW[1] - pad * 2) / box[3])
  const dx = VIEW[0] / 2 - (box[0] + box[2] / 2) * scale, dy = VIEW[1] / 2 - (box[1] + box[3] / 2) * scale
  const choices = inside
    ? PLACES.filter(([, g]) => g === inside).map(([id]) => ({ id, ...DISTRICTS[id], name: name[id], on: id === district }))
    : Object.entries(GOVERNORATES).map(([id, g]) => ({ id, ...g, name: cities[id], on: id === governorate }))
  const pick = (id) => {
    if (inside) { onPick(inside, id); return }
    setInside(id)
    onPick(id, id === governorate ? district : '')
  }
  const enter = (id) => (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); pick(id) } }
  const labels = fitting(choices.map((c) => ({ ...c, x: c.at[0] * scale + dx, y: c.at[1] * scale + dy })), VIEW, lang === 'ar' ? 0.42 : 0.52)
  const abroad = governorate === 'abroad'
  const place = abroad ? cities.abroad : !governorate ? w.hint
    : district ? fill(w.place, { district: name[district], governorate: cities[governorate] }) : fill(w.pickDistrict, { governorate: cities[governorate] })
  return (
    <div className="grid gap-3">
      <div className={cn('relative overflow-hidden rounded-xl bg-map-water', error && 'ring-2 ring-destructive/60')}>
        <svg viewBox={`0 0 ${VIEW[0]} ${VIEW[1]}`} className="block h-auto w-full" role="radiogroup" aria-label={inside ? fill(w.pickDistrict, { governorate: cities[inside] }) : w.hint}>
          <g className="map-move" style={{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }}>
            {/* the other governorates stay round the open one, quiet, and can be clicked */}
            {inside && Object.entries(GOVERNORATES).filter(([id]) => id !== inside).map(([id, g]) => (
              <path key={id} d={g.d} className="map-far" onClick={() => { setInside(id); onPick(id, '') }} />
            ))}
            {choices.map((c) => (
              <path key={c.id} d={c.d} data-place={c.id} role="radio" tabIndex={0} aria-checked={c.on} aria-label={c.name}
                className="map-place" onClick={() => pick(c.id)} onKeyDown={enter(c.id)}><title>{c.name}</title></path>
            ))}
          </g>
          <g key={inside ?? 'iraq'} className="map-names" aria-hidden="true">
            {labels.map((l) => <text key={l.id} x={l.x} y={l.y + FONT * 0.35} textAnchor="middle" data-on={l.on || undefined} style={{ fontSize: FONT }}>{l.name}</text>)}
          </g>
        </svg>
        {inside && (
          <Button type="button" variant="outline" data-all-iraq className="absolute start-2 top-2 h-11 pointer-coarse:h-11 bg-card" onClick={() => setInside(null)}>
            <Undo2 className="rtl:-scale-x-100" /><span>{w.all}</span>
          </Button>
        )}
        {/* outside Iraq: in the map's empty south-west corner */}
        {!inside && (
          <Button type="button" variant={abroad ? 'default' : 'outline'} data-abroad aria-pressed={abroad} className={cn('absolute bottom-2 left-2 h-11 pointer-coarse:h-11', !abroad && 'bg-card')} onClick={() => onPick('abroad', '')}>{cities.abroad}</Button>
        )}
      </div>
      <p className={cn('t-body', error ? 'text-destructive' : governorate ? 'font-medium' : 'text-muted-foreground')} aria-live="polite" data-place-said>{error ?? place}</p>
    </div>
  )
}
