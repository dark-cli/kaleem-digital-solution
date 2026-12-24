// The path's one state, its window's: step 1's name and phone, the questions' answers, which screen shows. Kept in this browser on every change
// and restored quietly, with no notice (a field's X or the window's Back is the way out; the owner, 2026-12-22), and
// on the demo server from the first letter on, finished or not (lib/client/visit.ts; the owner, 2026-12-23), where the page is recorded too. The last button asks demo.kaleem.dev for
// the test clinic, or, when he came for the system itself (mode 'order'; the owner, 2026-12-23), sends the same answers to
// us on WhatsApp and saves them (GET /demo/setup, POST /demo/clinics) and hands the browser over to it.
import { useSyncExternalStore } from 'react'
import { VisitSaver, recordVisit } from '../../lib/client/visit'
import { readTags } from '../../lib/client/tags'
import { track, setTrackBase } from '../../lib/client/track'
import { DISTRICTS } from '../../lib/leads/districts.ts'

export const STEPS = 7
export const FIRST_QUESTION = 2
export const STAFF_OF = { reception: 'reception', lab: 'lab', xray: 'xray', pharmacy: 'pharmacy', nursing: 'nurses', accounts: 'accountants' }
const DOCTORS_N = { 1: 1, 2: 2, '3-5': 4, '6-10': 8, more: 12 }
const DEFAULT_STAFF = {
  reception: (d) => (d <= 2 ? 1 : d <= 5 ? 2 : 3), lab: (d) => (d <= 2 ? 1 : 2), xray: () => 1,
  pharmacy: (d) => (d <= 2 ? 1 : 2), nurses: (d) => (d <= 2 ? 1 : d <= 5 ? 2 : 4), accountants: () => 1,
}
// Not one specialty for every doctor: the sample clinic keeps its own then
const SPECIALTY_KEPT_BACK = ['general', 'centre']
const START_KEY = 'bear-demo-start'
const PATH_KEY = 'bear-demo-path'

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g,
  (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16)))
export const westernDigits = (s) => s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
export const fill = (text, values) => text.replace(/\{\{(\w+)\}\}/g, (_, k) => String(values[k] ?? ''))
const read = (key) => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null } }
const write = (key, v) => { try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const emptyValues = () => ({ role: '', roleOther: '', specialty: '', specialtyText: '', city: '', district: '', doctors: '', departments: [], staff: {}, website: '' })
const initial = {
  ready: false,
  start: { name: '', phone: '', country: 'IQ', dial: '+964', sent: false },
  startErrors: { name: null, phone: null },
  startValid: { name: false, phone: false },
  id: '',
  step: 1,
  mode: 'test', // test: his test clinic | order: The Bear for his clinic
  ordered: false, // he asked for the system; stays, so sales sees it whatever he does next
  values: emptyValues(),
  errors: {},
  open: false,
  screen: 'form', // form | building | refused | ordered
  orderKept: null, // is the order saved with us: null while asking
  marks: ['next', 'next', 'next'],
  summary: '',
  refusal: null, // { kind, details }
}

let state = initial
const listeners = new Set()
const set = (patch) => { state = { ...state, ...patch }; for (const l of listeners) l() }
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }
export const usePath = () => useSyncExternalStore(subscribe, () => state, () => initial)

let config = { demoUrl: '', lang: 'ar', words: null }
let phoneE164 = null
let saver = null
let tags = {}
let setup = { days: 14, botCheck: false, staff: { reception: [1, 4], doctors: [1, 10], nurses: [1, 4], lab: [1, 4], pharmacy: [1, 4], accountants: [0, 2] } }
let setupAsked = false

