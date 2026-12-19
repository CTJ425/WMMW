import React, { Suspense, useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { fetchLedgers, runLedgerRecurringRules } from '../lib/api';
import { useTheme } from '../lib/theme';
import type { Ledger } from '../lib/types';
import { Icon, type IconName } from './Icon';
import type { LedgerOutletContext } from './ledgerContext';

const ACTIVE_LEDGER_STORAGE_KEY = 'active-ledger-id';

const LoadingFallback: React.FC = () => <div className="empty-box">載入中...</div>;

interface NavItemDef {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

const NAV_ITEMS: NavItemDef[] = [
  { to: '/', label: '記帳', icon: 'pen', end: true },
  { to: '/transactions', label: '明細', icon: 'list' },
  { to: '/month', label: '統計', icon: 'month' },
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
        <span className="ledger-btn-name">{currentLedger?.name ?? '載入中...'}</span>
        {currentLedger && currentLedger.kind !== 'personal' && <span className="ledger-tag">共用</span>}
        <Icon name="down" size={14} />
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
                    <Icon name="check" size={16} />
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

interface AccountMenuProps {
  email: string | undefined;
  avatarUrl: string | undefined;
  onSignOut: () => Promise<void>;
}

const AccountMenu: React.FC<AccountMenuProps> = ({ email, avatarUrl, onSignOut }) => {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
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
  }, [open]);

  if (!email) return null;

  const initial = email.slice(0, 1).toUpperCase();
  const handle = email.split('@')[0] ?? email;

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
      setOpen(false);
    }
  };

  return (
    <div className="account-menu" ref={containerRef}>
      <button
        ref={buttonRef}
        type="button"
        className="account-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`帳號：${email}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt=""
            className="account-avatar"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="account-initial" aria-hidden="true">
            {initial}
          </span>
        )}
        <span className="account-handle">{handle}</span>
        <Icon name="down" size={14} />
      </button>

      {open && (
        <div id={menuId} className="menu account-dropdown" role="menu" aria-label="帳號選單">
          <div className="account-info">
            <span className="account-label">已登入帳號</span>
            <span className="account-email">{email}</span>
          </div>
          <div className="menu-sep" aria-hidden="true" />
          <Link
            to="/settings"
            role="menuitem"
            className="menu-item"
            onClick={() => setOpen(false)}
          >
            <Icon name="gear" size={16} />
            <span>設定與白名單</span>
          </Link>
          <button
            type="button"
            role="menuitem"
            className="menu-item menu-item-danger"
            disabled={signingOut}
            onClick={() => void handleLogout()}
          >
            <Icon name="out" size={16} />
            <span>{signingOut ? '登出中...' : '登出'}</span>
          </button>
        </div>
      )}
    </div>
  );
};

const NavLinks: React.FC<{ className: string; iconSize?: number }> = ({
  className,
  iconSize = 18,
}) => (
  <>
    {NAV_ITEMS.map((item) => (
      <NavLink key={item.to} to={item.to} end={item.end} className={className}>
        <Icon name={item.icon} size={iconSize} />
        <span>{item.label}</span>
      </NavLink>
    ))}
  </>
);

export const Layout: React.FC = () => {
  const { user, signOut } = useAuth();
  const { preference, setPreference, systemTheme } = useTheme();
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

  const effectiveTheme = preference === 'auto' ? systemTheme : preference;
  const toggleTheme = () => {
    setPreference(effectiveTheme === 'dark' ? 'light' : 'dark');
  };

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

  const ledgerKind = currentLedger?.kind ?? 'personal';
  useEffect(() => {
    document.documentElement.dataset.ledger = ledgerKind;
  }, [ledgerKind]);

  // iOS pans the document to keep a focused field above the keyboard and may leave
  // it panned after the keyboard closes. The shell is fixed, so nothing should ever
  // be scrolled at the document level: put it back once no field holds focus.
  useEffect(() => {
    const onFocusOut = () => {
      window.setTimeout(() => {
        const el = document.activeElement;
        const editing =
          el instanceof HTMLElement &&
          (el.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName));
        if (!editing && (window.scrollX || window.scrollY)) window.scrollTo(0, 0);
      }, 0);
    };
    document.addEventListener('focusout', onFocusOut);
    return () => document.removeEventListener('focusout', onFocusOut);
  }, []);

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
  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : undefined;

  return (
    <div className="app">
      <a href="#main-content" className="skip-link visually-hidden">
        跳至主要內容
      </a>

      <header className="topbar">
        <div className="topbar-left">
          <div className="wordmark">
            <img src="/icon.svg" alt="" className="brand-mark" width={24} height={24} />
            <span className="wordmark-name">
              <span className="vh">Where My Money Went</span>
              {/* Bold initials spell WMMW; hidden from screen readers, which would split the words. */}
              <span className="wordmark-lines" aria-hidden="true">
                <span>
                  <b>W</b>here <b>M</b>y
                </span>
                <span>
                  <b>M</b>oney <b>W</b>ent
                </span>
              </span>
            </span>
          </div>
          <nav className="topbar-nav" aria-label="側欄導覽">
            <NavLinks className="topbar-link" iconSize={16} />
          </nav>
        </div>

        <div className="topbar-right">
          <LedgerSwitcher {...switcherProps} variant="topbar" />
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={effectiveTheme === 'dark' ? '切換為淺色外觀' : '切換為深色外觀'}
            title={effectiveTheme === 'dark' ? '切換為淺色外觀' : '切換為深色外觀'}
          >
            <Icon name={effectiveTheme === 'dark' ? 'sun' : 'moon'} size={17} />
          </button>
          <AccountMenu email={user?.email} avatarUrl={avatarUrl} onSignOut={signOut} />
          <span className="topbar-ver">v{__APP_VERSION__}</span>
        </div>
      </header>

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
        <NavLinks className="tab" iconSize={19} />
      </nav>
    </div>
  );
};

export default Layout;
