// The domain's phone parser on the server (the site's Worker): the same wasm as the page (phone.js), loaded as a
// Cloudflare module (@astrojs/cloudflare's `.wasm?module`), so the lead API reads a number exactly as the page and the
// mobile app do. Only for The Bear's pages (Iraqi numbers); Kaleem's page keeps libphonenumber for other countries.
import wasm from './clinic_phone_web_bg.wasm?module';
import { initSync, readPhone } from './clinic_phone_web.js';

let ready = false;

/** A phone as the lead keeps it: E.164 (+ and the domain's international form), or null when the domain refuses it */
export function iraqiPhone(raw: string): string | null {
  if (!ready) {
    initSync({ module: wasm });
    ready = true;
  }
  const read = readPhone('iraq', raw) as { kind: 'phone'; value: { international: string } } | { kind: 'refused' };
  return read.kind === 'phone' ? `+${read.value.international}` : null;
}