// ── The phone: the domain's own parser (src/lib/phone, the Rust domain as wasm; the mobile app's PhoneTyping) ──
// Loaded once, when the phone field is first focused or the browser is idle, never before the first paint.
let phone = null
let phoneLoading = null
export function loadPhone() {
  phoneLoading ??= import('../../lib/phone/phone.js').then(async (m) => {
    await m.ready()
    phone = m
    // What was typed (or kept) before it came: grouped and judged now
    if (state.start.country !== 'IQ') await loadCountries()
    if (state.start.phone) typePhone(state.start.phone, null, true)
  })
  return phoneLoading
}
// Every other country's numbers (lib/phone/countries.js), loaded only when one is wanted
let countries = null
let countriesLoading = null
export function loadCountries() {
  countriesLoading ??= import('../../lib/phone/countries.js').then((m) => { countries = m; return m }, (e) => { countriesLoading = null; throw e })
  return countriesLoading
}
/** Another country picked: what is typed stays, read again as that country's */
export function pickCountry({ id, dial }) {
  begin()
  set({ start: { ...state.start, country: id, dial } })
  typePhone(state.start.phone, null)
}
/** The phone as the lead keeps it (E.164: + and the domain's international form), or null until whole */
function phoneOf(text) {
  if (state.start.country !== 'IQ') return countries?.readNumber(state.start.country, text) ?? null
  if (!phone) return null
  const r = phone.readPhone('iraq', text)
  return r.kind === 'phone' ? `+${r.value.international}` : null
}

/** Once, from the island: the page's words and settings, what this browser kept, the visit's saver and its recording. */
export function boot(c) {
  if (state.ready) return
  config = c
  tags = readTags()
  setTrackBase({ page: 'bear-demo', lang: c.lang, ...tags })
  track('page_opened')
  const start = read(START_KEY)
  const path = read(PATH_KEY)
  const keptStart = start && typeof start.name === 'string' ? { name: start.name, phone: start.phone ?? '', country: start.country ?? 'IQ', dial: start.dial ?? '+964', sent: start.sent === true } : initial.start
  const keptPath = path && typeof path.id === 'string' ? path : null
  const values = { ...emptyValues(), ...(keptPath?.values ?? {}) }
  const restored = !!(keptStart.name || keptStart.phone || keptPath)
  saver = new VisitSaver(c.demoUrl, () => state.id, visitForm)
  // Answers kept before the lists changed: a specialty with no words of its own is asked again
  if (values.specialty && !values.specialtyText) values.specialty = ''
  // Where he stopped: a question, once step 1 was done; else step 1
  const step = keptStart.sent ? Math.min(keptPath?.step ?? FIRST_QUESTION, STEPS) : 1
  set({ ready: true, start: keptStart, id: keptPath?.id ?? uuid(), step, values, mode: keptPath?.mode === 'order' ? 'order' : 'test', ordered: keptPath?.ordered === true })
  savePath() // (the visit's id, from the first look)
  if (restored) track('form_restored', { step: state.step })
  if (keptStart.name && !nameProblem(keptStart.name)) set({ startValid: { ...state.startValid, name: true } })
  // Everyone who opens the page is recorded, from the start (the owner, 2026-12-23): never put off until the page is idle
  void recordVisit(config.demoUrl, state.id)
  // The parser comes when the browser is idle (or when the window opens, whichever is first)
  // (with the moving background a weak phone is never idle: the time limit)
  const idle = (work) => (window.requestIdleCallback ? window.requestIdleCallback(work, { timeout: 1500 }) : setTimeout(work, 1200))
  idle(() => void loadPhone())
}

const savePath = () => write(PATH_KEY, { id: state.id, step: state.step, mode: state.mode, ordered: state.ordered, values: state.values, at: new Date().toISOString() })
const saveStart = () => write(START_KEY, state.start)

// ── Step 1 ──
const nameProblem = (v) => (v.trim().length < 2 || !/\p{L}/u.test(v) ? config.words.form.errors.name : null)

/** The name is checked when the person tries to go on (the app's: at Next), its refusal under it */
export function checkName() {
  const problem = nameProblem(state.start.name)
  set({ startErrors: { ...state.startErrors, name: problem }, startValid: { ...state.startValid, name: !problem } })
  return !problem
}

