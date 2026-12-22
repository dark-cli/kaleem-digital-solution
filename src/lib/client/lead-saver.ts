// Saving a landing page's lead on our server (POST /api/lead): nothing before a phone number we can call; from then
// on every change, a moment after the last key, so sales can call someone who stopped. When the visitor leaves the
// page with the phone given and the form not sent, one last save says so (sendBeacon), and sales is told once.
import type { Tags } from '../leads/tags';

export interface LeadBody {
  id: string;
  page: 'bear' | 'kaleem';
  lang: 'ar' | 'en';
  state: 'partial' | 'sent' | 'demo-made' | 'demo-refused';
  step: number;
  name: string;
  phone: string;
  contactBy: string;
  city: string;
  answers: Record<string, unknown>;
  tags: Tags;
  demo?: { made: string } | { refused: string };
  website?: string; // the honeypot
}

const ENDPOINT = '/api/lead/'; // the site's addresses all end in a slash

export class LeadSaver {
  private timer = 0;
  private latest: LeadBody | null = null;
  private stored = false;
  private sent = false;

  constructor(private build: () => LeadBody | null) {
    // A visitor who leaves after the phone, before sending: one last save, and sales is told.
    const leave = () => {
      if (document.visibilityState !== 'hidden' || this.sent) return;
      const body = this.build();
      if (!body || body.state !== 'partial' || !this.stored) return;
      try {
        navigator.sendBeacon(ENDPOINT, new Blob([JSON.stringify({ ...body, left: true })], { type: 'application/json' }));
      } catch { /* the earlier saves are already there */ }
    };
    document.addEventListener('visibilitychange', leave);
    window.addEventListener('pagehide', leave);
  }

  /** Saves soon (after the visitor stops typing for a moment). Does nothing until there is a phone. */
  soon(): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.now(), 900);
  }

  /** Saves at once; true when the server has it. */
  async now(extra: Partial<LeadBody> = {}): Promise<boolean> {
    window.clearTimeout(this.timer);
    const body = this.build();
    if (!body) return false;
    this.latest = { ...body, ...extra };
    if (this.latest.state !== 'partial') this.sent = true;
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(this.latest),
        keepalive: true,
      });
      if (res.ok) this.stored = true;
      return res.ok;
    } catch {
      return false;
    }
  }

  get hasStored(): boolean { return this.stored; }
}
