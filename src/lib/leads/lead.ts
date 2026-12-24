// A lead from one of our two landing pages (The Bear's /ar/bear and Kaleem's /ar/start): the answers a visitor
// gives, saved as they go. Pure functions (no I/O), shared by the server (src/pages/api/lead.ts), the pages and the
// tests. Text becomes these types here, at the door; past it there are only known values.
import { parsePhoneNumberFromString } from 'libphonenumber-js/min';
import { DISTRICTS } from './districts.ts';
import { SPECIALTY_LIST } from './specialties.ts';

export const PAGES = ['bear', 'kaleem'] as const;
export const LANGS = ['ar', 'en'] as const;
/** Where a lead stands: the phone given but not sent yet, sent, and for The Bear whether its test clinic was made. */
export const STATES = ['partial', 'sent', 'demo-made', 'demo-refused'] as const;
export const CONTACT_BY = ['whatsapp', 'call'] as const;

export const CITIES = ['baghdad', 'basra', 'nineveh', 'erbil', 'sulaymaniyah', 'duhok', 'kirkuk', 'diyala', 'anbar',
  'babil', 'karbala', 'najaf', 'wasit', 'qadisiyyah', 'maysan', 'dhi-qar', 'muthanna', 'saladin', 'halabja',
  'abroad'] as const;

// The Bear's questions (the plan's five steps)
export const ROLES = ['clinic-owner', 'doctor', 'manager', 'staff', 'other'] as const;
// The Bear's page at /bear-demo (the 22 Dec plan): a receptionist by name, the doctors as a count, more departments
export const DEMO_ROLES = ['clinic-owner', 'doctor', 'manager', 'receptionist', 'other'] as const;
export const DOCTOR_COUNTS = ['1', '2', '3-5', '6-10', 'more'] as const;
export const DEMO_DEPARTMENTS = ['reception', 'lab', 'xray', 'pharmacy', 'nursing', 'accounts'] as const;
export const SPECIALTIES = ['general', 'internal', 'pediatrics', 'women', 'dental', 'skin', 'ent', 'eyes', 'bones',
  'heart', 'urology', 'nerves', 'psychiatry', 'surgery', 'centre', 'other'] as const;
/** Every specialty either page sends: the earlier page's sixteen, and the searched list */
const ANY_SPECIALTY: readonly string[] = [...new Set([...SPECIALTIES, ...SPECIALTY_LIST.map(([id]) => id)])];
const DISTRICT_IDS: readonly string[] = DISTRICTS.map(([id]) => id);
export const BUSY = ['small', 'medium', 'busy'] as const;
export const DEPARTMENTS = ['lab', 'pharmacy', 'nursing'] as const;
export const STAFF = ['reception', 'doctors', 'nurses', 'lab', 'pharmacy', 'accountants'] as const;
export const DEMO_STAFF = ['reception', 'doctors', 'nurses', 'lab', 'xray', 'pharmacy', 'accountants'] as const;
/** Every role and department either Bear page sends (the 13 Dec page's lists are within these) */
const ANY_ROLE = [...new Set([...ROLES, ...DEMO_ROLES])];
const ANY_DEPARTMENT = [...new Set([...DEPARTMENTS, ...DEMO_DEPARTMENTS])];

// Kaleem's questions
export const NEEDS = ['clinic', 'home', 'building'] as const;
export const JOBS = ['lighting', 'security', 'climate', 'access', 'energy', 'other'] as const;
export const PLACES = ['house', 'flat', 'office', 'building', 'shop'] as const;
export const SIZES = ['small', 'medium', 'large'] as const;
export const WHEN = ['this-month', 'three-months', 'just-asking'] as const;

export type Page = (typeof PAGES)[number];
export type Lang = (typeof LANGS)[number];
export type State = (typeof STATES)[number];
export type ContactBy = (typeof CONTACT_BY)[number];
export type City = (typeof CITIES)[number];
export type Role = (typeof ROLES)[number] | (typeof DEMO_ROLES)[number];
export type DoctorCount = (typeof DOCTOR_COUNTS)[number];
/** An id of ANY_SPECIALTY, checked at the door */
export type Specialty = string;
export type Busy = (typeof BUSY)[number];
export type Department = (typeof DEPARTMENTS)[number] | (typeof DEMO_DEPARTMENTS)[number];
export type StaffRole = (typeof DEMO_STAFF)[number];
export type Need = (typeof NEEDS)[number];
export type Job = (typeof JOBS)[number];
export type Place = (typeof PLACES)[number];
export type Size = (typeof SIZES)[number];
export type When = (typeof WHEN)[number];