let started = false
const begin = () => { if (!started) { started = true; track('form_started') } }

export function typeName(raw) {
  begin()
  // A refusal goes as the person types again; it comes back only at the next try
  set({ start: { ...state.start, name: raw }, startErrors: { ...state.startErrors, name: null }, startValid: { ...state.startValid, name: false } })
  saveStart()
  saver.soon()
}

/**
 * The phone field after an edit (the app's PhoneTyping): grouped as typed, the caret after the same digit, a +964 or
 * 00964 turned into the 0, Arabic-Indic digits read. Returns where the caret goes (null: leave it). Until the parser
 * has come, what is typed is kept as it is, its digits made Western. Another country's number is grouped as that
 * country writes it; a number typed or pasted with its own + or 00 picks its country once it is whole.
 */
export function typePhone(raw, caret, quiet = false) {
  if (!quiet) begin()
  let shown = westernDigits(raw)
  let at = caret
  const code = /^\s*(\+|00)/.test(shown)
  if (code) {
    if (!countries) void loadCountries().then(() => { if (state.start.phone === shown) typePhone(shown, null, true) }).catch(() => {})
    const own = countries?.withItsCode(shown)
    if (own) {
      set({ start: { ...state.start, country: own.country, dial: countries.dialOf(own.country) } })
      shown = own.country === 'IQ' ? `0${own.national}` : countries.groupNumber(own.country, own.national, 0).shown
      raw = shown
      at = caret === null ? null : shown.length
      caret = at
    }
  }
  const iraqi = state.start.country === 'IQ'
  // (a + of another country, not whole yet: left as it is typed)
  const other = code && /^\s*(\+|00)/.test(shown) && !/^\s*(\+|00)\s*(9(6(4|$)|$)|$)/.test(shown)
  if (other) shown = shown.replace(/[^\d+ ]/g, '')
  else if (!iraqi) { if (countries && !code) ({ shown, caret: at } = countries.groupNumber(state.start.country, shown, caret ?? shown.length)) }
  else if (phone) ({ shown, caret: at } = phone.phoneEdited('iraq', raw, caret ?? raw.length))
  const whole = iraqi ? !other && !!phone && phone.phoneTyped('iraq', shown).whole : true
  phoneE164 = whole && !other ? phoneOf(shown) : null
  set({ start: { ...state.start, phone: shown }, startErrors: { ...state.startErrors, phone: null }, startValid: { ...state.startValid, phone: !!phoneE164 } })
  saveStart()
  saver.soon()
  return caret === null ? null : at
}

/** Step 1's Next (enabled once the phone is whole): the name checked, the lead sent at once, the first question.
    Returns the field to go back to, or null */
export async function submitStart() {
  await loadPhone()
  if (!checkName()) return 'name'
  if (!phoneE164) {
    set({ startErrors: { ...state.startErrors, phone: state.start.phone.trim() ? config.words.form.errors.phone : config.words.form.errors.phoneRequired } })
    return 'phone'
  }
  const first = !state.start.sent
  set({ start: { ...state.start, sent: true } })
  saveStart()
  void saver.now()
  if (first) { track('phone_entered', { step: 1 }); track('step_done', { step: 1, of: STEPS }) }
  goTo(FIRST_QUESTION)
  return null
}

