import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// .env is committed, so any un-mocked call would reach the real Supabase project.
vi.mock('../lib/supabase', () => {
  const fail = () => {
    throw new Error('測試不得連線 Supabase');
  };
  return {
    supabase: {
      from: vi.fn(fail),
      rpc: vi.fn(fail),
      auth: {
        getSession: vi.fn(fail),
        onAuthStateChange: vi.fn(fail),
        signInWithOAuth: vi.fn(fail),
        signOut: vi.fn(fail),
      },
    },
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  delete document.documentElement.dataset.ledger;
  window.history.replaceState({}, '', '/');
});
