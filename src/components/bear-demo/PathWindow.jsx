// The questions' window, loaded only when the path first needs it (Path.jsx, React.lazy): the Dialog, step 1's name
// and phone, the choices, building and refused screens, from the clinic app's shadcn parts.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowRight, BriefcaseMedical, Calculator, Check, CircleCheck, ClipboardList, ConciergeBell, FlaskConical, Lock, MessageCircle, Minus,
  Pill, Plus, Scan, Stethoscope, Syringe, User, X,
} from 'lucide-react'
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui'
import { Button } from '@/ui/button'
import { Input } from '@/ui/input'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/ui/input-group'
import { Label } from '@/ui/label'
import { Checkbox } from '@/ui/checkbox'
import { Popover, PopoverAnchor } from '@/ui/popover'
import { Progress } from '@/ui/progress'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/ui/dialog'
import { cn } from '@/lib/utils'
import ClearButton from './ClearButton'
import { CountryButton, CountryList } from './CountryCode'
import IraqMap from './IraqMap'
import SpecialtySearch from './SpecialtySearch'
import {
  STEPS, STAFF_OF, usePath, closeWindow, answer, answerAll, isLast, next, back, retry, fill, typeName, typePhone, checkName, loadPhone, loadCountries, pickCountry, submitStart, orderHref, submitOrder, testAfterOrder,
} from './path-store'

const Arrow = () => <ArrowRight className="rtl:rotate-180" />

