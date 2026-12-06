import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const patterns = [...readme.matchAll(/```regex\n([^\n]+)\n/g)].map(m => m[1].trim());
const amounts = (text: string) => [...text.matchAll(new RegExp(patterns[0].replace('(?i)', ''), 'gi'))].map(m => m[1].replaceAll(',', '')).filter(m => new RegExp(patterns[1]).test(m));
describe('documented OCR amount selection', () => {
  it.each([['₹850', ['850']], ['₹1,250.50', ['1250.50']], ['INR 2,000', ['2000']], ['Rs. 1,00,000.50', ['100000.50']], ['Paid Rs 19.5', ['19.5']]])('finds labelled amount in %s', (text, expected) => expect(amounts(text as string)).toEqual(expected));
  it.each(['Transaction 123456789012', '₹0', '₹0.00', '₹12.345', '₹12,34', 'INR 1000000000', 'Success — no amount'])('never guesses from %s', text => expect(amounts(text)).toEqual([]));
  it('accepts sentence punctuation after an amount', () => expect(amounts('Paid ₹850.00. Balance INR 2,000')).toEqual(['850.00', '2000']));
  it('leaves multiple amounts in screen order', () => expect(amounts('Paid ₹850.00\nBalance INR 2,000')).toEqual(['850.00', '2000']));
});
