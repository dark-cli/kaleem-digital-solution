// The domain's phone parser for web pages (phone.js): its calls and the wire format's shapes.
export type Country = 'iraq'
export type Network = 'asiacell' | 'zain' | 'korek'
export interface CountryChoice { country: Country; flag: string; dial: string }
export interface PhoneTyped { shown: string; network: Network | null; whole: boolean }
export interface PhoneNumber { kept: string; international: string; hint: string }
export type PhoneRead = { kind: 'phone'; value: PhoneNumber } | { kind: 'refused'; value: string }
export interface PhoneEdited { shown: string; caret: number }

export function ready(module?: string | URL | Response | BufferSource | WebAssembly.Module): Promise<unknown>
export function phoneCountries(): CountryChoice[]
export function phoneTyped(country: Country, text: string): PhoneTyped
export function readPhone(country: Country, text: string): PhoneRead
export function phoneEdited(country: Country, text: string, caret?: number): PhoneEdited
