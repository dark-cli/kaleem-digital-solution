// The clinic app's `t` (web/src/i18n) for its shadcn parts copied here as they are (ui/dialog.jsx asks t('Close')).
// The landing page has its own words (src/i18n/bear-demo.*.json); this gives the few the parts say themselves, in
// the page's language.
const ar = { Close: 'إغلاق' }

export function t(words) {
  const lang = typeof document === 'undefined' ? 'en' : document.documentElement.lang
  return lang === 'ar' ? (ar[words] ?? words) : words
}
