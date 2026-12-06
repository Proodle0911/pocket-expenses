import { describe, expect, it } from 'vitest';
import { addCommonPeople, COMMON_NAMES } from '../src/commonPeople';
import { emptyData } from '../src/domain';
describe('personal contacts', () => {
  it('adds the requested nine names once', () => {
    const first = addCommonPeople(emptyData());
    expect(first.data.people.map(p => p.name)).toEqual(COMMON_NAMES);
    expect(addCommonPeople(first.data).data).toEqual(first.data);
  });
  it('preserves names, respects capacity, and ignores case duplicates', () => {
    const data = emptyData(); data.people = [{ id: 'custom', name: 'DHAIRYA' }, { id: 'old', name: 'Old friend' }];
    const result = addCommonPeople(data);
    expect(result.data.people).toHaveLength(10); expect(result.skipped).toBe(0); expect(result.data.people[0]).toEqual(data.people[0]);
    const full = addCommonPeople(result.data); expect(full.data).toEqual(result.data);
  });
});
