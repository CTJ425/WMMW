import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders } from '../test/fixtures';
import {
  addAllowedEmail,
  checkIsAdmin,
  fetchAllowedEmails,
  removeAllowedEmail,
} from '../lib/api';
import type { AllowedEmail } from '../lib/types';
import { WhitelistSettings } from './WhitelistSettings';

vi.mock('../lib/api', () => ({
  addAllowedEmail: vi.fn(),
  checkIsAdmin: vi.fn(),
  fetchAllowedEmails: vi.fn(),
  removeAllowedEmail: vi.fn(),
}));

function renderWhitelist(isAdmin: boolean, emails: AllowedEmail[] = []) {
  vi.mocked(checkIsAdmin).mockResolvedValue(isAdmin);
  vi.mocked(fetchAllowedEmails).mockResolvedValue(emails);
  vi.mocked(addAllowedEmail).mockResolvedValue(undefined);
  vi.mocked(removeAllowedEmail).mockResolvedValue(undefined);

  return renderWithProviders(
    <Routes>
      <Route path="/settings/whitelist" element={<WhitelistSettings />} />
    </Routes>,
    { route: '/settings/whitelist' },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('WhitelistSettings', () => {
  it('blocks non-admin users', async () => {
    renderWhitelist(false);
    expect(screen.getByRole('link', { name: '返回設定' })).toHaveAttribute('href', '/settings');
    expect(await screen.findByText('僅管理員可查看與管理登入白名單。')).toBeInTheDocument();
  });

  it('lists allowed emails, adds a new email, and removes non-self email', async () => {
    const user = userEvent.setup();
    renderWhitelist(true, [
      { email: 'self@example.com', is_admin: true, added_by: null, created_at: '' },
      { email: 'mom@example.com', is_admin: false, added_by: 'u-self', created_at: '' },
    ]);

    expect(await screen.findByText('2 / 5')).toBeInTheDocument();
    expect(screen.getByText('self@example.com')).toBeInTheDocument();
    expect(screen.getByText('mom@example.com')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Google 帳號 Email'), 'Dad@Example.com');
    await user.click(screen.getByRole('button', { name: '加入白名單' }));
    await waitFor(() => {
      expect(addAllowedEmail).toHaveBeenCalledWith('dad@example.com', 'u-self');
    });

    await user.click(screen.getByRole('button', { name: '移除' }));
    await waitFor(() => {
      expect(removeAllowedEmail).toHaveBeenCalledWith('mom@example.com');
    });
  });

  it('disables adding when 5 emails are reached', async () => {
    renderWhitelist(true, [
      { email: 'self@example.com', is_admin: true, added_by: null, created_at: '' },
      { email: 'a@example.com', is_admin: false, added_by: 'u-self', created_at: '' },
      { email: 'b@example.com', is_admin: false, added_by: 'u-self', created_at: '' },
      { email: 'c@example.com', is_admin: false, added_by: 'u-self', created_at: '' },
      { email: 'd@example.com', is_admin: false, added_by: 'u-self', created_at: '' },
    ]);

    expect(await screen.findByText('5 / 5')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '已達 5 人上限' })).toBeDisabled();
  });
});
