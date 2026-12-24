// The phone field's country, in the style of shadcn studio's phone input (the owner, 2026-12-24): its letters (IQ, no
// flag) as the field's first part, and over the page a list of every country by its full name, in the alphabet's order,
// with a plain search line on top. The names come from the browser, in the page's language.
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { InputGroupAddon, InputGroupButton } from '@/ui/input-group'
import { Input } from '@/ui/input'
import { PopoverContent, PopoverTrigger } from '@/ui/popover'
import { cn } from '@/lib/utils'
import ClearButton from './ClearButton'

export function CountryButton({ words, country, dial }) {
  return (
    <InputGroupAddon className="h-full border-r border-input p-0 has-[>button]:ml-0">
      <PopoverTrigger asChild>
        <InputGroupButton data-country={country} aria-label={`${words.country} ${country} ${dial}`}
          className="t-body h-full min-w-12 justify-center rounded-l-[calc(var(--radius-md)-1px)] rounded-r-none px-3 font-medium text-foreground pointer-coarse:h-full">
          {country}
        </InputGroupButton>
      </PopoverTrigger>
    </InputGroupAddon>
  )
}

/** The list over the page: as wide as the field, right under it; the page's direction for the names */
export function CountryList({ dir, onShut, ...list }) {
  return (
    <PopoverContent id="country-list" dir={dir} align="start" sideOffset={6} collisionPadding={8} avoidCollisions={false /* always under the field, as tall as the room there */} onCloseAutoFocus={onShut}
      className="flex max-h-[min(19rem,var(--radix-popover-content-available-height))] w-(--radix-popover-trigger-width) flex-col overflow-hidden p-0">
      <Countries lang={dir === 'rtl' ? 'ar' : 'en'} {...list} />
    </PopoverContent>
  )
}

/** Made anew each time it opens: an empty search, the chosen country in the middle */
function Countries({ words, clear, lang, country, lib, onPick }) {
  const [text, setText] = useState('')
  const field = useRef(null)
  const options = useRef(null)
  const all = useMemo(() => lib.countryList(lang), [lib, lang])
  const found = useMemo(() => lib.searchCountries(all, text), [lib, all, text])
  const chosen = Math.max(0, all.findIndex((c) => c.id === country))
  const [at, setAt] = useState(chosen)
  const type = (t) => { setText(t); setAt(t.trim() ? 0 : chosen) }
  // It opens on the country chosen, in the middle of the list; the arrows keep theirs in sight
  const opened = useRef(false)
  useLayoutEffect(() => {
    const show = (block) => options.current?.querySelector('[data-at=true]')?.scrollIntoView({ block })
    if (opened.current) { show('nearest'); return undefined }
    // (the popover has its height only once it is placed, two frames on)
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { show('center'); opened.current = true }) })
    return () => cancelAnimationFrame(frame)
  }, [at, text])
  // The arrows and Enter work the list from the search; Enter never goes on to the next question from here
  const onKeyDown = (ev) => {
    if (ev.nativeEvent.isComposing) return
    switch (ev.key) {
      case 'ArrowDown': ev.preventDefault(); setAt(Math.min(at + 1, found.length - 1)); break
      case 'ArrowUp': ev.preventDefault(); setAt(Math.max(at - 1, 0)); break
      case 'Enter': ev.preventDefault(); ev.stopPropagation(); if (found[at]) onPick(found[at]); break
      default: break
    }
  }
  return (
    <>
      <div className="relative shrink-0 border-b">
        <Input ref={field} name="country" type="text" role="combobox" aria-expanded="true" aria-controls="country-options" aria-activedescendant={found[at] ? `country-${found[at].id}` : undefined} aria-label={words.countrySearch}
          autoComplete="off" enterKeyHint="done" maxLength={40} placeholder={words.countrySearch} value={text} onChange={(ev) => type(ev.target.value)} onKeyDown={onKeyDown}
          className="h-11 rounded-none border-0 bg-transparent px-4 pe-11 text-base shadow-none focus-visible:ring-0" />
        {text && <ClearButton label={clear} onClear={() => { type(''); field.current?.focus() }} />}
      </div>
      <div ref={options} id="country-options" role="listbox" aria-label={words.country} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
        {found.map((c, i) => (
          <button key={c.id} id={`country-${c.id}`} type="button" role="option" tabIndex={-1} aria-selected={c.id === country} data-at={i === at} onClick={() => onPick(c)}
            className={cn('t-body flex min-h-10 pointer-coarse:min-h-11 w-full items-center gap-3 rounded-sm px-3 text-start outline-none hover:bg-muted', i === at && 'bg-muted', c.id === country && 'bg-selected text-selected-foreground')}>
            <span className="flex-1">{c.name}</span>
            {c.id === country && <Check className="size-4 shrink-0" aria-hidden="true" />}
            <span dir="ltr" className={cn('tabular-nums', c.id !== country && 'text-muted-foreground')}>{c.dial}</span>
          </button>
        ))}
        {!found.length && <p className="t-body px-3 py-2 text-muted-foreground" aria-live="polite">{words.countryNone}</p>}
      </div>
    </>
  )
}
