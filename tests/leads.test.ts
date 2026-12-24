// The landing pages' lead check (src/lib/leads/lead.ts). Run: npm run test:leads
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkLead, normalisePhone, salesMessageKind } from '../src/lib/leads/lead.ts';
import { leadMessage } from '../src/lib/leads/notify.ts';

const id = '62a3efab-146e-409a-bd6f-2207647c630c';
const bear = { id, page: 'bear', lang: 'ar', state: 'partial', step: 5, name: 'علي حسن', phone: '0770 123 4567',
  answers: { role: 'clinic-owner', clinicName: 'عيادة النور', specialty: 'internal', busy: 'medium', departments: ['lab', 'x'],
    staff: { reception: 2, doctors: '٣', nurses: 100 } }, tags: { src: 'Card-2026', utm_medium: 'QR', utm_source: 'bad value!' } };

test('Iraqi numbers in every usual form become +964 7…', () => {
  for (const raw of ['07701234567', '0770 123 4567', '7701234567', '+964 770 123 4567', '00964-770-123-4567', '٠٧٧٠١٢٣٤٥٦٧', '۰۷۷۰۱۲۳۴۵۶۷']) {
    assert.equal(normalisePhone(raw), '+9647701234567', raw);
  }
});

test('short, odd or unreal numbers are refused', () => {
  for (const raw of ['123', '0770123456', '+964 6811000302', '07701234567x', '', '+0 1234 5678']) {
    assert.equal(normalisePhone(raw), null, raw);
  }
});

test('a partial Bear lead keeps only known answers and lower-case tags', () => {
  const out = checkLead(bear);
  assert.equal(out.kind, 'lead');
  if (out.kind !== 'lead' || out.lead.page !== 'bear') return;
  assert.equal(out.lead.phone, '+9647701234567');
  assert.deepEqual(out.lead.answers.departments, ['lab']);
  assert.deepEqual(out.lead.answers.staff, { reception: 2, doctors: 3 });
  assert.deepEqual(out.lead.tags, { src: 'card-2026', utm_medium: 'qr' });
});

test('nothing is stored without a phone; a sent lead needs a name', () => {
  assert.deepEqual(checkLead({ ...bear, phone: '' }), { kind: 'refused', problems: ['phone'] });
  assert.deepEqual(checkLead({ ...bear, state: 'sent', name: '' }), { kind: 'refused', problems: ['name'] });
  assert.equal(checkLead({ ...bear, name: '' }).kind, 'lead');
});

test('a Kaleem lead', () => {
  const out = checkLead({ id, page: 'kaleem', lang: 'en', state: 'sent', step: 4, name: 'Ali', phone: '07701234567',
    contactBy: 'call', city: 'basra', answers: { need: 'home', jobs: ['lighting', 'rockets'], place: 'house', size: 'small', when: 'this-month' } });
  assert.equal(out.kind, 'lead');
  if (out.kind !== 'lead' || out.lead.page !== 'kaleem') return;
  assert.deepEqual(out.lead.answers, { need: 'home', jobs: ['lighting'], place: 'house', size: 'small', when: 'this-month' });
  assert.equal(out.lead.contactBy, 'call');
});

test('a filled honeypot is a bot', () => {
  assert.deepEqual(checkLead({ ...bear, website: 'http://spam' }), { kind: 'bot' });
});

test('sales hears once of a visitor who left, once when sent, once of the test clinic', () => {
  const lead = (state: string) => { const c = checkLead({ ...bear, state }); if (c.kind !== 'lead') throw new Error(); return c.lead; };
  assert.equal(salesMessageKind(lead('partial'), false, null), null);
  assert.equal(salesMessageKind(lead('partial'), true, null), 'left');
  assert.equal(salesMessageKind(lead('partial'), true, 'left'), null);
  assert.equal(salesMessageKind(lead('sent'), false, 'left'), 'sent');
  assert.equal(salesMessageKind(lead('sent'), false, 'sent'), null);
  assert.equal(salesMessageKind(lead('demo-made'), false, 'sent'), 'demo');
  assert.equal(salesMessageKind(lead('demo-refused'), false, 'demo'), null);
});

test('a /bear-demo lead keeps its receptionist, doctors range, new departments and X-ray staff', () => {
  const out = checkLead({ ...bear, answers: { role: 'receptionist', specialty: 'dental', doctors: '3-5',
    departments: ['reception', 'xray', 'accounts', 'rockets'], staff: { reception: 6, xray: 2, doctors: 4 } } });
  assert.equal(out.kind, 'lead');
  if (out.kind !== 'lead' || out.lead.page !== 'bear') return;
  assert.equal(out.lead.answers.role, 'receptionist');
  assert.equal(out.lead.answers.doctors, '3-5');
  assert.deepEqual(out.lead.answers.departments, ['reception', 'xray', 'accounts']);
  assert.deepEqual(out.lead.answers.staff, { reception: 6, doctors: 4, xray: 2 });
});

