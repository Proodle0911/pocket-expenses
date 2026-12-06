import { describe, it, expect } from 'vitest';
import { captureFromHash, emptyData, mergeData, parseAmount, validateData, type Data } from '../src/domain';

describe('money and capture boundary', () => {
  it.each([['850',85000],['1,250.50',125050],['2,000',200000],['1,00,000.50',10000050],['0.01',1],['999999999.99',99999999999]])('parses %s exactly into paise', (input, expected) => expect(parseAmount(input as string)).toBe(expected));
  it.each(['0','-1','1e4','12.345','Infinity','NaN','12,34','₹850','1.2.3','1000000000','', '1,000,00'])('rejects %s', input => expect(parseAmount(input)).toBeNull());
  it('accepts only a canonical amount in a fragment', () => {
    expect(captureFromHash('#amount=1250.50').amount).toBe('1250.50');
    for (const hash of ['#amount=0','#amount=1e3','#amount=1&amount=2','#amount=2&ocr=private','#amount=1,250','#foo=900','#amount=']) expect(captureFromHash(hash).amount).toBe('');
  });
});
const fixture = (): Data => ({ version: 1, people: [{ id: 'alice', name: 'Alice' }], expenses: [{ id: 'dinner', amountPaise: 125050, purpose: 'Dinner', participants: [{ id: 'alice', name: 'Alice' }], justMe: false, occurredAt: '2026-12-06T14:30:00.000Z', createdAt: '2026-12-06T14:30:00.000Z', updatedAt: '2026-12-06T14:30:00.000Z' }] });
describe('backup integrity', () => {
  it('restores then reimports without duplicates', () => {
    const a = mergeData(emptyData(), validateData(fixture()));
    expect(a.added).toBe(1);
    const b = mergeData(a.data, validateData(fixture()));
    expect(b.added).toBe(0); expect(b.skipped).toBe(1); expect(b.data).toEqual(a.data);
  });
  it('keeps current version on ID conflicts', () => {
    const original = fixture(), incoming = fixture(); incoming.expenses[0].purpose = 'Changed';
    expect(mergeData(original, incoming).data.expenses[0].purpose).toBe('Dinner');
  });
  it('limits imported people while preserving historical names', () => {
    const current = emptyData(); current.people = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, name: `Person ${i}` }));
    const merged = mergeData(current, fixture());
    expect(merged.data.people).toHaveLength(10); expect(merged.skippedPeople).toBe(1); expect(merged.data.expenses[0].participants[0].name).toBe('Alice');
  });
  it('rejects invalid amounts, dates, missing people and malformed shapes atomically', () => {
    for (const field of [{ amountPaise: 1.2 }, { amountPaise: -5 }, { participants: [] }, { justMe: true }, { occurredAt: 'bad' }, { purpose: ' ' }]) {
      const d = fixture(); Object.assign(d.expenses[0], field); expect(() => validateData(d)).toThrow();
    }
    for (const value of [null, [], {}, { version: 2, people: [], expenses: [] }]) expect(() => validateData(value)).toThrow();
    const d = fixture(); d.expenses.push(d.expenses[0]); expect(() => validateData(d)).toThrow();
  });
});
