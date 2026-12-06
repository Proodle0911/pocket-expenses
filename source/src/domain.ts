export const DATA_KEY = 'pocket.data.v1';
export const DRAFT_KEY = 'pocket.draft.v1';
export const MAX_PAISE = 99_999_999_999;
export type Person = { id: string; name: string };
export type Participant = { id?: string; name: string };
export type Expense = { id: string; amountPaise: number; purpose: string; participants: Participant[]; justMe: boolean; occurredAt: string; createdAt: string; updatedAt: string };
export type Data = { version: 1; people: Person[]; expenses: Expense[] };
export type Draft = { amount: string; purpose: string; participants: Participant[]; justMe: boolean; localDate: string; editingId?: string; touched?: boolean };
export const emptyData = (): Data => ({ version: 1, people: [], expenses: [] });
export const id = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
export const currency = (paise: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(paise / 100);
export function parseAmount(value: string): number | null {
  const v = value.trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(v)) return null;
  const [whole, fraction = ''] = v.replaceAll(',', '').split('.');
  const n = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(n) && n > 0 && n <= MAX_PAISE ? n : null;
}
export const amountInput = (n: number) => `${Math.floor(n / 100)}.${String(n % 100).padStart(2, '0')}`;
export function localDate(iso = new Date().toISOString()): string {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export const blankDraft = (date = new Date().toISOString()): Draft => ({ amount: '', purpose: '', participants: [], justMe: false, localDate: localDate(date) });
export const hasDraft = (d: Draft) => !!(d.amount || d.purpose || d.participants.length || d.justMe || d.editingId || d.touched);
export function captureFromHash(hash: string): { amount: string; message: string } {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const raw = p.get('amount');
  const n = raw && /^\d+(?:\.\d{1,2})?$/.test(raw) && p.getAll('amount').length === 1 && [...p.keys()].every(k => k === 'amount') ? parseAmount(raw) : null;
  return n ? { amount: amountInput(n), message: 'Amount captured. Check it before saving.' } : { amount: '', message: 'No valid amount received. Enter the payment amount below.' };
}
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const validId = (v: unknown): v is string => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(v);
const date = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;
const participant = (v: unknown): v is Participant => obj(v) && str(v.name, 40) && (v.id === undefined || validId(v.id));
export function validateData(v: unknown): Data {
  if (!obj(v) || v.version !== 1 || !Array.isArray(v.people) || v.people.length > 10 || !Array.isArray(v.expenses) || v.expenses.length > 10000) throw new Error('Not a valid Pocket version 1 backup (maximum 10 people and 10,000 expenses).');
  const people: Person[] = v.people.map(p => {
    if (!obj(p) || !validId(p.id) || !str(p.name, 40)) throw new Error('Backup contains an invalid person.');
    return { id: p.id, name: p.name.trim() };
  });
  if (new Set(people.map(p => p.id)).size !== people.length || new Set(people.map(p => p.name.toLowerCase())).size !== people.length) throw new Error('Backup contains duplicate people.');
  const expenses: Expense[] = v.expenses.map(e => {
    if (!obj(e) || !validId(e.id) || !Number.isSafeInteger(e.amountPaise) || (e.amountPaise as number) <= 0 || (e.amountPaise as number) > MAX_PAISE || !str(e.purpose, 160) || !Array.isArray(e.participants) || e.participants.length > 50 || !e.participants.every(participant) || typeof e.justMe !== 'boolean' || (e.justMe ? e.participants.length !== 0 : e.participants.length === 0) || !date(e.occurredAt) || !date(e.createdAt) || !date(e.updatedAt)) throw new Error('Backup contains an invalid expense. Nothing was imported.');
    return { id: e.id, amountPaise: e.amountPaise as number, purpose: e.purpose.trim(), participants: e.participants.map(p => ({ ...(p.id ? { id: p.id } : {}), name: p.name.trim() })), justMe: e.justMe, occurredAt: e.occurredAt, createdAt: e.createdAt, updatedAt: e.updatedAt };
  });
  if (new Set(expenses.map(e => e.id)).size !== expenses.length) throw new Error('Backup contains duplicate expense IDs.');
  return { version: 1, people, expenses };
}
export function mergeData(current: Data, incoming: Data) {
  const expenseIds = new Set(current.expenses.map(e => e.id));
  const added = incoming.expenses.filter(e => !expenseIds.has(e.id));
  if (current.expenses.length + added.length > 10000) throw new Error('This import would exceed 10,000 expenses. Nothing was imported.');
  const people = [...current.people];
  let skippedPeople = 0;
  for (const p of incoming.people) {
    if (people.some(x => x.id === p.id || x.name.toLowerCase() === p.name.toLowerCase())) continue;
    if (people.length < 10) people.push(p); else skippedPeople++;
  }
  return { data: { version: 1 as const, people, expenses: [...current.expenses, ...added] }, added: added.length, skipped: incoming.expenses.length - added.length, skippedPeople };
}
export function readDraft(): Draft {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (obj(v) && typeof v.amount === 'string' && v.amount.length < 40 && typeof v.purpose === 'string' && v.purpose.length <= 160 && Array.isArray(v.participants) && v.participants.length <= 50 && v.participants.every(participant) && typeof v.justMe === 'boolean' && typeof v.localDate === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v.localDate) && Number.isFinite(Date.parse(v.localDate)) && (v.editingId === undefined || validId(v.editingId)) && (v.touched === undefined || typeof v.touched === 'boolean')) return hasDraft(v as Draft) ? v as Draft : blankDraft();
  } catch { /* Invalid or inaccessible draft: start a blank form. */ }
  return blankDraft();
}
