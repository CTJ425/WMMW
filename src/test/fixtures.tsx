import React from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { vi } from 'vitest';
import { AuthContext, type AuthContextType } from '../auth/context';
import type { Ledger } from '../lib/types';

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