// ── The questions' window: one surface (the window's own card level holds the question and its choices, no inner
// card), its place shown in the header (the step and a thin bar under it), the question the heading. Its height is
// fixed (the foot never jumps between questions): on a phone the whole screen with the foot pinned; on a computer a
// narrow window as tall as the tallest question, a shorter one placed in its middle. ──
export default function PathWindow({ words, config }) {
  const s = usePath()
  const f = words.form
  const q = f.q
  const ordering = s.mode === 'order'
  const dir = config.lang === 'ar' ? 'rtl' : 'ltr'
  // A choice is only chosen; Next goes on, never by itself (the app's: vault/6-mobile/sign-in-start.md "The foot")
  const pick = (name) => (value) => answer(name, value)
  const body = useRef(null)
  const head = useRef(null)
  // The head's pattern alive while the window is open (pattern.js)
  useEffect(() => {
    if (!s.open) return undefined
    let end = null, shut = false
    void import('./pattern.js').then((m) => { if (!shut) end = m.alive(head.current?.querySelector('.brochure-pattern')) }).catch(() => {})
    return () => { shut = true; end?.() }
  }, [s.open])
  // Each new question starts at its top, not where the last one was scrolled to
  useLayoutEffect(() => { if (body.current) body.current.scrollTop = 0 }, [s.step, s.screen])
  // Each new question takes the focus: its first control with a mouse and keyboard, its heading on a touch screen
  // (no keyboard popping up over it; vault/3-design/keyboard.md "A form's window opens with the focus in its first field")
  useEffect(() => {
    if (!s.open || s.screen !== 'form') return
    const t = setTimeout(() => {
      const root = body.current
      if (!root) return
      const fine = matchMedia('(hover: hover) and (pointer: fine)').matches
      const control = root.querySelector('[data-step] [role=radio][data-state=checked], [data-step] [role=radio], [data-step] [role=checkbox], [data-step] input:not([tabindex="-1"])')
      const target = fine && control ? control : head.current?.querySelector('h2')
      target?.focus({ preventScroll: false })
    }, 30)
    return () => clearTimeout(t)
  }, [s.step, s.open, s.screen])
  // Enter goes on: from a choice, or from a number to the next number and then to Next (the keyboard's Next key)
  const onKeyDown = (ev) => {
    if (ev.key !== 'Enter' || ev.nativeEvent.isComposing || s.screen !== 'form') return
    const el = ev.target
    const role = el.getAttribute?.('role')
    if (el.tagName === 'BUTTON' && role !== 'radio' && role !== 'checkbox') return
    if (el.tagName === 'A') return
    ev.preventDefault()
    // Step 1: Enter in the name goes on to the phone (the app's keyboard Next), checking the name as it leaves
    if (s.step === 1 && el.name === 'name') { if (checkName()) body.current.querySelector('input[name=phone]')?.focus(); return }
    if (el.tagName === 'INPUT' && el.name?.startsWith('staff-')) {
      const all = [...body.current.querySelectorAll('input[name^="staff-"]')]
      const after = all[all.indexOf(el) + 1]
      if (after) { after.focus(); after.select(); return }
    }
    // the order's last button is a link: pressed, not gone on from
    if (ordering && isLast(s)) { head.current?.closest('[role=dialog]').querySelector('[data-next]')?.click(); return }
    void go()
  }
  // Next: step 1 sends the lead and goes on to the questions (a refused field takes the focus); a question goes on
  const go = async () => {
    if (s.step !== 1) { next(); return }
    const bad = await submitStart()
    if (bad) body.current?.querySelector(`input[name=${bad}]`)?.focus()
  }
  const deps = s.values.departments ?? []
  const last = isLast(s)
  const form = s.screen === 'form'
  const place = fill(words.start.step, { n: s.step, m: STEPS })
  const said = heading(s, words, ordering)
  return (
    <Dialog open={s.open} onOpenChange={(open) => { if (!open) closeWindow() }}>
      <DialogContent dir={dir} aria-describedby={undefined} onOpenAutoFocus={(e) => e.preventDefault()} onKeyDown={onKeyDown}
        className="inset-0 top-0 start-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 bg-card p-0 text-card-foreground rtl:translate-x-0 sm:max-w-none md:inset-auto md:top-[50%] md:start-[50%] md:h-[min(42rem,92dvh)] md:w-[32rem] md:max-w-[32rem] md:translate-x-[-50%] md:translate-y-[-50%] md:overflow-hidden md:rounded-2xl md:border md:rtl:-translate-x-[-50%]">
        {/* The head, in the page's deep blue: where he is (the step), the question itself, the close X (the Dialog's own);
            the window's name for screen readers */}
        <div ref={head} className="path-head brochure-world shrink-0 overflow-hidden pt-2.5 pb-3.5 md:pt-0 md:pb-6 md:rounded-t-[0.9375rem]">
          <div className="brochure-pattern" aria-hidden="true"><i /></div>
          <DialogTitle className="sr-only">{ordering ? words.order.title : f.title}</DialogTitle>
          <div className="hidden h-14 items-center px-8 pe-14 md:flex">
            {form && <p className="t-small tabular-nums text-brochure-on-muted" aria-hidden="true">{place}</p>}
          </div>
          <header key={`${s.screen}${s.step}`} className="q-in grid gap-0.5 px-5 md:gap-1.5 md:px-8">
            {/* on a phone one line: the question, its place as 2/7, the X */}
            <div className="flex min-h-9 items-center gap-3 pe-9 md:min-h-0 md:pe-0">
              <h2 className="t-h2 flex-1 !text-xl !leading-snug outline-none md:!text-[1.625rem]" tabIndex={-1}>{said.t}</h2>
              {form && <span className="t-small tabular-nums text-brochure-on-muted md:hidden" dir="ltr" aria-hidden="true">{s.step}/{STEPS}</span>}
            </div>
            {said.why && <DialogDescription className="t-small text-brochure-on-muted md:!text-[1.0625rem]">{said.why}</DialogDescription>}
          </header>
          <Progress value={form ? (s.step / STEPS) * 100 : 100} aria-label={place}
            className="absolute inset-x-0 bottom-0 h-1 rounded-none bg-brochure-on/15 [&>*]:bg-brochure-sky" />
        </div>
        <div ref={body} className="flex flex-1 flex-col overflow-y-auto overscroll-contain bg-brochure-ice">
          {/* On a computer a shorter question sits in the window's middle (md:my-auto; a longer one starts at the top and
              scrolls); on a phone each starts at the top, under the header, where the thumb's eye is */}
          <div className={cn('mx-auto w-full max-w-lg px-5 py-5 md:px-8 md:py-6', !(form && STILL.includes(s.step)) && 'md:my-auto')}>
            {form && (
              <section key={s.step} data-step={s.step} className="q-in grid gap-6">
                {s.step === 1 && <StartFields s={s} words={words} dir={dir} />}
                {s.step === 2 && (
                  <div className="grid gap-2">
                    <Choices name="role" value={s.values.role} onPick={pick('role')} error={s.errors.role} dir={dir}
                      options={Object.entries(q.role.options)} icons={ROLE_ICONS} />
                    {/* "Another role": he may say which, or leave it */}
                    {s.values.role === 'other' && (
                      <Input ref={shown} name="roleOther" type="text" aria-label={q.role.other} placeholder={q.role.other} autoComplete="organization-title" maxLength={60} enterKeyHint="next"
                        className={FIELD} value={s.values.roleOther ?? ''} onChange={(e) => answer('roleOther', e.target.value)} />
                    )}
                  </div>
                )}
                {s.step === 3 && <SpecialtySearch words={q.specialty} clear={words.start.clear} lang={config.lang} value={s.values.specialty} text={s.values.specialtyText ?? ''} error={s.errors.specialty} row={ROW}
                  onType={(text) => answerAll({ specialty: '', specialtyText: text })} onPick={(id, name) => answerAll({ specialty: id, specialtyText: name })} />}
                {s.step === 4 && <IraqMap words={q.city} cities={words.cities} lang={config.lang} governorate={s.values.city} district={s.values.district ?? ''} error={s.errors.city}
                  onPick={(city, district) => answerAll({ city, district })} />}
                {s.step === 5 && <Choices name="doctors" value={s.values.doctors} onPick={pick('doctors')} error={s.errors.doctors} dir={dir}
                  options={Object.entries(q.doctors.options).sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b))} />}
                {s.step === 6 && (
                  <fieldset className="grid gap-3">
                    <legend className="sr-only">{q.departments.t}</legend>
                    <div className="grid gap-2">
                      {Object.entries(q.departments.options).map(([d, label]) => {
                        const Icon = DEPARTMENT_ICONS[d]
                        return (
                          <Label key={d} className={ROW}>
                            <Tile><Icon /></Tile>
                            <span className="grid flex-1 gap-0.5">
                              <span>{label}</span>
                              {d === 'xray' && !ordering && <span className="t-small font-normal text-muted-foreground">{q.departments.soon}</span>}
                            </span>
                            <Checkbox name="departments" value={d} checked={deps.includes(d)}
                              onCheckedChange={(on) => answer('departments', on ? [...deps, d] : deps.filter((x) => x !== d))} />
                          </Label>
                        )
                      })}
                    </div>
                    <p className="t-small text-muted-foreground">{q.departments.none}</p>
                  </fieldset>
                )}
                {s.step === 7 && (
                  <div className="grid divide-y divide-border/70 rounded-xl border border-border/70 bg-card">
                    {Object.keys(q.departments.options).filter((d) => deps.includes(d)).map((d) => {
                      const role = STAFF_OF[d]
                      const err = s.errors.staff?.[role]
                      const Icon = DEPARTMENT_ICONS[d]
                      const value = s.values.staff?.[role] ?? ''
                      const put = (v) => answer('staff', { ...s.values.staff, [role]: v })
                      return (
                        <div key={d} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1 px-3 py-2">
                          <Tile><Icon /></Tile>
                          <Label htmlFor={`staff-${role}`} className="t-body font-medium">{q.staff.roles[role]}</Label>
                          {/* one less, the number (it can be typed), one more: the app's stepper (web: pharmacy/parts.jsx) */}
                          <div className="flex items-center gap-1.5">
                            <Button type="button" variant="secondary" size="icon" className="size-11 pointer-coarse:size-11" aria-label={fill(q.staff.less, { role: q.staff.roles[role] })} disabled={!(Number(value) > 0)} onClick={() => put(String(Number(value) - 1))}><Minus /></Button>
                            <Input id={`staff-${role}`} name={`staff-${role}`} inputMode="numeric" pattern="[0-9]*" maxLength={2} dir="ltr" autoComplete="off" enterKeyHint="next"
                              className="t-body h-11 w-14 px-1 pointer-coarse:h-11 text-center tabular-nums md:text-[1.0625rem]" aria-invalid={err ? true : undefined}
                              value={value} onFocus={(e) => e.target.select()} onChange={(e) => put(westernOnly(e.target.value))} />
                            <Button type="button" size="icon" className="size-11 pointer-coarse:size-11" aria-label={fill(q.staff.more, { role: q.staff.roles[role] })} disabled={Number(value) >= 99} onClick={() => put(String(Number(value || 0) + 1))}><Plus /></Button>
                          </div>
                          {err && <p className="t-small col-span-3 font-medium text-destructive">{err}</p>}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            )}
            {s.screen === 'building' && <Building words={words} s={s} />}
            {s.screen === 'ordered' && <Ordered words={words} s={s} />}
            {s.screen === 'refused' && <Refused words={words} s={s} config={config} />}
          </div>
        </div>
        {form && (
          // The foot: Back and Next a pair at its end, in reading order; Next keeps its width with or without Back
          <div className="shrink-0 border-t border-border/70 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-8">
            <div className="flex justify-end gap-2">
              {s.step > 1 && <Button type="button" data-back variant="outline" size="lg" className="t-body h-12 pointer-coarse:h-12 flex-1 md:flex-none md:min-w-28" onClick={back}>{f.back}</Button>}
              {last && ordering ? (
                <Button asChild size="lg" className="t-body h-12 pointer-coarse:h-12 w-[62%] md:w-auto md:min-w-44">
                  <a data-next href={orderHref()} target="_blank" rel="noopener" onClick={(e) => { if (!submitOrder()) e.preventDefault() }}><MessageCircle /><span>{words.order.submit}</span></a>
                </Button>
              ) : <Button type="button" data-next size="lg" className="t-body h-12 pointer-coarse:h-12 w-[58%] md:w-auto md:min-w-44" disabled={s.step === 1 && !s.startValid.phone} onClick={go}>
                <span>{last ? f.submit : f.next}</span><Arrow />
              </Button>}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

// The search and the map stay at the top: what they show changes as he picks, and they must not move under his hand
const STILL = [3, 4]
const ORDER = ['1', '2', '3-5', '6-10', 'more']
const ROLE_ICONS = { 'clinic-owner': BriefcaseMedical, doctor: Stethoscope, manager: ClipboardList, receptionist: ConciergeBell, other: User }

/** What the window's head says: the question, or the screen after them. An order's questions give no reasons about a test clinic */
function heading(s, words, ordering) {
  const o = words.order
  switch (s.screen) {
    case 'building': return { t: words.building.t, why: s.summary }
    case 'refused': return { t: words.refused.title, why: null }
    case 'ordered': return { t: o.sentTitle, why: o.sentBody }
    default: break
  }
  if (s.step === 1) return ordering ? { t: o.title, why: o.why } : { t: words.start.title, why: null }
  const { t, why } = question(words.form.q, s.step)
  if (!ordering) return { t, why }
  return { t, why: s.step === 4 ? why : s.step === 7 ? o.staffWhy : null }
}

const DEPARTMENT_ICONS = { reception: ConciergeBell, lab: FlaskConical, xray: Scan, pharmacy: Pill, nursing: Syringe, accounts: Calculator }
// A choice's row: hairline-edged on the window's surface; picked, the selected tint with a primary hairline
const ROW = 'group t-body flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-border/80 bg-card px-3 py-2 text-start font-medium outline-none transition-colors duration-150 hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-selected has-[[data-state=checked]]:text-selected-foreground has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 data-[state=checked]:border-primary data-[state=checked]:bg-selected data-[state=checked]:text-selected-foreground'
/** A field that came with a choice: brought into view, and ready to type in with a mouse (no keyboard jumps up on a phone) */
const shown = (el) => { if (!el) return; el.scrollIntoView({ block: 'center' }); if (matchMedia('(hover: hover) and (pointer: fine)').matches && !el.value) el.focus() }
const westernOnly = (v) => v.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/\D/g, '')

/** A choice's icon: a 40px soft square in the muted role */
const Tile = ({ children }) => (
  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brochure-ice text-primary transition-colors duration-150 group-data-[state=checked]:bg-card group-data-[state=checked]:text-selected-foreground group-has-[[data-state=checked]]:bg-card group-has-[[data-state=checked]]:text-selected-foreground [&_svg]:size-5 [&_svg]:stroke-[1.75]" aria-hidden="true">{children}</span>
)

// ── Step 1: the name and the phone, as the mobile app's fields (vault/6-mobile/sign-in.md "Step 1", sign-in-start.md
// "No title over a field"): each field's name is its label, its line under it (or its refusal in that line's place).
// The name is checked when the person goes on; the phone is grouped as typed by the domain's parser, a check at its
// end once whole, and Next waits until then (the app's Send the code). ──
const FIELD = 'h-12 pointer-coarse:h-12 bg-field text-base md:text-[1.0625rem]'

function StartFields({ s, words, dir }) {
  const w = words.start
  const id = useId()
  const nameRef = useRef(null)
  const phoneRef = useRef(null)
  const caret = useRef(null)
  // The caret after the same digit once the field shows its grouped text (the app's PhoneTyping)
  useLayoutEffect(() => {
    const el = phoneRef.current
    if (caret.current !== null && el && document.activeElement === el) el.setSelectionRange(caret.current, caret.current)
    caret.current = null
  })
  const nameError = s.startErrors.name
  const phoneError = s.startErrors.phone
  const [lib, setLib] = useState(null)
  const [picking, setPicking] = useState(false)
  const picked = useRef(false)
  const openCountries = (open) => { setPicking(open); if (open) loadCountries().then(setLib).catch(() => setPicking(false)) }
  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor={`${id}-name`} className="t-body font-medium">{w.nameLabel}</Label>
        <div className="relative">
          <Input
            ref={nameRef} id={`${id}-name`} name="name" type="text" autoComplete="name" autoCapitalize="words" maxLength={80}
            enterKeyHint="next" placeholder={w.nameHint} value={s.start.name} className={cn(FIELD, 'pe-11')}
            aria-invalid={nameError ? true : undefined} aria-describedby={nameError ? `${id}-name-error` : undefined}
            onChange={(ev) => typeName(ev.target.value)}
          />
          {s.start.name && <ClearButton label={w.clear} onClear={() => { typeName(''); nameRef.current?.focus() }} />}
        </div>
        {nameError && <p id={`${id}-name-error`} className="t-small font-medium text-destructive" aria-live="polite">{nameError}</p>}
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-phone`} className="t-body font-medium">{w.phoneLabel}</Label>
        {/* One field (the owner, 2026-12-24), shadcn's Input Group: the code, a thin line, the number, its check, its X.
            Left to right in Arabic too, as a number is read, with the X at the page's reading end as on every field
            (the owner, 2026-12-22): [IQ | X 0781 100 0302 ✓] in Arabic */}
        <Popover modal open={picking} onOpenChange={openCountries}>
          <PopoverAnchor asChild>
            <InputGroup dir="ltr" className="h-12 bg-field">
              <CountryButton words={w} country={s.start.country} dial={s.start.dial} />
              <InputGroupInput
                ref={phoneRef} id={`${id}-phone`} name="phone" type="tel" inputMode="tel" autoComplete="tel-national" dir={s.start.phone || s.start.country === 'IQ' ? 'ltr' : dir /* the hint is a sentence */} maxLength={24}
                enterKeyHint="go" placeholder={s.start.country === 'IQ' ? w.phoneHint : fill(w.phoneHintOther, { dial: `\u2066${s.start.dial}\u2069` /* +962, never 962+, in Arabic */ })} value={s.start.phone}
                className="order-2 h-full px-3 text-base tabular-nums pointer-coarse:h-full md:text-[1.0625rem]"
                aria-invalid={phoneError ? true : undefined} aria-describedby={`${id}-phone-line`}
                onFocus={() => void loadPhone()}
                onChange={(ev) => { caret.current = typePhone(ev.target.value, ev.target.selectionStart) }}
              />
              {s.startValid.phone && <CircleCheck className="order-3 me-2 size-5 shrink-0 text-primary max-[359px]:hidden" aria-label={w.phoneWhole} role="img" />}
              {s.start.phone && (
                <InputGroupAddon align="inline-end" className={cn('p-0', dir === 'rtl' ? 'order-1 -me-3 has-[>button]:mr-[-0.75rem]' : 'order-4 has-[>button]:mr-0')}>
                  <InputGroupButton size="icon-sm" tabIndex={-1} aria-label={w.clear} title={w.clear} className="h-11 w-10 text-muted-foreground pointer-coarse:h-11 pointer-coarse:w-10"
                    onMouseDown={(e) => e.preventDefault() /* the keyboard stays up on a phone */} onClick={() => { typePhone('', 0); phoneRef.current?.focus() }}><X /></InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </PopoverAnchor>
          {lib && <CountryList words={w} clear={w.clear} dir={dir} country={s.start.country} lib={lib} onPick={(c) => { picked.current = true; pickCountry(c); setPicking(false) }}
            onShut={(ev) => { if (picked.current) { ev.preventDefault(); picked.current = false; phoneRef.current?.focus() } } /* a pick goes on to the number */} />}
        </Popover>
        {/* Its line: why the number, or the refusal in its place */}
        <p id={`${id}-phone-line`} className={cn('t-small flex items-start gap-2', phoneError ? 'font-medium text-destructive' : 'text-muted-foreground')} aria-live="polite">
          {!phoneError && <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}<span>{phoneError ?? w.notice}</span>
        </p>
      </div>
      {/* a trap for bots: no person sees or reaches it */}
      <div className="absolute -start-[9999px]" aria-hidden="true">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" value={s.values.website ?? ''} onChange={(e) => answer('website', e.target.value)} /></label>
      </div>
    </div>
  )
}

function question(q, step) {
  switch (step) {
    case 2: return q.role
    case 3: return q.specialty
    case 4: return q.city
    case 5: return q.doctors
    case 6: return q.departments
    default: return q.staff
  }
}

/**
 * One question's choices: the RadioGroup's items are the rows themselves (no circle), each with its icon where one
 * means something, the picked one a check at its end. Arrows move between them (Radix's roving focus).
 */
function Choices({ name, value, onPick, options, error, dir, icons = null, two = false }) {
  return (
    <div className="grid gap-2">
      <RadioGroupPrimitive.Root name={name} value={value} onValueChange={onPick} dir={dir} aria-invalid={error ? true : undefined}
        className={cn('grid gap-2', two && 'grid-cols-2')}>
        {options.map(([v, label]) => {
          const Icon = icons?.[v]
          return (
            <RadioGroupPrimitive.Item key={v} value={v}
              className={cn(ROW, icons ? 'min-h-15' : 'min-h-12 px-4 leading-snug', error && 'border-destructive/60')}>
              {Icon && <Tile><Icon /></Tile>}
              <span className="flex-1">{label}</span>
              <RadioGroupPrimitive.Indicator className="shrink-0 text-primary">
                <Check className="size-5" strokeWidth={2.25} aria-hidden="true" />
              </RadioGroupPrimitive.Indicator>
            </RadioGroupPrimitive.Item>
          )
        })}
      </RadioGroupPrimitive.Root>
      {error && <p className="t-small font-medium text-destructive" aria-live="polite">{error}</p>}
    </div>
  )
}

// He takes notes while he waits: the full-body bear alive (full-bear.js: he writes, looks up, blinks, follows the mouse,
// laughs when clicked), standing behind the card under him as behind a desk
function BearWrites() {
  const img = useRef(null)
  useEffect(() => {
    let end = null, gone = false
    void import('./full-bear.js').then((m) => { if (!gone) end = m.bringOne(img.current) }).catch(() => {})
    return () => { gone = true; end?.() }
  }, [])
  return (
    <div className="bear-writes justify-self-center" aria-hidden="true">
      <div className="relative">
        <img ref={img} data-bear-pose="clipboard" src="/bear-demo/fullbody/bear-clipboard-900.webp" width="420" height="900" alt="" className="h-auto w-full max-w-none" />
      </div>
    </div>
  )
}

// Building: the three steps as they truly are (saved, the server making the clinic, opening it). The server's part
// takes a while (about 14 s with no history), so its row counts the seconds and, past 8 s, says why it is still going.
function Building({ words, s }) {
  const b = words.building
  const [secs, setSecs] = useState(0)
  const making = s.marks[1] === 'now'
  useEffect(() => {
    if (!making) return
    const from = Date.now()
    const t = setInterval(() => setSecs(Math.floor((Date.now() - from) / 1000)), 1000)
    return () => clearInterval(t)
  }, [making])
  return (
    <div className="q-in grid justify-items-center gap-6 text-center" aria-live="polite">
      <BearWrites />
      <ol className="relative -mt-6 grid w-full divide-y divide-border/70 rounded-xl border border-border/70 bg-card text-start">
        {b.steps.map((step, i) => (
          <li key={step} className={cn('flex min-h-14 items-center gap-3 px-4 py-3 text-muted-foreground',
            s.marks[i] === 'now' && 'font-medium text-foreground', s.marks[i] === 'done' && 'text-foreground')}>
            <span className={cn('grid size-6 shrink-0 place-items-center rounded-full border-2 border-border',
              s.marks[i] === 'now' && 'animate-spin border-primary border-e-transparent',
              s.marks[i] === 'done' && 'border-success bg-success text-primary-foreground')}>
              {s.marks[i] === 'done' && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <span className="flex-1">{step}</span>
            {i === 1 && making && secs > 0 && <span className="t-small tabular-nums text-muted-foreground" dir="ltr">{fill(b.seconds, { s: secs })}</span>}
          </li>
        ))}
      </ol>
      <p className="t-small text-muted-foreground">{making && secs >= 8 ? b.slow : b.later}</p>
    </div>
  )
}

// The order: written into WhatsApp, where he presses Send; saved with us at the same time, said only when it is
function Ordered({ words, s }) {
  const o = words.order
  return (
    <div className="q-in grid gap-4" aria-live="polite">
      <BearWrites />
      {s.orderKept !== null && <p className="t-body relative -mt-4 flex items-start gap-3 rounded-xl border border-border/70 bg-card p-4">
        {s.orderKept && <CircleCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />}<span>{s.orderKept ? o.saved : o.notSaved}</span>
      </p>}
      <div className="grid gap-2">
        <Button asChild size="lg" className="t-body h-12 pointer-coarse:h-12"><a href={orderHref()} target="_blank" rel="noopener"><MessageCircle /><span>{o.again}</span></a></Button>
        <Button type="button" variant="outline" size="lg" className="t-body h-12 pointer-coarse:h-12 bg-card" onClick={testAfterOrder}>{words.cta}</Button>
      </div>
    </div>
  )
}

function Refused({ words, s, config }) {
  const r = words.refused
  const kind = s.refusal?.kind
  const details = s.refusal?.details ?? {}
  let text
  switch (kind) {
    case 'network': {
      const frees = typeof details.frees === 'string' ? new Date(details.frees) : null
      const when = frees && !Number.isNaN(frees.getTime())
        ? fill(r.networkWhen, { time: new Intl.DateTimeFormat(config.lang === 'ar' ? 'ar-IQ-u-nu-latn' : 'en-GB', { weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(frees) })
        : r.networkSoon
      text = fill(r.network, { when })
      break
    }
    case 'full': text = r.full; break
    case 'bot-check': text = r['bot-check']; break
    case 'staff': text = r.staff; break
    default: text = r.failed
  }
  const canRetry = kind !== 'network' && kind !== 'full'
  return (
    <div className="q-in grid gap-4" role="alert">
      <p className="t-body text-foreground">{text}</p>
      {s.refusal?.kept
        ? <p className="t-small rounded-lg bg-success-soft p-3 text-success-soft-foreground">{r.kept}</p>
        : <p className="t-small rounded-lg bg-muted p-3">{r.notKept}</p>}
      <div className="grid gap-2">
        {canRetry && <Button size="lg" className="t-body h-12 pointer-coarse:h-12 " onClick={retry}>{kind === 'staff' ? r.fixStaff : r.retry}</Button>}
        <Button asChild size="lg" variant={canRetry ? 'outline' : 'default'} className="t-body h-12 pointer-coarse:h-12 ">
          <a href={`${config.whatsapp}?text=${encodeURIComponent(r.whatsappText)}`} data-contact="whatsapp" data-where="refused">
            <MessageCircle />{r.whatsapp}
          </a>
        </Button>
      </div>
    </div>
  )
}
