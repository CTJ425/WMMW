import { describe, expect, it } from 'vitest';
import { defaultTagId, selectableTags, tagDatesText } from './tags';
import { makeTag } from '../test/fixtures';

const tokyo = makeTag({ id: 'tokyo', start_on: '2026-12-18', end_on: '2026-12-24' });
const party = makeTag({ id: 'party', start_on: '2026-12-20', end_on: '2026-12-20' });
const undated = makeTag({ id: 'undated' });

describe('defaultTagId', () => {
  it('covers both ends of the date range and nothing outside it', () => {
    expect(defaultTagId([tokyo], '2026-12-17')).toBe('');
    expect(defaultTagId([tokyo], '2026-12-18')).toBe('tokyo');
    expect(defaultTagId([tokyo], '2026-12-24')).toBe('tokyo');
    expect(defaultTagId([tokyo], '2026-12-25')).toBe('');
  });

  it('never picks an undated or archived tag', () => {
    expect(defaultTagId([undated], '2026-12-20')).toBe('');
    expect(defaultTagId([{ ...tokyo, archived_at: '2026-12-25' }], '2026-12-20')).toBe('');
  });

  it('picks the range that started last when ranges overlap', () => {
    expect(defaultTagId([party, tokyo], '2026-12-20')).toBe('party');
    expect(defaultTagId([tokyo, party], '2026-12-20')).toBe('party');
  });
});

describe('selectableTags', () => {
  it('hides archived tags except the one in use', () => {
    const old = makeTag({ id: 'old', archived_at: '2026-01-01' });
    expect(selectableTags([tokyo, old], '').map((t) => t.id)).toEqual(['tokyo']);
    expect(selectableTags([tokyo, old], 'old').map((t) => t.id)).toEqual(['tokyo', 'old']);
  });
});

describe('tagDatesText', () => {
  it('prints the range, or nothing without dates', () => {
    expect(tagDatesText(tokyo)).toBe('2026/12/18 – 2026/12/24');
    expect(tagDatesText(undated)).toBe('');
  });
});
