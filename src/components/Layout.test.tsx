import { describe, expect, it, vi } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { Layout } from './Layout';
import { useLedger } from './ledgerContext';
import { makeLedger, renderWithProviders } from '../test/fixtures';
import { fetchLedgers, runLedgerRecurringRules } from '../lib/api';
import type { Ledger } from '../lib/types';

vi.mock('../lib/api', () => ({
  fetchLedgers: vi.fn(),
  runLedgerRecurringRules: vi.fn(),
}));

const personal = makeLedger({ member_count: 1 });
const family = makeLedger({
  id: 'l-family',
  name: '家庭',
  kind: 'shared',
  my_role: 'member',
  member_count: 4,
});

const OutletProbe = () => {
  const { currentLedger, isOffline } = useLedger();
  return (
    <p data-testid="outlet">
      {currentLedger?.name ?? ''}|{String(isOffline)}
    </p>
  );
};

function renderLayout(route = '/', ledgers: Ledger[] = [personal, family]) {
  vi.mocked(fetchLedgers).mockResolvedValue(ledgers);
  vi.mocked(runLedgerRecurringRules).mockResolvedValue(0);
  return renderWithProviders(
    <Routes>
      <Route element={<Layout />}>
        <Route path="*" element={<OutletProbe />} />
      </Route>
    </Routes>,
    { route },
  );
}

const topbar = () => within(screen.getByRole('banner'));

async function openTopbarMenu(name = '個人帳本') {
  const user = userEvent.setup();
  const button = await topbar().findByRole('button', { name });
  await user.click(button);
  return { user, button, menu: screen.getByRole('menu', { name: '切換帳本' }) };
}

const DESTINATIONS = [
  ['記帳', '/'],
  ['明細', '/transactions'],
  ['統計', '/month'],
  ['設定', '/settings'],
];

describe('Layout navigation', () => {
  it('offers the four destinations in both the rail and the tab bar (S1-1)', () => {
    renderLayout();
    for (const navName of ['側欄導覽', '底部導覽']) {
      const links = within(screen.getByRole('navigation', { name: navName })).getAllByRole('link');
      expect(links.map((l) => [l.textContent, l.getAttribute('href')])).toEqual(DESTINATIONS);
    }
  });

  it('marks the current destination (S1-2)', () => {
    renderLayout('/transactions');
    for (const navName of ['側欄導覽', '底部導覽']) {
      const nav = within(screen.getByRole('navigation', { name: navName }));
      for (const [label] of DESTINATIONS) {
        const link = nav.getByRole('link', { name: label });
        if (label === '明細') expect(link).toHaveAttribute('aria-current', 'page');
        else expect(link).not.toHaveAttribute('aria-current');
      }
    }
  });

  it('keeps 設定 current on settings sub-pages (S1-3)', () => {
    renderLayout('/settings/categories');
    for (const navName of ['側欄導覽', '底部導覽']) {
      const nav = within(screen.getByRole('navigation', { name: navName }));
      expect(nav.getByRole('link', { name: '設定' })).toHaveAttribute('aria-current', 'page');
    }
  });

  it('shows the app version once (S1-12 regression)', async () => {
    renderLayout();
    expect(await screen.findByText('v0.0.0-test')).toBeInTheDocument();
  });
});

describe('Layout wordmark', () => {
  it('gives screen readers the name as one phrase, not split at the bold initials', () => {
    const { container } = renderLayout();
    const name = container.querySelector('.wordmark-name');
    expect(name).toHaveTextContent('Where My Money Went');
    const visual = name?.querySelector('[aria-hidden="true"]');
    expect(visual?.querySelectorAll('b')).toHaveLength(4);
    expect(name?.querySelector('.vh')?.textContent).toBe('Where My Money Went');
  });
});

describe('Layout ledger switcher', () => {
  it('shows the current ledger and marks the root as personal (S1-4)', async () => {
    renderLayout();
    const button = await topbar().findByRole('button', { name: '個人帳本' });
    expect(button).toHaveAttribute('aria-haspopup', 'menu');
    expect(document.documentElement.dataset.ledger).toBe('personal');
    expect(screen.getByTestId('outlet')).toHaveTextContent('個人帳本|false');
  });

  it('lists ledgers as radio items with their scope (S1-5)', async () => {
    renderLayout();
    const { button, menu } = await openTopbarMenu();
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const items = within(menu).getAllByRole('menuitemradio');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveAttribute('aria-checked', 'true');
    expect(items[0]).toHaveTextContent('個人帳本');
    expect(items[0]).toHaveTextContent('只有你看得到');
    expect(items[1]).toHaveAttribute('aria-checked', 'false');
    expect(items[1]).toHaveTextContent('家庭');
    expect(items[1]).toHaveTextContent('共用 · 4 位成員');
  });

  it('switches ledger, persists it, and returns focus (S1-6)', async () => {
    renderLayout();
    const { user, menu } = await openTopbarMenu();
    await user.click(within(menu).getByRole('menuitemradio', { name: /家庭/ }));
    expect(screen.queryByRole('menu')).toBeNull();
    // The 「共用」 tag is the only cue that a ledger is shared; screen readers hear it too.
    const button = topbar().getByRole('button', { name: '家庭 共用' });
    expect(document.documentElement.dataset.ledger).toBe('shared');
    expect(localStorage.getItem('active-ledger-id')).toBe('l-family');
    expect(button).toHaveFocus();
    expect(screen.getByTestId('outlet')).toHaveTextContent('家庭|false');
  });

  it('closes on Escape and returns focus (S1-7)', async () => {
    renderLayout();
    const { user, button } = await openTopbarMenu();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(button).toHaveFocus();
  });

  it('closes on an outside click and returns focus (S1-8)', async () => {
    renderLayout();
    const { user, button } = await openTopbarMenu();
    await user.click(screen.getByTestId('outlet'));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(button).toHaveFocus();
  });

  it('focuses the current ledger and cycles with ArrowDown (S1-9)', async () => {
    renderLayout();
    const { user, menu } = await openTopbarMenu();
    const [first, second] = within(menu).getAllByRole('menuitemradio');
    expect(first).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(second).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(first).toHaveFocus();
  });

  it('restores the stored ledger on load (S1-10)', async () => {
    localStorage.setItem('active-ledger-id', 'l-family');
    renderLayout();
    expect(await topbar().findByRole('button', { name: '家庭 共用' })).toBeInTheDocument();
    expect(document.documentElement.dataset.ledger).toBe('shared');
  });

  it('corrects an unknown stored ledger to the first one (S1-11)', async () => {
    localStorage.setItem('active-ledger-id', 'not-a-ledger');
    renderLayout();
    expect(await topbar().findByRole('button', { name: '個人帳本' })).toBeInTheDocument();
    expect(localStorage.getItem('active-ledger-id')).toBe('l-personal');
  });

  it('says only 共用 when the member count is unknown (S1-13)', async () => {
    renderLayout('/', [personal, { ...family, member_count: null }]);
    const { menu } = await openTopbarMenu();
    const scope = within(within(menu).getByRole('menuitemradio', { name: /家庭/ })).getByText(/^共用/);
    expect(scope).toHaveTextContent(/^共用$/);
  });
});

describe('Layout outlet contract', () => {
  it('reports offline state through the banner and the outlet context (S1-14)', async () => {
    renderLayout();
    await topbar().findByRole('button', { name: '個人帳本' });
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('目前處於離線狀態，請連線後再新增或更新資料');
    expect(screen.getByTestId('outlet')).toHaveTextContent(/\|true$/);
  });
});
