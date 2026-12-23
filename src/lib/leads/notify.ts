// Telling sales about a lead. Pluggable: LEAD_NOTIFIER picks the notifier ('telegram' in production, 'log' for a
// dry run on a developer's machine, 'none' to only store). A notifier never logs or returns a secret.
import type { Lead } from './lead';
import { DISTRICTS } from './districts.ts';

export interface NotifyEnv {
  LEAD_NOTIFIER?: string;
  TELEGRAM_BOT_TOKEN?: string; // a Worker secret, set by the owner at deploy
  TELEGRAM_CHAT_ID?: string; // a Worker secret: the sales chat
}

export type MessageKind = 'sent' | 'left' | 'demo' | 'system';

export interface Notifier {
  name: string;
  send(text: string): Promise<void>;
}

const HEAD: Record<MessageKind, string> = {
  sent: 'New request',
  left: 'Stopped before sending (gave a phone; may still finish)',
  demo: 'Test clinic',
  system: 'WANTS THE BEAR',
};

/** The clinic's district by its English name, when The Bear's page gave one */
const districtOf = (lead: Lead): string | undefined => (lead.page === 'bear' ? DISTRICTS.find(([id]) => id === lead.answers.district)?.[2] : undefined);

/** The message sales reads: plain text, one fact a line, with a WhatsApp link to the visitor. */
export function leadMessage(lead: Lead, kind: MessageKind): string {
  const wa = `https://wa.me/${lead.phone.replace(/^\+/, '')}`;
  const tags = Object.entries(lead.tags).map(([k, v]) => `${k}=${v}`).join(' ');
  const lines = [
    `${HEAD[kind]} · ${lead.page === 'bear' ? 'The Bear' : 'Kaleem'} page (${lead.lang}) · step ${lead.step}`,
    `Name: ${lead.name ?? '-'}`,
    `Phone: ${lead.phone}  (WhatsApp: ${wa})`,
    `Reach by: ${lead.contactBy ?? 'call or WhatsApp'}`,
    `City: ${[lead.city ?? '-', districtOf(lead)].filter(Boolean).join(' · ')}`,
  ];
  switch (lead.page) {
    case 'bear': {
      const a = lead.answers;
      const staff = Object.entries(a.staff).map(([k, v]) => `${k} ${v}`).join(', ');
      lines.push(`Role: ${a.role ?? '-'}${a.roleOther ? ` (${a.roleOther})` : ''}`, `Clinic: ${a.clinicName ?? '-'} · ${a.specialtyOther ?? a.specialty ?? '-'}`,
        `Doctors: ${a.doctors ?? '-'} · busy: ${a.busy ?? '-'} · departments: ${a.departments.join(', ') || '-'}`, `Staff: ${staff || '-'}`);
      if (lead.demo) lines.push('made' in lead.demo ? `Test clinic made: ${lead.demo.made}` : `Test clinic refused: ${lead.demo.refused}`);
      break;
    }
    case 'kaleem': {
      const a = lead.answers;
      lines.push(`Needs: ${a.need ?? '-'} · ${a.jobs.join(', ') || '-'}`, `Place: ${a.place ?? '-'} (${a.size ?? '-'})`,
        `When: ${a.when ?? '-'}`);
      break;
    }
  }
  if (tags) lines.push(`Tags: ${tags}`);
  lines.push(`Lead: ${lead.id}`);
  return lines.join('\n');
}

/** Dry run: writes the message to the log instead of sending it (local development). */
export const logNotifier: Notifier = {
  name: 'log',
  async send(text) {
    console.log(`[lead notifier: dry run]\n${text}`);
  },
};

export const noNotifier: Notifier = { name: 'none', async send() {} };

/** Telegram's Bot API sendMessage to the sales chat. */
export function telegramNotifier(token: string, chatId: string): Notifier {
  return {
    name: 'telegram',
    async send(text) {
      let res: Response;
      try {
        res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
        });
      } catch {
        throw new Error('telegram: the request did not reach Telegram');
      }
      if (!res.ok) {
        // Telegram's description says what is wrong (a wrong chat, a blocked bot) and never holds the token.
        const body = (await res.json().catch(() => null)) as { description?: string } | null;
        throw new Error(`telegram: ${res.status} ${(body?.description ?? '').slice(0, 200)}`);
      }
    },
  };
}

/** The notifier the configuration asks for; a missing secret is an error said by name, never by value. */
export function pickNotifier(env: NotifyEnv): Notifier {
  const kind = env.LEAD_NOTIFIER ?? 'log';
  switch (kind) {
    case 'telegram':
      if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
        return { name: 'telegram', async send() { throw new Error('telegram: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not set'); } };
      }
      return telegramNotifier(env.TELEGRAM_BOT_TOKEN, env.TELEGRAM_CHAT_ID);
    case 'log': return logNotifier;
    case 'none': return noNotifier;
    default:
      return { name: kind, async send() { throw new Error(`unknown LEAD_NOTIFIER "${kind}"`); } };
  }
}