test("a /bear-demo lead's phone is read by the domain's own parser (the wasm the page and the lead API load)", async () => {
  const { readFileSync } = await import('node:fs');
  const { initSync, readPhone } = await import('../src/lib/phone/clinic_phone_web.js');
  initSync({ module: readFileSync(new URL('../src/lib/phone/clinic_phone_web_bg.wasm', import.meta.url)) });
  const iraqi = (_page: string, raw: string) => {
    const r = readPhone('iraq', raw) as { kind: string; value: { international: string } };
    return r.kind === 'phone' ? `+${r.value.international}` : null;
  };
  for (const raw of ['07811000302', '7811000302', '+964 781 100 0302', '00964-781-100-0302', '٠٧٨١١٠٠٠٣٠٢']) {
    const out = checkLead({ ...bear, phone: raw }, iraqi);
    assert.equal(out.kind === 'lead' && out.lead.phone, '+9647811000302', raw);
  }
  assert.deepEqual(checkLead({ ...bear, phone: '0781 10' }, iraqi), { kind: 'refused', problems: ['phone'] });
});

test('the questions window: another role in his words, a searched specialty, a district', () => {
  const out = checkLead({ ...bear, city: 'basra', answers: { role: 'other', roleOther: ' lab  owner ', specialty: 'pediatric-cardiology', district: 'zubair', departments: [], staff: {} } });
  assert.ok(out.kind === 'lead' && out.lead.page === 'bear');
  assert.equal(out.lead.answers.roleOther, 'lab owner');
  assert.equal(out.lead.answers.specialty, 'pediatric-cardiology');
  assert.equal(out.lead.answers.district, 'zubair');
  assert.match(leadMessage(out.lead, 'sent'), /City: basra · Zubair/);
});

test('a specialty not in the list is kept as typed; an unknown district is not', () => {
  const out = checkLead({ ...bear, answers: { role: 'doctor', specialty: 'other', specialtyOther: 'Aviation medicine', district: 'atlantis', departments: [], staff: {} } });
  assert.ok(out.kind === 'lead' && out.lead.page === 'bear');
  assert.equal(out.lead.answers.specialtyOther, 'Aviation medicine');
  assert.equal(out.lead.answers.district, undefined);
  assert.match(leadMessage(out.lead, 'sent'), /Aviation medicine/);
});

test('an order for the system is known, and sales is told of it once, even after a test clinic', () => {
  const order = checkLead({ ...bear, state: 'sent', answers: { ...bear.answers, system: true } });
  assert.ok(order.kind === 'lead' && order.lead.page === 'bear' && order.lead.answers.system === true);
  if (order.kind !== 'lead') return;
  assert.equal(salesMessageKind(order.lead, false, null), 'system');
  assert.equal(salesMessageKind({ ...order.lead, state: 'demo-made' } as typeof order.lead, false, 'demo'), 'system');
  assert.equal(salesMessageKind(order.lead, false, 'system'), null);
  const plain = checkLead({ ...bear, state: 'sent', answers: { ...bear.answers, system: 'yes' } });
  assert.ok(plain.kind === 'lead' && plain.lead.page === 'bear' && plain.lead.answers.system === undefined);
});

test("another country's number: read by its own rules, never by Iraq's", async () => {
  const { otherCountry, normalisePhone } = await import('../src/lib/leads/lead.ts');
  for (const raw of ['+44 7400 123456', '00447400123456', '+1 415 555 2671']) assert.equal(otherCountry(raw), true, raw);
  for (const raw of ['07811000302', '+964 781 100 0302', '00964 781 100 0302']) assert.equal(otherCountry(raw), false, raw);
  assert.equal(normalisePhone('+44 7400 123456'), '+447400123456');
});

test('the country choice: every country, found by name in both languages or by code; numbers grouped and read', async () => {
  const c = await import('../src/lib/phone/countries.js');
  const list = c.countryList('en');
  assert.ok(list.length > 200);
  assert.deepEqual(list.map((x: { name: string }) => x.name), list.map((x: { name: string }) => x.name).sort((a: string, b: string) => a.localeCompare(b, 'en')));
  assert.equal(list.find((x: { id: string }) => x.id === 'IQ')?.name, 'Iraq');
  for (const [q, id] of [['jordan', 'JO'], ['الأردن', 'JO'], ['الاردن', 'JO'], ['+90', 'TR'], ['0044', 'GB'], ['united king', 'GB']]) assert.ok(c.searchCountries(list, q).some((x: { id: string }) => x.id === id), q);
  assert.equal(c.searchCountries(list, 'zzz').length, 0);
  assert.equal(c.readNumber('GB', '7400 123456'), '+447400123456');
  assert.equal(c.readNumber('GB', '07400 123456'), '+447400123456');
  assert.equal(c.readNumber('GB', '7400'), null);
  assert.deepEqual(c.withItsCode('00447400123456'), { country: 'GB', national: '7400123456' });
  // every digit typed stays, and each can be deleted
  for (let t = '4155552671'; t; t = t.slice(0, -1)) assert.equal(c.groupNumber('US', t, t.length).shown.replace(/ /g, ''), t);
});

test('a hint is an instruction or a pattern, never a real-looking phone or a person (the owner, 2026-12-24)', async () => {
  const { readFileSync } = await import('node:fs');
  for (const lang of ['en', 'ar']) {
    const { start, form } = JSON.parse(readFileSync(new URL(`../src/i18n/bear-demo.${lang}.json`, import.meta.url), 'utf8'));
    for (const hint of [start.nameHint, start.phoneHint, start.phoneHintOther, start.countrySearch, form.q.role.other, form.q.specialty.search]) {
      assert.ok(hint, lang);
      assert.doesNotMatch(hint, /\d{3}/, hint);
      assert.doesNotMatch(hint, /Dr\.|د\.|Ali|Hassan|علي|حسن|Noor|النور/, hint);
    }
  }
});
