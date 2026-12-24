// POST /api/lead: one save of a landing page's lead (The Bear's and Kaleem's pages). Runs on demand in the site's
// Worker. The page saves once a phone number is given, then again as the visitor goes on, so sales can call someone
// who stopped. Rate limit per IP on new leads, honeypot, the server's own check (lib/leads/lead.ts), the row stored
// or updated in D1 (LEADS_DB), then sales told by the configured notifier after the answer (waitUntil).
// The page's script sends JSON with fetch, and with navigator.sendBeacon when the visitor leaves (`left: true`).
import type { APIRoute } from 'astro';
import { checkLead, salesMessageKind, STATES, type Lead } from '../../lib/leads/lead';
import { leadMessage, pickNotifier, type NotifyEnv } from '../../lib/leads/notify';
import { normalisePhone, otherCountry } from '../../lib/leads/lead';
import { iraqiPhone } from '../../lib/phone/server';

// The Bear's pages read an Iraqi phone with the domain's own parser (the page's and the mobile app's); another country's
// (its + and code first, picked in the form) and Kaleem's page are libphonenumber's.
const phoneOf = (page: string, raw: string) => (page === 'bear' && !otherCountry(raw) ? iraqiPhone(raw) : normalisePhone(raw));

export const prerender = false;

interface LeadEnv extends NotifyEnv {
  LEADS_DB?: D1Database;
  LEAD_RATE_LIMIT?: string; // new leads per IP per hour (default 10)
  LEAD_IP_SALT?: string; // secret salt for the IP's hash
}

const HOUR_MS = 60 * 60 * 1000;
const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export const POST: APIRoute = async ({ request, locals, clientAddress }) => {
  const env = (locals.runtime?.env ?? {}) as LeadEnv;
  const db = env.LEADS_DB;
  if (!db) {
    console.error('lead: LEADS_DB is not bound');
    return json(503, { ok: false, error: 'failed' });
  }

  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 8000) return json(413, { ok: false, error: 'too-big' });
    body = JSON.parse(text);
  } catch {
    return json(400, { ok: false, error: 'unreadable' });
  }

  const checked = checkLead(body, phoneOf);
  switch (checked.kind) {
    case 'bot': return json(200, { ok: true });
    case 'refused': return json(422, { ok: false, error: 'problems', problems: checked.problems });
    case 'lead': break;
  }
  const { lead } = checked;
  const left = body.left === true;
  const now = new Date();
  const ip = request.headers.get('cf-connecting-ip') ?? clientAddress ?? 'unknown';
  const ipHash = await sha256(`${env.LEAD_IP_SALT ?? 'kaleem-leads'}|${ip}`);

  let told: string | null = null;
  try {
    const found = await db.prepare('SELECT state, told FROM leads WHERE id = ?').bind(lead.id)
      .first<{ state: string; told: string | null }>();
    if (found) {
      told = found.told;
      // A lead never goes back: a late partial save after it was sent keeps the sent state.
      if (rank(found.state) > rank(lead.state)) lead.state = found.state as Lead['state'];
      await db.prepare(`UPDATE leads SET updated_at = ?, lang = ?, state = ?, step = MAX(step, ?), name = ?, phone = ?,
          contact_by = ?, city = ?, answers = ?, tags = ?, demo = COALESCE(?, demo) WHERE id = ?`)
        .bind(now.toISOString(), lead.lang, lead.state, lead.step, lead.name, lead.phone, lead.contactBy, lead.city,
          JSON.stringify(lead.answers), JSON.stringify(lead.tags), demoJson(lead), lead.id)
        .run();
    } else {
      // A new lead: count this IP's new leads in the last hour.
      const limit = Math.max(1, Number.parseInt(env.LEAD_RATE_LIMIT ?? '10', 10) || 10);
      const since = new Date(now.getTime() - HOUR_MS).toISOString();
      const dayAgo = new Date(now.getTime() - 24 * HOUR_MS).toISOString();
      const [, , count] = await db.batch([
        db.prepare('DELETE FROM lead_attempts WHERE at < ?').bind(dayAgo),
        db.prepare('INSERT INTO lead_attempts (ip_hash, at) VALUES (?, ?)').bind(ipHash, now.toISOString()),
        db.prepare('SELECT COUNT(*) AS n FROM lead_attempts WHERE ip_hash = ? AND at >= ?').bind(ipHash, since),
      ]);
      const n = (count.results?.[0] as { n?: number } | undefined)?.n ?? 0;
      if (n > limit) return json(429, { ok: false, error: 'rate' });
      await db.prepare(`INSERT INTO leads (id, created_at, updated_at, page, lang, state, step, name, phone, contact_by,
          city, answers, tags, demo, ip_hash, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(lead.id, now.toISOString(), now.toISOString(), lead.page, lead.lang, lead.state, lead.step, lead.name,
          lead.phone, lead.contactBy, lead.city, JSON.stringify(lead.answers), JSON.stringify(lead.tags), demoJson(lead),
          ipHash, (request.headers.get('user-agent') ?? '').slice(0, 300))
        .run();
    }
  } catch (e) {
    console.error('lead: storing the lead failed', errorText(e));
    return json(503, { ok: false, error: 'failed' });
  }

  const kind = salesMessageKind(lead, left, told);
  if (kind) {
    const notifier = pickNotifier(env);
    const notify = notifier.send(leadMessage(lead, kind)).then(
      () => db.prepare('UPDATE leads SET told = ?, told_at = ?, notify_error = NULL WHERE id = ?')
        .bind(kind, new Date().toISOString(), lead.id).run(),
      (e) => {
        const why = errorText(e);
        console.error(`lead: notifying sales (${notifier.name}) failed for lead ${lead.id}: ${why}`);
        return db.prepare('UPDATE leads SET notify_error = ? WHERE id = ?').bind(why, lead.id).run();
      },
    ).catch((e) => console.error('lead: recording the notification failed', errorText(e)));
    const ctx = locals.runtime?.ctx;
    if (ctx?.waitUntil) ctx.waitUntil(notify);
    else await notify;
  }
  return json(200, { ok: true });
};

/** How far a lead has gone: a later demo answer may replace an earlier one (a refusal, then a clinic made). */
function rank(state: string): number {
  const known = (STATES as readonly string[]).includes(state) ? (state as Lead['state']) : 'partial';
  switch (known) {
    case 'partial': return 0;
    case 'sent': return 1;
    case 'demo-made':
    case 'demo-refused': return 2;
  }
}

function demoJson(lead: Lead): string | null {
  return lead.page === 'bear' && lead.demo ? JSON.stringify(lead.demo) : null;
}

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** An error's message for the log, cut short; secrets never reach it (the notifiers keep them out). */
function errorText(e: unknown): string {
  return (e instanceof Error ? e.message : String(e)).slice(0, 300);
}
