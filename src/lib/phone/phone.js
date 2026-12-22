// The domain's phone parser for web pages (crates/phone-web, built by build.sh): the same rules as the mobile app and
// the web app, compiled from the Rust domain — no rule is written here. Call `await ready()` once, then the calls.
//
//   import { ready, phoneTyped, phoneEdited, readPhone } from './phone.js'
//   await ready()
//   input.addEventListener('input', () => {
//     const { shown, caret } = phoneEdited('iraq', input.value, input.selectionStart)
//     input.value = shown
//     input.setSelectionRange(caret, caret)
//     const { network, whole } = phoneTyped('iraq', shown)   // network: 'zain' | 'asiacell' | 'korek' | null
//   })
//   const read = readPhone('iraq', input.value)  // {kind: 'phone', value: {kept, international, hint}}
//                                                // or {kind: 'refused', value: "That phone number doesn't look right."}
import init, * as core from './clinic_phone_web.js'

let loading

/** Loads the module once (later calls wait for the same load). `module` is optional: a URL, Response or bytes */
export function ready(module) {
  loading ??= init(module === undefined ? undefined : { module_or_path: module })
  return loading
}

/** The countries the phone field offers, in order: [{country: 'iraq', flag: '🇮🇶', dial: '+964'}] */
export const phoneCountries = () => core.phoneCountries()

/** The field as typed: {shown: '0781 100 0302', network: 'zain' | 'asiacell' | 'korek' | null, whole: true} */
export const phoneTyped = (country, text) => core.phoneTyped(country, text)

/** The phone once whole: {kind: 'phone', value: {kept, international, hint}} or {kind: 'refused', value: reason} */
export const readPhone = (country, text) => core.readPhone(country, text)

/** The field after an edit: {shown, caret}, the caret in the input's own units (selectionStart) */
export const phoneEdited = (country, text, caret) => core.phoneEdited(country, text, caret ?? text.length)