// ── The window: each step an entry in the browser's history, so its Back (a phone's button or gesture) is the
// foot's Back, as in the app; from the first step it closes the window ──
const entry = (step, depth) => ({ bearPath: true, step, depth })
/** Any button of the page: the window on step 1, or on the question he stopped at */
export function openWindow(where, mode = 'test') {
  if (!state.ready) return
  set({ mode })
  savePath()
  if (!history.state?.bearPath) history.pushState(entry(state.step, 1), '', '#build')
  set({ open: true, screen: 'form' })
  track('cta_tapped', { where, mode })
  void loadPhone()
  void askSetup()
}
export function closeWindow() {
  const depth = history.state?.bearPath ? history.state.depth ?? 0 : 0
  if (depth > 0) history.go(-depth)
  else { history.replaceState(null, '', location.pathname + location.search); set({ open: false }) }
}
export function followAddress() {
  const h = history.state
  if (location.hash === '#build') {
    // A reload or a link straight to the window: it opens on the kept step (the questions only once step 1 is done)
    if (!h?.bearPath) history.replaceState(entry(state.step, 0), '', '#build')
    else if (h.step && h.step !== state.step && state.screen === 'form') {
      const step = state.start.sent ? h.step : 1
      set({ step, errors: {} })
      if (state.start.sent) savePath()
    }
    set({ open: true })
    void loadPhone()
  } else set({ open: false })
}
const goTo = (step) => {
  set({ step, errors: {} })
  savePath()
  saver.soon()
  history.pushState(entry(step, (history.state?.depth ?? 0) + 1), '', '#build')
}

// ── The questions ──
const deps = (v) => v.departments ?? []
const QUESTION_FIELDS = { 2: ['role'], 3: ['specialty'], 4: ['city'], 5: ['doctors'], 6: [], 7: ['staff'] }
/** The last question: the staff one, or the departments when none is picked */
export const isLast = (s) => s.step >= STEPS || (s.step === 6 && deps(s.values).length === 0)

export const answer = (name, value) => answerAll({ [name]: value })
/** Answers given together (a governorate and its district; a specialty and its words) */
export function answerAll(given) {
  const values = { ...state.values, ...given }
  if ('doctors' in given) {
    // A new number of doctors sets the staff numbers again; he reaches the staff question after it.
    const d = DOCTORS_N[given.doctors] ?? 1
    values.staff = Object.fromEntries(Object.values(STAFF_OF).map((s) => [s, String(DEFAULT_STAFF[s](d))]))
  }
  const errors = { ...state.errors }
  for (const name of Object.keys(given)) delete errors[name]
  set({ values, errors })
  savePath()
  saver.soon()
}

function problemOf(field, v) {
  const e = config.words.form.errors
  if (field === 'staff') {
    const bad = deps(v).find((d) => { const n = String(v.staff?.[STAFF_OF[d]] ?? '').trim(); return !/^\d{1,2}$/.test(n) })
    return bad ? { [STAFF_OF[bad]]: e.staff } : null
  }
  // A specialty typed and not in the list is an answer; a governorate alone is one too (his district may be missing)
  if (field === 'specialty') return v.specialty || v.specialtyText.trim().length >= 2 ? null : e.specialty
  if (field === 'city') return v.city ? null : e.city
  return v[field] ? null : e.required
}

/** Next: the step's answers checked, then the next question (the staff one passed when no department is picked). */
export function next() {
  const v = state.values
  const errors = {}
  for (const f of QUESTION_FIELDS[state.step] ?? []) { const p = problemOf(f, v); if (p) errors[f] = p }
  if (Object.keys(errors).length) { set({ errors }); return false }
  // the order's last button is a link to WhatsApp (submitOrder)
  if (isLast(state)) { if (state.mode === 'test') void build(); return true }
  track('step_done', { step: state.step, of: STEPS })
  goTo(state.step + 1)
  return true
}
/** The foot's Back: the browser's own, so both go the same way (followAddress takes the step from the entry) */
export function back() {
  if ((history.state?.depth ?? 0) > 1) history.back()
  else {
    // No entry before this question (a reload on it): step back in place
    const to = state.step - 1
    if (to >= 1) { set({ step: to, errors: {} }); savePath(); history.replaceState(entry(to, 0), '', '#build') }
  }
}

