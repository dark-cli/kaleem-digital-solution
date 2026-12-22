// The clinic's specialty, searched for (the owner, 2026-12-22: "there is almost 170 … search for it not pick from a list"):
// a search field, and under it the names that match, in Arabic or English or by another word people use. Before anything is
// typed only the few common ones show. What is typed and not in the list is taken as it is written.
import { useMemo, useRef } from 'react'
import { Check, Search } from 'lucide-react'
import { Input } from '@/ui/input'
import { cn } from '@/lib/utils'
import { SPECIALTY_LIST } from '../../lib/leads/specialties.ts'
import ClearButton from './ClearButton'

const COMMON = 6, MOST = 8
/** One spelling for search: small letters, no marks, one alef, ya and ta marbuta, no "al" before a word */
const plain = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .split(/[\s,،/()-]+/).filter(Boolean).map((w) => (w.length > 4 ? w.replace(/^(وال|بال|لل|ال)/, '') : w)).join(' ')
const LIST = SPECIALTY_LIST.map(([id, en, ar, also]) => ({ id, en, ar, names: [plain(ar), plain(en)], also: also.map(plain), all: plain([ar, en, ...also].join(' ')) }))

function matches(text) {
  const q = plain(text)
  if (!q) return LIST.slice(0, COMMON)
  const parts = q.split(' ')
  const rank = (s) => (s.names.includes(q) || s.also.includes(q) ? 0 : s.names.some((x) => x.startsWith(q)) ? 1 : s.names.some((x) => ` ${x}`.includes(` ${q}`)) ? 2 : 3)
  return LIST.filter((s) => parts.every((p) => s.all.includes(p))).map((s, i) => [rank(s), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, MOST).map((x) => x[2])
}

export default function SpecialtySearch({ words, clear, lang, value, text, onType, onPick, error, row }) {
  const field = useRef(null)
  const found = useMemo(() => matches(text), [text])
  const picked = value && value !== 'other' ? LIST.find((s) => s.id === value) : null
  const shown = picked ? [picked] : found
  const other = lang === 'ar' ? 'en' : 'ar'
  const take = (s) => onPick(s.id, s[lang])
  return (
    <div className="grid gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input ref={field} name="specialty" type="text" role="combobox" aria-expanded={shown.length > 0} aria-controls="specialty-found" aria-label={words.search} autoComplete="off" maxLength={80}
          enterKeyHint="search" placeholder={words.search} value={text} aria-invalid={error ? true : undefined}
          className="h-12 pointer-coarse:h-12 bg-field ps-11 pe-11 text-base md:text-[1.0625rem]"
          onChange={(ev) => onType(ev.target.value)}
          onKeyDown={(ev) => { if (ev.key === 'Enter' && text.trim() && !picked && found.length && !ev.nativeEvent.isComposing) { ev.preventDefault(); ev.stopPropagation(); take(found[0]) } }} />
        {text && <ClearButton label={clear} onClear={() => { onType(''); field.current?.focus() }} />}
      </div>
      {error && <p className="t-small font-medium text-destructive" aria-live="polite">{error}</p>}
      <div id="specialty-found" role="listbox" aria-label={words.t} className="grid gap-2">
        {shown.map((s) => {
          const on = s.id === value
          return (
            <button key={s.id} type="button" role="option" aria-selected={on} data-specialty={s.id} data-state={on ? 'checked' : 'unchecked'} className={cn(row, 'min-h-13 px-4')} onClick={() => take(s)}>
              <span className="grid flex-1"><span>{s[lang]}</span><span className="t-small font-normal text-muted-foreground" lang={other}><bdi>{s[other]}</bdi></span></span>
              {on && <Check className="size-5 shrink-0 text-primary" strokeWidth={2.25} aria-hidden="true" />}
            </button>
          )
        })}
        {!shown.length && <p className="t-body text-muted-foreground" aria-live="polite">{words.typed}</p>}
      </div>
    </div>
  )
}
