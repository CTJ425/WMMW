import React from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { vi } from 'vitest';
import { AuthContext, type AuthContextType } from '../auth/context';
import type { Ledger, Tag, TransactionWithDetails } from '../lib/types';

const fakeSession = {
  access_token: 'test-token',
  user: { id: 'u-self', email: 'self@example.com' },
} as unknown as Session;

export function makeAuth(overrides: Partial<AuthContextType> = {}): AuthContextType {
  const session = 'session' in overrides ? (overrides.session ?? null) : fakeSession;
  return {
    session,
    user: session?.user ?? null,
    loading: false,
    isUnauthorized: false,
    signOut: vi.fn(async () => {}),
    ...overrides,
  };
}

export function makeLedger(overrides: Partial<Ledger> = {}): Ledger {
  return {
    id: 'l-personal',
    name: '個人帳本',
    kind: 'personal',
    created_by: 'u-self',
    created_at: '2026-11-01T00:00:00Z',
    my_role: 'owner',
    member_count: 1,
    ...overrides,
  };
}

export function renderWithProviders(
  ui: React.ReactElement,
  { route = '/', auth = makeAuth() }: { route?: string; auth?: AuthContextType } = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

export const LocationProbe: React.FC = () => {
  const location = useLocation();
  return <p data-testid="pathname">{location.pathname}</p>;
};

/**
 * Thenable stand-in for a supabase-js query builder: every chain method returns the
 * same object, and awaiting it yields `result`.
 */
export function mockQuery<T>(result: { data: T; error: { message: string } | null }) {
  const query: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'neq', 'in', 'order', 'limit', 'single', 'maybeSingle']) {
    query[method] = vi.fn(() => query);
  }
  query.then = (resolve: (value: typeof result) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return query;
}

export function makeTag(overrides: Partial<Tag> = {}): Tag {
  return {
    id: 'tag-tokyo',
    ledger_id: 'l-personal',
    name: '東京旅行',
    start_on: null,
    end_on: null,
    archived_at: null,
    created_at: '2026-11-01T00:00:00Z',
    ...overrides,
  };
}

export function makeTx(overrides: Partial<TransactionWithDetails> = {}): TransactionWithDetails {
  return {
    id: 't-1',
    ledger_id: 'l-personal',
    category_id: 'c-lunch',
    amount: 120,
    occurred_on: '2026-11-28',
    note: null,
    created_by: 'u-self',
    recurring_rule_id: null,
    tag_id: null,
    created_at: '2026-11-28T04:00:00Z',
    updated_at: '2026-11-28T04:00:00Z',
    category_name: '午餐',
    group_id: 'g-food',
    group_name: '餐食',
    group_color: 'g1',
    kind: 'expense',
    creator_name: null,
    tag_name: null,
    ...overrides,
  };
}
