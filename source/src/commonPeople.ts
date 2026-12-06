import type { Data, Person } from './domain';
export const COMMON_NAMES = ['dhairya', 'dakshin', 'swami', 'shreya', 'saanvi', 'pragatti', 'sanskar', 'pradnil', 'michelle'];
export const COMMON_PEOPLE_KEY = 'pocket.commonPeople.v1';
export function addCommonPeople(data: Data): { data: Data; skipped: number } {
  const people: Person[] = [...data.people]; let skipped = 0;
  for (const name of COMMON_NAMES) {
    if (people.some(p => p.name.toLowerCase() === name || p.id === `common-${name}`)) continue;
    if (people.length < 10) people.push({ id: `common-${name}`, name }); else skipped++;
  }
  return { data: { ...data, people }, skipped };
}
