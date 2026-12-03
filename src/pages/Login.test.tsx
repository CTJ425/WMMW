import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { Login } from './Login';
import { supabase } from '../lib/supabase';
import { LocationProbe, makeAuth, renderWithProviders } from '../test/fixtures';
import type { AuthContextType } from '../auth/context';

function renderLogin(auth: AuthContextType) {
  return renderWithProviders(
    <>
      {/* Mounted on its route as in AppRoutes, so it unmounts after redirecting. */}
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={null} />
      </Routes>
      <LocationProbe />
    </>,
    { route: '/login', auth },
  );
}

const signedOut = () => makeAuth({ session: null });

describe('Login', () => {
  it('shows the title, tagline, sign-in button and whitelist note (S3-1)', () => {
    renderLogin(signedOut());
    expect(screen.getByRole('heading', { level: 1, name: '個人記帳' })).toBeInTheDocument();
    expect(screen.getByText('家裡的收支，一人一本，也能一起記。')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '使用 Google 帳號登入' })).toBeInTheDocument();
    expect(screen.getByText('只有白名單內的帳號可以登入。需要加入請找管理員。')).toBeInTheDocument();
  });

  it('starts Google sign-in back to /login (S3-2)', async () => {
    vi.mocked(supabase.auth.signInWithOAuth).mockResolvedValue({ data: {}, error: null } as never);
    renderLogin(signedOut());
    await userEvent.setup().click(screen.getByRole('button', { name: '使用 Google 帳號登入' }));
    expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/login' },
    });
  });

  it('explains a non-whitelisted account (S3-3)', () => {
    renderLogin(makeAuth({ session: null, isUnauthorized: true }));
    expect(screen.getByRole('alert')).toHaveTextContent('此 Google 帳號未被授權使用，請聯絡管理員');
  });

  it('explains a cancelled Google sign-in from the callback URL (S3-4)', () => {
    window.history.pushState({}, '', '/login?error=access_denied&error_description=access_denied');
    renderLogin(signedOut());
    expect(screen.getByRole('alert')).toHaveTextContent('已取消 Google 登入程序');
  });

  it('returns a signed-in user to the saved page (S3-5)', async () => {
    sessionStorage.setItem('post_login_redirect', '/transactions');
    renderLogin(makeAuth());
    expect(await screen.findByText('/transactions')).toBeInTheDocument();
  });

  it('ignores a protocol-relative saved redirect (S3-6 regression)', async () => {
    sessionStorage.setItem('post_login_redirect', '//evil.example');
    renderLogin(makeAuth());
    expect(await screen.findByTestId('pathname')).toHaveTextContent(/^\/$/);
    expect(sessionStorage.getItem('post_login_redirect')).toBeNull();
  });
});