// ── The form, as the demo server keeps it ──
function busyOf(doctors) {
  switch (doctors) {
    case '1': return 'small'
    case '2': case '3-5': return 'medium'
    case '6-10': case 'more': return 'busy'
    default: return ''
  }
}
/** What he answered, a question and its answer in the page's words: the WhatsApp message's lines and what we read */
function answersSaid(v) {
  const w = config.words.order, q = config.words.form.q
  const role = v.role === 'other' && v.roleOther.trim() ? v.roleOther.trim() : q.role.options[v.role]
  const parts = deps(v).map((d) => `${q.departments.options[d]} ${v.staff?.[STAFF_OF[d]] ?? ''}`.trim()).join(config.lang === 'ar' ? '، ' : ', ')
  return [[w.role, role], [w.specialty, v.specialtyText.trim()], [w.place, v.city && placeOf(v)], [w.doctors, q.doctors.options[v.doctors]], [w.departments, parts]]
    .filter(([, said]) => said)
}
let sent = false // the last button pressed for a test clinic
const pairs = (all) => all.map(([question, answer]) => ({ question, answer: String(answer).slice(0, 300) }))
/** Nothing to keep yet: null (a visit that only looked is known by its recording) */
function visitForm() {
  const v = state.values, name = state.start.name.trim(), typed = state.start.phone.trim()
  const answers = answersSaid(v)
  if (v.website || (!name && !typed && answers.length === 0)) return null
  return {
    state: state.ordered ? 'ordered' : sent ? 'sent' : 'filling', step: state.step, of: STEPS, language: config.lang,
    ...(name ? { name: name.slice(0, 200) } : {}),
    ...(phoneE164 ? { phone: phoneE164 } : typed ? { typedPhone: typed.slice(0, 40) } : {}),
    answers: pairs(answers), tags: pairs(Object.entries(tags).filter(([, said]) => said)),
  }
}

// ── The order: The Bear for his clinic ──
/** The WhatsApp message with his answers, in the page's language, he sends himself */
export function orderHref() {
  const w = config.words.order
  const lines = [[w.name, state.start.name.trim()], [w.phone, phoneE164 ?? state.start.phone], ...answersSaid(state.values)]
  return `${config.whatsapp}?text=${encodeURIComponent([w.hello, '', ...lines.map(([k, said]) => `${k}: ${said}`)].join('\n'))}`
}
/** Pressed: the answers checked, saved with us at the same time as WhatsApp opens. False: something is missing.
    It answers at once, so the browser lets the link open WhatsApp */
export function submitOrder() {
  if (!next()) return false
  if (!phoneE164) phoneE164 = phoneOf(state.start.phone)
  set({ ordered: true, orderKept: null, screen: 'ordered' })
  savePath()
  track('order_sent')
  void saver.now().then((ok) => set({ orderKept: ok }))
  return true
}
/** After the order: a test clinic from the same answers */
export function testAfterOrder() {
  set({ mode: 'test' })
  savePath()
  void build()
}

// ── The test clinic ──
async function askSetup() {
  if (setupAsked) return
  setupAsked = true
  try {
    const res = await fetch(`${config.demoUrl}/demo/setup`, { headers: { accept: 'application/json' } })
    if (res.ok) { const s = await res.json(); if (s?.staff) setup = { ...setup, ...s, staff: { ...setup.staff, ...s.staff } } }
  } catch { /* the API's documented numbers stay */ }
}
const clamp = (n, [lo, hi]) => Math.min(hi, Math.max(lo, n))

/** Where the clinic is, in words: its district and governorate, or the governorate alone */
function placeOf(v) {
  const governorate = config.words.cities[v.city] ?? v.city
  const d = DISTRICTS.find(([id]) => id === v.district)
  const district = d ? d[config.lang === 'ar' ? 3 : 2] : null
  return district && district !== governorate ? `${district}${config.lang === 'ar' ? '، ' : ', '}${governorate}` : governorate
}