/** The Bear's answers; any of them may still be missing in a partial lead. */
export interface BearAnswers {
  role?: Role;
  /** "Another role", in his words (he may leave it) */
  roleOther?: string;
  clinicName?: string;
  specialty?: Specialty;
  /** A specialty that is not in the list, as he typed it */
  specialtyOther?: string;
  /** The clinic's district, an id of districts.ts (its governorate is the lead's city) */
  district?: string;
  busy?: Busy;
  /** How many doctors (/bear-demo asks it as a range) */
  doctors?: DoctorCount;
  /** He asked for the system itself, not only a test clinic */
  system?: true;
  departments: Department[];
  staff: Partial<Record<StaffRole, number>>;
}

/** Kaleem's answers (a clinic goes on to The Bear's page, so it has none of its own here). */
export interface KaleemAnswers {
  need?: Need;
  jobs: Job[];
  place?: Place;
  size?: Size;
  when?: When;
}

import { TAG_NAMES, type Tags } from './tags.ts';
export { TAG_NAMES, type Tags };

interface LeadBase {
  /** The browser's own random id, so every later save updates the same row */
  id: string;
  lang: Lang;
  state: State;
  /** The step the visitor has reached (1-based) */
  step: number;
  name: string | null;
  phone: string; // E.164, from libphonenumber
  contactBy: ContactBy | null;
  city: City | null;
  tags: Tags;
}
export type Lead =
  | (LeadBase & { page: 'bear'; answers: BearAnswers; demo: DemoOutcome | null })
  | (LeadBase & { page: 'kaleem'; answers: KaleemAnswers });

/** What demo.kaleem.dev answered The Bear's page: a clinic, or a refusal's kind. */
export type DemoOutcome = { made: string } | { refused: RefusalKind };
export const REFUSALS = ['network', 'full', 'bot-check', 'staff', 'unreadable', 'failed', 'unreachable'] as const;
export type RefusalKind = (typeof REFUSALS)[number];

export type Checked =
  | { kind: 'lead'; lead: Lead }
  | { kind: 'bot' } // the honeypot was filled: answer as if stored, store nothing
  | { kind: 'refused'; problems: string[] };

const oneOf = <T extends string>(list: readonly T[], value: unknown): T | undefined =>
  typeof value === 'string' && (list as readonly string[]).includes(value) ? (value as T) : undefined;

const manyOf = <T extends string>(list: readonly T[], value: unknown): T[] =>
  Array.isArray(value) ? [...new Set(value.map((v) => oneOf(list, v)).filter((v): v is T => v !== undefined))] : [];

/** Arabic-Indic and Persian digits become Western ones (the owner: Western digits only). */
export function westernDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** Plain text of at most `max` characters, spaces collapsed; empty becomes null. */
export function plainText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const t = value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  return t === '' ? null : t.slice(0, max);
}

/**
 * A phone number as people type it in Iraq: 07…, 7…, +964…, 00964…, with spaces or dashes, in Western or
 * Arabic-Indic digits. Google's libphonenumber decides whether it is a real number; the answer is E.164
 * (+9647…), or null. Another country's number needs its + or 00.
 */
export function normalisePhone(raw: string): string | null {
  const s = westernDigits(raw).replace(/[\s\-().‎‏]/g, '').replace(/^00/, '+');
  if (!/^\+?\d{6,16}$/.test(s)) return null;
  const parsed = parsePhoneNumberFromString(s, 'IQ');
  return parsed && parsed.isValid() ? parsed.number : null;
}

/** Is it written with another country's code (+44…), not Iraq's? */
export const otherCountry = (raw: string): boolean => /^\s*(\+|00)/.test(raw) && !/^(\+|00)964/.test(westernDigits(raw).replace(/[^\d+]/g, ''));

/** A name: letters, at least two characters. */
export function checkName(raw: unknown): string | null {
  const name = plainText(raw, 80);
  return name && name.length >= 2 && /\p{L}/u.test(name) ? name : null;
}

const STAFF_MOST: Record<StaffRole, number> = { reception: 99, doctors: 99, nurses: 99, lab: 99, xray: 99, pharmacy: 99, accountants: 99 };

