import { describe, expect, it } from 'vitest';
import { buildTransactionsCsv } from './csv';
import { makeTx } from '../test/fixtures';

describe('buildTransactionsCsv', () => {
  it('adds the tag as the last column, blank when untagged', () => {
    const [header, tagged, plain] = buildTransactionsCsv([
      makeTx({ tag_id: 'tokyo', tag_name: '東京旅行' }),
      makeTx({ id: 't-2' }),
    ]).split('\r\n');
    expect(header.endsWith('週期性,標籤')).toBe(true);
    expect(tagged.endsWith('否,東京旅行')).toBe(true);
    expect(plain.endsWith('否,')).toBe(true);
  });
});
