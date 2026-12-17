import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from './supabase';
import { fetchLedgers } from './api';
import { mockQuery } from '../test/fixtures';

const ledgerRows = [
  { id: 'l-personal', name: '個人帳本', kind: 'personal', created_by: 'u-self', created_at: '2026-11-01T00:00:00Z' },
  { id: 'l-family', name: '家庭', kind: 'shared', created_by: 'u-mom', created_at: '2026-11-02T00:00:00Z' },
];

const allMembers = [
  { ledger_id: 'l-personal', user_id: 'u-self', role: 'owner' },
  { ledger_id: 'l-family', user_id: 'u-mom', role: 'owner' },
  { ledger_id: 'l-family', user_id: 'u-self', role: 'member' },
  { ledger_id: 'l-family', user_id: 'u-dad', role: 'member' },
  { ledger_id: 'l-family', user_id: 'u-kid', role: 'member' },
];

function stubSupabase(members: typeof allMembers) {
  vi.mocked(supabase.rpc).mockResolvedValue({ data: null, error: null } as never);
  vi.mocked(supabase.from).mockImplementation(((table: string) => {
    if (table === 'ledgers') return mockQuery({ data: ledgerRows, error: null });
    if (table === 'ledger_members') return mockQuery({ data: members, error: null });
    throw new Error(`unexpected table ${table}`);
  }) as never);
}

describe('fetchLedgers', () => {
  beforeEach(() => stubSupabase(allMembers));

  it('counts members per ledger and derives my role', async () => {
    const ledgers = await fetchLedgers('u-self');
    const family = ledgers.find((l) => l.id === 'l-family')!;
    const personal = ledgers.find((l) => l.id === 'l-personal')!;
    expect(family.member_count).toBe(4);
    expect(family.my_role).toBe('member');
    expect(personal.member_count).toBe(1);
    expect(personal.my_role).toBe('owner');
  });

  it('reports a null count and the member default when no member rows are visible', async () => {
    stubSupabase(allMembers.filter((m) => m.ledger_id !== 'l-family'));
    const family = (await fetchLedgers('u-self')).find((l) => l.id === 'l-family')!;
    expect(family.member_count).toBeNull();
    expect(family.my_role).toBe('member');
  });

  it('returns only ledger columns plus my_role and member_count', async () => {
    const ledgers = await fetchLedgers('u-self');
    for (const ledger of ledgers) {
      expect(Object.keys(ledger).sort()).toEqual([
        'created_at',
        'created_by',
        'id',
        'kind',
        'member_count',
        'my_role',
        'name',
      ]);
    }
  });
});
