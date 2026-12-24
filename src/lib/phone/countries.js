// Every country's calling code and numbers, for the phone field's country choice (the owner, 2026-12-24: "allow for
// picking any country code"). Google's libphonenumber, loaded only when another country is picked, its list is opened or
// a + number is typed: an Iraqi number is read by the domain's own parser (phone.js) and never needs this.
import { AsYouType, getCountries, getCountryCallingCode, parsePhoneNumberFromString } from 'libphonenumber-js/min'

const plain = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
const digitsOf = (s) => s.replace(/\D/g, '')

/** [{ id: 'IQ', name: 'Iraq', dial: '+964' }] in the alphabet's order of the page's language */
export function countryList(lang) {
  const names = { ar: new Intl.DisplayNames(['ar'], { type: 'region' }), en: new Intl.DisplayNames(['en'], { type: 'region' }) }
  return getCountries()
    .map((id) => {
      const dial = `+${getCountryCallingCode(id)}`
      return { id, name: names[lang].of(id), dial, words: `${plain(names.ar.of(id))} ${plain(names.en.of(id))} ${id.toLowerCase()}` }
    })
    .sort((a, b) => a.name.localeCompare(b.name, lang))
}

/** The countries a search finds: by a word of the name (Arabic or English), or by the code (44, +44, 0044) */
export function searchCountries(list, text) {
  const q = plain(text.trim())
  if (!q) return list
  if (/^[+\d\s]+$/.test(q)) {
    const code = digitsOf(q).replace(/^00/, '')
    return list.filter((c) => c.dial.slice(1).startsWith(code)).sort((a, b) => a.dial.length - b.dial.length)
  }
  const found = list.filter((c) => c.words.includes(q))
  return found.sort((a, b) => plain(b.name).startsWith(q) - plain(a.name).startsWith(q))
}

export const dialOf = (id) => `+${getCountryCallingCode(id)}`

/** The number whole: { e164 } or null */
export function readNumber(country, text) {
  const n = parsePhoneNumberFromString(text, country)
  return n?.isValid() ? n.number : null
}

/** A whole number typed or pasted with its own code: its country and the rest of it, or null while it isn't whole */
export function withItsCode(text) {
  const n = parsePhoneNumberFromString(text.replace(/^\s*00/, '+'))
  return n?.isValid() && n.country ? { country: n.country, national: n.nationalNumber } : null
}

/** The number grouped as it is typed, in digits and spaces only (a bracket can't be deleted by itself), the caret after
    the same digit */
export function groupNumber(country, text, caret) {
  const digits = digitsOf(text)
  const before = digitsOf(text.slice(0, caret)).length
  const shown = new AsYouType(country).input(digits).replace(/\D+/g, ' ').trim()
  const kept = digitsOf(shown) === digits ? shown : digits // never a digit he didn't type
  let at = 0
  for (let n = 0; n < before && at < kept.length; at++) if (kept[at] !== ' ') n++
  return { shown: kept, caret: at }
}