/** What POST /demo/clinics takes: the answers within its numbers (the lead keeps the real ones). */
function demoRequest(v) {
  const w = config.words
  const d = deps(v)
  const staffN = (s) => { const n = Number.parseInt(String(v.staff?.[s] ?? ''), 10); return Number.isInteger(n) ? n : 1 }
  const r = (s) => setup.staff[s] ?? [0, 10]
  return {
    visitor: {
      name: state.start.name.trim(),
      role: v.role === 'receptionist' ? 'staff' : v.role,
      clinicName: state.start.name.trim(),
      city: placeOf(v),
      // In the page's words, or as he typed it
      ...(v.specialtyText.trim() && !SPECIALTY_KEPT_BACK.includes(v.specialty) ? { specialty: v.specialtyText.trim() } : {}),
    },
    setup: {
      busy: busyOf(v.doctors) || 'small',
      lab: d.includes('lab'), pharmacy: d.includes('pharmacy'), nursing: d.includes('nursing'),
      staff: {
        reception: clamp(d.includes('reception') ? staffN('reception') : 1, r('reception')),
        doctors: clamp(DOCTORS_N[v.doctors] ?? 1, r('doctors')),
        nurses: d.includes('nursing') ? clamp(staffN('nurses'), r('nurses')) : 0,
        lab: d.includes('lab') ? clamp(staffN('lab'), r('lab')) : 0,
        pharmacy: d.includes('pharmacy') ? clamp(staffN('pharmacy'), r('pharmacy')) : 0,
        // The API asks no accounts question and suggests 1 by default
        accountants: clamp(d.includes('accounts') ? staffN('accountants') : 1, r('accountants')),
      },
    },
    language: config.lang,
    visit: state.id,
  }
}

function joinWords(parts) {
  const and = config.words.building.and
  if (parts.length < 2) return parts[0] ?? ''
  return config.lang === 'ar' ? parts.join(and) : `${parts.slice(0, -1).join(', ')}${and}${parts.at(-1)}`
}
function summaryOf(v) {
  const b = config.words.building
  const n = Math.min(DOCTORS_N[v.doctors] ?? 1, 10)
  const inClinic = deps(v).filter((d) => d !== 'xray') // no X-ray in a test clinic yet
  const picked = inClinic.length ? inClinic : ['reception']
  const form = new Intl.PluralRules(config.lang).select(n)
  return fill(b.summary, { clinic: state.start.name.trim(), doctors: fill(b.doctors[form] ?? b.doctors.other, { count: n }), parts: joinWords(picked.map((p) => b.parts[p])) })
}

export async function build() {
  const v = state.values
  if (!phoneE164) { await loadPhone(); phoneE164 = phoneOf(state.start.phone) }
  set({ screen: 'building', summary: summaryOf(v), marks: ['now', 'next', 'next'], refusal: null })
  track('form_submitted')
  sent = true
  await Promise.all([saver.now(), wait(500)])
  set({ marks: ['done', 'now', 'next'] })
  let answer
  try {
    const [res] = await Promise.all([
      fetch(`${config.demoUrl}/demo/clinics`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(demoRequest(v)) }),
      wait(1200),
    ])
    answer = { status: res.status, json: await res.json().catch(() => null) }
  } catch {
    answer = { status: 0, json: null }
  }
  if (answer.status === 201 && answer.json?.handOver) {
    set({ marks: ['done', 'done', 'now'] })
    write(START_KEY, null)
    write(PATH_KEY, null)
    track('demo_opened')
    await wait(600)
    // The app goes on in this page's language (/welcome?lang=…#token)
    const to = new URL(answer.json.handOver)
    to.searchParams.set('lang', config.lang)
    location.assign(to.href)
    return
  }
  const kind = answer.json?.refused?.kind ?? (answer.status === 0 ? 'unreachable' : 'failed')
  track('demo_refused', { kind })
  // "Saved with us" only when the server really has the number
  set({ screen: 'refused', refusal: { kind, kept: saver.hasStored, details: answer.json?.refused ?? {} } })
}

export function retry() {
  if (state.refusal?.kind === 'staff') { set({ screen: 'form' }); goTo(7) }
  else void build()
}
