// The source tags a visitor came with: ?src= (our printed codes' short links) and the UTM tags, lower case.
// Kept in this browser (localStorage) so they travel with the lead even after a reload or a later visit, and passed
// on in the address when Kaleem's page sends a clinic to The Bear's page. Newer tags replace older ones.
import { TAG_NAMES, type Tags } from '../leads/tags';

const KEY = 'kaleem-tags';
const OK = /^[a-z0-9._-]{1,60}$/;

function fromAddress(): Tags {
  const out: Tags = {};
  const q = new URLSearchParams(location.search);
  for (const name of TAG_NAMES) {
    const v = q.get(name)?.trim().toLowerCase();
    if (v && OK.test(v)) out[name] = v;
  }
  return out;
}

/** The tags of this visit: this address's, else the ones kept from before. */
export function readTags(): Tags {
  const now = fromAddress();
  try {
    if (Object.keys(now).length > 0) {
      localStorage.setItem(KEY, JSON.stringify(now));
      return now;
    }
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Tags;
    const out: Tags = {};
    for (const name of TAG_NAMES) if (typeof kept[name] === 'string' && OK.test(kept[name]!)) out[name] = kept[name];
    return out;
  } catch {
    return now;
  }
}

/** An address of ours with the tags added (for the link from Kaleem's page to The Bear's). */
export function withTags(href: string, tags: Tags, more: Record<string, string> = {}): string {
  const url = new URL(href, location.href);
  for (const [k, v] of Object.entries({ ...tags, ...more })) if (v) url.searchParams.set(k, v);
  return url.pathname + url.search + url.hash;
}
