import React, { Suspense, useEffect, useId, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { fetchLedgers, runLedgerRecurringRules } from '../lib/api';
import type { Ledger } from '../lib/types';
import { Icon, type IconName } from './Icon';
import type { LedgerOutletContext } from './ledgerContext';

const ACTIVE_LEDGER_STORAGE_KEY = 'active-ledger-id';

const LoadingFallback: React.FC = () => <div className="sheet-empty">載入中...</div>;

interface NavItemDef {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

// docs/UI-SPEC.md §4.4
const NAV_ITEMS: NavItemDef[] = [
  { to: '/', label: '記帳', icon: 'pen', end: true },
  { to: '/transactions', label: '明細', icon: 'list' },
  { to: '/month', label: '本月', icon: 'month' },
  { to: '/settings', label: '設定', icon: 'gear' },
];

const ledgerScope = (ledger: Ledger): string => {
  if (ledger.kind === 'personal') return '只有你看得到';
  return ledger.member_count === null ? '共用' : `共用 · ${ledger.member_count} 位成員`;
};

interface LedgerSwitcherProps {
  ledgers: Ledger[];
  currentLedger: Ledger | null;
  onSelect: (id: string) => void;
  variant: 'topbar' | 'rail';
}

// Each instance owns its open state and menu id, so at most one menu is ever in the DOM.
const LedgerSwitcher: React.FC<LedgerSwitcherProps> = ({
  ledgers,
  currentLedger,
  onSelect,
  variant,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const currentIndex = Math.max(
      0,
      ledgers.findIndex((l) => l.id === currentLedger?.id),
    );
    itemRefs.current[currentIndex]?.focus();

    // `click`, not `mousedown`: the browser's own focus change runs before click,
    // so moving focus back to the button here is not undone.
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('click', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, ledgers, currentLedger?.id]);

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = itemRefs.current.filter(Boolean) as HTMLButtonElement[];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = e.key === 'ArrowDown' ? 1 : -1;
    items[(index + step + items.length) % items.length]?.focus();
  };

  return (
    <div className={`ledger-switch ledger-switch-${variant}`} ref={containerRef}>
      <button
        ref={buttonRef}
        type="button"
        className="ledger-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={ledgers.length === 0}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="sw" aria-hidden="true" />
        <span className="ledger-btn-name">{currentLedger?.name ?? '載入中...'}</span>
        <Icon name="down" size={16} />
      </button>

      {open && (
        <div
          id={menuId}
          className="menu"
          role="menu"
          aria-label="切換帳本"
          onKeyDown={handleMenuKeyDown}
        >
          {ledgers.map((ledger, i) => {
            const checked = ledger.id === currentLedger?.id;
            return (
              <button
                key={ledger.id}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                className="menu-item"
                onClick={() => {
                  onSelect(ledger.id);
                  close();
                }}
              >
                <span
                  className={`menu-sw ${ledger.kind === 'personal' ? 'menu-sw-personal' : 'menu-sw-shared'}`}
                  aria-hidden="true"
                />
                <span className="menu-text">
                  <span className="menu-name">{ledger.name}</span>
                  <small className="menu-scope">{ledgerScope(ledger)}</small>
                </span>
                {checked && (
                  <span className="menu-check">
                    <Icon name="check" size={18} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

// NavLink marks descendants active (settings sub-pages keep 設定 current, UI-SPEC §4.4);
// `end` limits 記帳 to the exact root.
const NavLinks: React.FC<{ className: string }> = ({ className }) => (
  <>
    {NAV_ITEMS.map((item) => (
      <NavLink key={item.to} to={item.to} end={item.end} className={className}>
        <Icon name={item.icon} />
        <span>{item.label}</span>
      </NavLink>
    ))}
  </>
);

export const Layout: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [selectedLedgerId, setSelectedLedgerId] = useState<string>(() => {
    try {
      return localStorage.getItem(ACTIVE_LEDGER_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const {
    data: ledgers = [],
    isLoading: isLoadingLedgers,
    error: ledgersErrObj,
  } = useQuery({
    queryKey: ['ledgers', user?.id],
    queryFn: () => fetchLedgers(user!.id),
    enabled: Boolean(user?.id),
  });

  const currentLedger = ledgers.find((l) => l.id === selectedLedgerId) ?? ledgers[0] ?? null;

  // Catch up any due recurring rules once per ledger session (10 min staleTime)
  useQuery({
    queryKey: ['recurring_catchup', currentLedger?.id],
    queryFn: async () => {
      const inserted = await runLedgerRecurringRules(currentLedger!.id);
      if (inserted > 0) {
        void queryClient.invalidateQueries({ queryKey: ['transactions'] });
        void queryClient.invalidateQueries({ queryKey: ['budgets'] });
        void queryClient.invalidateQueries({ queryKey: ['charts'] });
      }
      return inserted;
    },
    enabled: Boolean(currentLedger?.id) && !isOffline,
    staleTime: 600_000,
  });

  const handleSelectLedger = (id: string) => {
    setSelectedLedgerId(id);
    try {
      localStorage.setItem(ACTIVE_LEDGER_STORAGE_KEY, id);
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    if (currentLedger && currentLedger.id !== selectedLedgerId) {
      handleSelectLedger(currentLedger.id);
    }
  }, [currentLedger, selectedLedgerId]);

  // The active ledger's line colour is driven by this attribute (tokens.css layer 3).
  const ledgerKind = currentLedger?.kind ?? 'personal';
  useEffect(() => {
    document.documentElement.dataset.ledger = ledgerKind;
  }, [ledgerKind]);

  const ledgerError = ledgersErrObj instanceof Error ? ledgersErrObj.message : null;

  const outletContext = {
    ledgers,
    currentLedger,
    setLedgerId: handleSelectLedger,
    isLoadingLedgers,
    ledgerError,
    isOffline,
  } satisfies LedgerOutletContext;

  const switcherProps = { ledgers, currentLedger, onSelect: handleSelectLedger };

  return (
    <div className="app">
      <a href="#main-content" className="skip-link visually-hidden">
        跳至主要內容
      </a>

      <aside className="rail" aria-label="側欄">
        <div className="wordmark">個人記帳</div>
        <LedgerSwitcher {...switcherProps} variant="rail" />
        <nav className="rail-nav" aria-label="側欄導覽">
          <NavLinks className="rail-link" />
        </nav>
        <div className="rail-foot">v{__APP_VERSION__}</div>
      </aside>
      <div className="rail-band" aria-hidden="true" />

      <header className="topbar">
        <div className="wordmark">個人記帳</div>
        <LedgerSwitcher {...switcherProps} variant="topbar" />
      </header>
      <div className="band" aria-hidden="true" />

      <main id="main-content" className="main" tabIndex={-1}>
        {isOffline && (
          <div className="offline-banner" role="alert">
            目前處於離線狀態，請連線後再新增或更新資料
          </div>
        )}
        <Suspense fallback={<LoadingFallback />}>
          <Outlet context={outletContext} />
        </Suspense>
      </main>

      <nav className="tabbar" aria-label="底部導覽">
        <NavLinks className="tab" />
      </nav>
    </div>
  );
};

export default Layout;
