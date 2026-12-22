import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { Icon, type IconName } from '../components/Icon';
import { useLedger } from '../components/ledgerContext';
import {
  checkIsAdmin,
  fetchAllLedgerTransactions,
  fetchAllowedEmails,
  fetchCategoryGroups,
  fetchEffectiveBudgets,
  fetchRecurringRules,
  fetchTags,
} from '../lib/api';
import { buildTransactionsCsv, downloadCsvFile } from '../lib/csv';
import { loadErrorText } from '../lib/errors';
import { getMonthStartStr, toLocalDateStr } from '../lib/format';
import { useTheme, type ThemePreference } from '../lib/theme';

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'auto', label: '自動' },
  { value: 'light', label: '淺色' },
  { value: 'dark', label: '深色' },
];

const THEME_LABEL: Record<ThemePreference, string> = {
  auto: '自動',
  light: '淺色',
  dark: '深色',
};

interface NavRowProps {
  icon: IconName;
  label: string;
  sub?: string;
  val?: string;
  to: string;
}

const NavRow: React.FC<NavRowProps> = ({ icon, label, sub, val, to }) => (
  <Link to={to} className="set-row">
    <span className="ico">
      <Icon name={icon} size={18} />
    </span>
    <span className="lbl">
      {label}
      {sub && <small>{sub}</small>}
    </span>
    {val && <span className="val num">{val}</span>}
    <Icon name="right" size={18} />
  </Link>
);

export const Settings: React.FC = () => {
  const { user, signOut } = useAuth();
  const { ledgers, currentLedger, isOffline } = useLedger();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [themeOpen, setThemeOpen] = useState(false);
  const { preference, setPreference, systemTheme } = useTheme();

  const ledgerId = currentLedger?.id ?? '';
  const now = new Date();
  const monthStart = getMonthStartStr(now.getFullYear(), now.getMonth());

  const { data: isAdmin = false } = useQuery({
    queryKey: ['is_admin', user?.id],
    queryFn: checkIsAdmin,
    enabled: Boolean(user?.id),
  });

  const { data: groups } = useQuery({
    queryKey: ['category_groups', ledgerId],
    queryFn: () => fetchCategoryGroups(ledgerId),
    enabled: Boolean(ledgerId),
  });

  const { data: budgets } = useQuery({
    queryKey: ['budgets', ledgerId, monthStart],
    queryFn: () => fetchEffectiveBudgets(ledgerId, monthStart),
    enabled: Boolean(ledgerId),
  });

  const { data: rules } = useQuery({
    queryKey: ['recurring_rules', ledgerId],
    queryFn: () => fetchRecurringRules(ledgerId),
    enabled: Boolean(ledgerId),
  });

  const { data: tags } = useQuery({
    queryKey: ['tags', ledgerId],
    queryFn: () => fetchTags(ledgerId),
    enabled: Boolean(ledgerId),
  });

  const { data: allowedEmails } = useQuery({
    queryKey: ['allowed_emails'],
    queryFn: fetchAllowedEmails,
    enabled: isAdmin,
  });

  const activeGroupCount = groups ? groups.filter((g) => !g.archived_at).length : null;

  const handleExportCsv = async () => {
    if (!currentLedger) return;
    try {
      setExporting(true);
      setExportMsg(null);
      setErrorMsg(null);
      const rows = await fetchAllLedgerTransactions(currentLedger.id);
      const csv = buildTransactionsCsv(rows);
      const safeName = currentLedger.name.replace(/[/\\?%*:|"<>]/g, '_');
      downloadCsvFile(`${safeName}-${toLocalDateStr(new Date())}.csv`, csv);
      setExportMsg(`已匯出「${currentLedger.name}」共 ${rows.length} 筆交易。`);
    } catch (err) {
      setErrorMsg(loadErrorText(err, '匯出 CSV'));
    } finally {
      setExporting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      setSigningOut(true);
      setErrorMsg(null);
      await signOut();
      navigate('/login', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '登出失敗');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="title">設定</h1>
      </div>

      {errorMsg && (
        <p className="page-error" role="alert">
          {errorMsg}
        </p>
      )}

      {exportMsg && (
        <p className="set-status" role="status">
          {exportMsg}
        </p>
      )}

      <section className="set-group">
        <h2>目前帳本：{currentLedger?.name ?? '載入中...'}</h2>
        <div className="panel">
          <NavRow
            icon="list"
            label="分類"
            sub="群組與分類、顏色、封存"
            val={activeGroupCount !== null ? `${activeGroupCount} 個群組` : undefined}
            to="/settings/categories"
          />
          <NavRow
            icon="tag"
            label="標籤"
            sub="旅行、專案的花費合計"
            val={tags ? `${tags.filter((t) => !t.archived_at).length} 個` : undefined}
            to="/settings/tags"
          />
          <NavRow
            icon="target"
            label="預算"
            sub="整本帳、群組或分類的每月預算"
            val={budgets ? `${budgets.length} 項` : undefined}
            to="/settings/budgets"
          />
          <NavRow
            icon="repeat"
            label="週期性項目"
            sub="自動產生的固定收支"
            val={rules ? `${rules.length} 項` : undefined}
            to="/settings/recurring"
          />
        </div>
      </section>

      <section className="set-group">
        <h2>帳本與成員</h2>
        <div className="panel">
          <NavRow
            icon="book"
            label="帳本管理"
            sub="建立共用帳本、邀請成員"
            val={`${ledgers.length} 本`}
            to="/settings/ledgers"
          />
          {isAdmin && (
            <NavRow
              icon="users"
              label="白名單"
              sub="可登入的 Google 帳號（管理員）"
              val={allowedEmails ? `${allowedEmails.length} / 5` : undefined}
              to="/settings/whitelist"
            />
          )}
        </div>
      </section>

      <section className="set-group">
        <h2>其他</h2>
        <div className="panel">
          <button
            type="button"
            className="set-row"
            onClick={handleExportCsv}
            disabled={!currentLedger || exporting || isOffline}
          >
            <span className="ico">
              <Icon name="file" size={18} />
            </span>
            <span className="lbl">
              {exporting ? '匯出中...' : '匯出 CSV'}
              <small>下載目前帳本的交易</small>
            </span>
            <Icon name="right" size={18} />
          </button>

          <button
            type="button"
            className="set-row"
            aria-expanded={themeOpen}
            onClick={() => setThemeOpen((open) => !open)}
          >
            <span className="ico">
              <Icon name="sun" size={18} />
            </span>
            <span className="lbl">外觀</span>
            <span className="val">{THEME_LABEL[preference]}</span>
            <Icon name={themeOpen ? 'down' : 'right'} size={18} />
          </button>

          {themeOpen && (
            <div className="set-theme-expand">
              <div className="seg" role="group" aria-label="切換外觀主題">
                {THEME_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={preference === opt.value}
                    onClick={() => setPreference(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {preference === 'auto' && (
                <span className="set-theme-hint">
                  目前系統為{systemTheme === 'dark' ? '深色' : '淺色'}
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            className="set-row"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            <span className="ico">
              <Icon name="out" size={18} />
            </span>
            <span className="lbl">
              {signingOut ? '登出中...' : '登出'}
              {user?.email && <small>{user.email}</small>}
            </span>
            <Icon name="right" size={18} />
          </button>
        </div>
      </section>

      <p className="set-foot">版本 v{__APP_VERSION__}</p>
    </div>
  );
};

export default Settings;
