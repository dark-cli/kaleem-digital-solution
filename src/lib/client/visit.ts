// A visit of The Bear's page, kept by the demo server (the owner, 2026-12-23; clinic_MIP vault/5-core/demo-visits.md): the
// form as the visitor goes on, finished or not, and the recording of the screen. Both go under one id, made here and
// kept in this browser; the test clinic's request carries it too, so the visit goes on in the clinic.
export interface VisitForm {
  state: 'filling' | 'sent' | 'ordered';
  step: number;
  of: number;
  name?: string;
  phone?: string; // whole, as we can call it
  typedPhone?: string; // what there is of it while it isn't
  answers: { question: string; answer: string }[];
  tags: { question: string; answer: string }[];
  language: 'ar' | 'en';
}

export class VisitSaver {
  private timer = 0;
  private waiting = false; // a change not sent yet
  /** Did the server ever keep it? */
  hasStored = false;

  constructor(private demoUrl: string, private id: () => string, private form: () => VisitForm | null) {
    // Leaving with a change not sent: it goes with the browser's beacon
    const leave = () => {
      if (document.visibilityState !== 'hidden' || !this.waiting) return;
      const form = this.form();
      if (form && navigator.sendBeacon?.(this.address(), new Blob([JSON.stringify(form)], { type: 'text/plain' }))) this.waiting = false;
    };
    document.addEventListener('visibilitychange', leave);
    window.addEventListener('pagehide', leave);
  }

  private address = () => `${this.demoUrl}/demo/visits/${this.id()}/form`;

  /** Saves soon, after the visitor stops typing for a moment */
  soon(): void {
    this.waiting = true;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.now(), 700);
  }

  /** Saves at once; true when the server has it. */
  async now(): Promise<boolean> {
    window.clearTimeout(this.timer);
    const form = this.form();
    if (!form) return false;
    this.waiting = false;
    try {
      const res = await fetch(this.address(), { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(form), keepalive: true, credentials: 'omit' });
      if (res.ok) this.hasStored = true;
      else this.waiting = true;
      return res.ok;
    } catch {
      this.waiting = true;
      return false;
    }
  }
}

/** Records the page from now on: the recorder is the demo server's own file, the same the test clinic's app uses */
export async function recordVisit(demoUrl: string, visit: string): Promise<void> {
  try {
    const recorder = await import(/* @vite-ignore */ `${demoUrl}/visit.js`);
    recorder.start({ visit, place: 'landing', base: demoUrl });
  } catch { /* the demo server can't be reached: the page goes on without it */ }
}