function bearAnswers(a: Record<string, unknown>): BearAnswers {
  const staff: Partial<Record<StaffRole, number>> = {};
  const s = (a.staff ?? {}) as Record<string, unknown>;
  for (const role of DEMO_STAFF) {
    const n = typeof s[role] === 'number' ? s[role] : Number.parseInt(westernDigits(String(s[role] ?? '')), 10);
    if (Number.isInteger(n) && (n as number) >= 0 && (n as number) <= STAFF_MOST[role]) staff[role] = n as number;
  }
  return {
    role: oneOf(ANY_ROLE, a.role),
    roleOther: plainText(a.roleOther, 60) ?? undefined,
    clinicName: plainText(a.clinicName, 80) ?? undefined,
    specialty: oneOf(ANY_SPECIALTY, a.specialty),
    specialtyOther: plainText(a.specialtyOther, 80) ?? undefined,
    district: oneOf(DISTRICT_IDS, a.district),
    busy: oneOf(BUSY, a.busy),
    doctors: oneOf(DOCTOR_COUNTS, a.doctors),
    ...(a.system === true ? { system: true as const } : {}),
    departments: manyOf(ANY_DEPARTMENT, a.departments),
    staff,
  };
}

function kaleemAnswers(a: Record<string, unknown>): KaleemAnswers {
  return {
    need: oneOf(NEEDS, a.need),
    jobs: manyOf(JOBS, a.jobs),
    place: oneOf(PLACES, a.place),
    size: oneOf(SIZES, a.size),
    when: oneOf(WHEN, a.when),
  };
}

function tags(raw: unknown): Tags {
  const out: Tags = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const name of TAG_NAMES) {
    const v = (raw as Record<string, unknown>)[name];
    if (typeof v === 'string' && /^[a-z0-9._-]{1,60}$/i.test(v)) out[name] = v.toLowerCase();
  }
  return out;
}

function demoOutcome(raw: unknown): DemoOutcome | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const made = plainText(r.made, 80);
  if (made) return { made };
  const refused = oneOf(REFUSALS, r.refused);
  return refused ? { refused } : null;
}

/**
 * Checks one save of a lead (the page's JSON). A save is stored only with a phone number we can call: before that
 * nothing leaves the visitor's browser. The page's own checks are a help; this is the server's word.
 */
export function checkLead(body: unknown, phoneOf: (page: string, raw: string) => string | null = (_page, raw) => normalisePhone(raw)): Checked {
  if (!body || typeof body !== 'object') return { kind: 'refused', problems: ['body'] };
  const b = body as Record<string, unknown>;
  if (typeof b.website === 'string' && b.website.trim() !== '') return { kind: 'bot' };

  const problems: string[] = [];
  const id = typeof b.id === 'string' && /^[0-9a-f-]{36}$/i.test(b.id) ? b.id.toLowerCase() : null;
  if (!id) problems.push('id');
  const page = oneOf(PAGES, b.page);
  if (!page) problems.push('page');
  const lang = oneOf(LANGS, b.lang) ?? 'ar';
  const state = oneOf(STATES, b.state) ?? 'partial';
  const step = typeof b.step === 'number' && Number.isInteger(b.step) && b.step >= 1 && b.step <= 20 ? b.step : 1;
  // The caller may read the phone its own way (the lead API: the domain's parser for The Bear's pages)
  const phone = typeof b.phone === 'string' && page ? phoneOf(page, b.phone) : null;
  if (!phone) problems.push('phone');
  const name = checkName(b.name);
  // Sent means the visitor pressed the last button: then the name is needed too.
  if (state !== 'partial' && !name) problems.push('name');
  if (problems.length > 0 || !id || !page || !phone) return { kind: 'refused', problems };

  const answers = (b.answers && typeof b.answers === 'object' ? b.answers : {}) as Record<string, unknown>;
  const base: LeadBase = {
    id, lang, state, step, name, phone,
    contactBy: oneOf(CONTACT_BY, b.contactBy) ?? null,
    city: oneOf(CITIES, b.city) ?? null,
    tags: tags(b.tags),
  };
  switch (page) {
    case 'bear': return { kind: 'lead', lead: { ...base, page, answers: bearAnswers(answers), demo: demoOutcome(b.demo) } };
    case 'kaleem': return { kind: 'lead', lead: { ...base, page, answers: kaleemAnswers(answers) } };
  }
}

/** Which message sales gets, if any, for a save: once when it is sent, once when a visitor left after the phone. */
export function salesMessageKind(lead: Lead, left: boolean, alreadyTold: string | null): 'sent' | 'left' | 'demo' | 'system' | null {
  // An order is told once, even after a test clinic was; nothing after it is news
  if (alreadyTold === 'system') return null;
  if (lead.page === 'bear' && lead.answers.system && lead.state !== 'partial') return 'system';
  switch (lead.state) {
    case 'partial': return left && alreadyTold === null ? 'left' : null;
    case 'sent': return alreadyTold === 'sent' || alreadyTold === 'demo' ? null : 'sent';
    case 'demo-made':
    case 'demo-refused': return alreadyTold === 'demo' ? null : 'demo';
  }
}
