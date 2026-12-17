import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { Icon } from '../components/Icon';
import { useLedger } from '../components/ledgerContext';
import {
  createRecurringRule,
  deleteRecurringRule,
  fetchCategories,
  fetchRecurringRules,
  runLedgerRecurringRules,
  updateRecurringRule,
} from '../lib/api';
import { loadErrorText } from '../lib/errors';
import { formatAmount, getGroupCssVar, toLocalDateStr } from '../lib/format';
import type { EntryKind, RecurringFrequency, RecurringRule } from '../lib/types';

const FREQ_LABEL: Record<RecurringFrequency, string> = {
  weekly: '每週',
  monthly: '每月',
  yearly: '每年',
};

export const RecurringSettings: React.FC = () => {
  const { user } = useAuth();
  const { currentLedger } = useLedger();
  const queryClient = useQueryClient();

  const ledgerId = currentLedger?.id ?? '';
  const todayStr = toLocalDateStr(new Date());

  const [kind, setKind] = useState<EntryKind>('expense');
  const [categoryId, setCategoryId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [startOn, setStartOn] = useState(todayStr);
  const [endOn, setEndOn] = useState('');
  const [note, setNote] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: categories = [], error: catsError } = useQuery({
    queryKey: ['categories', ledgerId],
    queryFn: () => fetchCategories(ledgerId),
    enabled: Boolean(ledgerId),
  });

  const {
    data: rules = [],
    isLoading,
    error: rulesError,
  } = useQuery({
    queryKey: ['recurring_rules', ledgerId],
    queryFn: () => fetchRecurringRules(ledgerId),
    enabled: Boolean(ledgerId),
  });

  const activeCategories = useMemo(
    () =>
      categories.filter(
        (c) => c.group.kind === kind && !c.archived_at && !c.group.archived_at,
      ),
    [categories, kind],
  );

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const effectiveCatId = activeCategories.some((c) => c.id === categoryId)
    ? categoryId
    : activeCategories[0]?.id ?? '';

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['recurring_rules', ledgerId] });
    void queryClient.invalidateQueries({ queryKey: ['transactions'] });
    void queryClient.invalidateQueries({ queryKey: ['budgets'] });
    void queryClient.invalidateQueries({ queryKey: ['charts'] });
  };

  const createMut = useMutation({
    mutationFn: async () => {
      if (!ledgerId || !user) throw new Error('尚未登入或選擇帳本');
      const amount = Number(amountStr);
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new Error('請輸入大於 0 的整數金額');
      }
      if (!effectiveCatId) {
        throw new Error('請選擇分類');
      }
      if (endOn && endOn < startOn) {
        throw new Error('結束日期不可早於開始日期');
      }
      await createRecurringRule({
        ledger_id: ledgerId,
        category_id: effectiveCatId,
        amount,
        note: note || null,
        frequency,
        start_on: startOn,
        end_on: endOn || null,
        next_run_on: startOn,
        created_by: user.id,
      });
      if (startOn <= todayStr) {
        await runLedgerRecurringRules(ledgerId);
      }
    },
    onSuccess: () => {
      setAmountStr('');
      setNote('');
      setEndOn('');
      setErrorMsg(null);
      setStatusMsg('已新增週期性項目。');
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '新增失敗'),
  });

  const toggleActiveMut = useMutation({
    mutationFn: (rule: RecurringRule) =>
      updateRecurringRule(rule.id, { active: !rule.active }),
    onSuccess: () => {
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '更新失敗'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteRecurringRule(id),
    onSuccess: () => {
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '刪除失敗'),
  });

  const runDueMut = useMutation({
    mutationFn: () => runLedgerRecurringRules(ledgerId),
    onSuccess: (count) => {
      setErrorMsg(null);
      setStatusMsg(
        count > 0 ? `已補齊並產生 ${count} 筆到期交易。` : '目前沒有到期的週期性項目。',
      );
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '執行失敗'),
  });

  const loadErr = rulesError ?? catsError;
  const alertText = errorMsg ?? (loadErr ? loadErrorText(loadErr, '週期性項目') : null);

  return (
    <div className="page">
      <div className="page-head">
        <div className="sub-head">
          <Link to="/settings" className="icon-btn" aria-label="返回設定">
            <Icon name="left" />
          </Link>
          <h1 className="title">週期性項目</h1>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => runDueMut.mutate()}
          disabled={!ledgerId || runDueMut.isPending}
        >
          {runDueMut.isPending ? '檢查中...' : '立即補齊'}
        </button>
      </div>

      <p className="sub-note">
        到期規則會由排程自動產生交易；編輯或停用只影響未來尚未產生的期數。
      </p>

      {statusMsg && (
        <p className="set-status" role="status">
          {statusMsg}
        </p>
      )}

      {alertText && (
        <p className="page-error" role="alert">
          {alertText}
        </p>
      )}

      <section className="panel">
        {isLoading ? (
          <div className="empty-box">載入中...</div>
        ) : rules.length === 0 ? (
          <div className="empty-box">尚未建立週期性規則</div>
        ) : (
          rules.map((rule) => {
            const cat = catMap.get(rule.category_id);
            const isIncome = cat?.group.kind === 'income';
            const color = cat ? getGroupCssVar(cat.group.color) : 'var(--g8)';

            return (
              <div key={rule.id} className="sub-row">
                <div className="sub-row-main">
                  <span className="chip" style={{ background: color }} aria-hidden="true" />
                  <div className="sub-row-text">
                    <span className="sub-row-title">
                      <span>{cat?.name ?? '未分類'}</span>
                      <span className="sub-tag">{FREQ_LABEL[rule.frequency]}</span>
                      {!rule.active && <span className="sub-tag">已暫停</span>}
                    </span>
                    <span className="sub-row-meta num">
                      {[
                        rule.note,
                        `下次執行：${rule.next_run_on}`,
                        rule.end_on ? `結束：${rule.end_on}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                </div>

                <div className="sub-row-acts">
                  <span className={`sub-amt num ${isIncome ? 'inc' : ''}`}>
                    {isIncome ? '+' : ''}
                    {formatAmount(rule.amount)}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={toggleActiveMut.isPending}
                    onClick={() => toggleActiveMut.mutate(rule)}
                  >
                    {rule.active ? '暫停' : '啟用'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm danger"
                    disabled={deleteMut.isPending}
                    onClick={() => deleteMut.mutate(rule.id)}
                  >
                    刪除
                  </button>
                </div>
              </div>
            );
          })
        )}

        <form
          className="add-block"
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
        >
          <div className="add-block-head">
            <h2 className="sec">新增週期性規則</h2>
            <div className="seg" role="group" aria-label="收支類型">
              <button
                type="button"
                aria-pressed={kind === 'expense'}
                onClick={() => setKind('expense')}
              >
                支出
              </button>
              <button
                type="button"
                data-kind="income"
                aria-pressed={kind === 'income'}
                onClick={() => setKind('income')}
              >
                收入
              </button>
            </div>
          </div>

          <div className="add-grid">
            <label className="field-stack">
              分類
              <span className="field">
                <select
                  aria-label="分類"
                  value={effectiveCatId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  {activeCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.group.name} · {c.name}
                    </option>
                  ))}
                </select>
              </span>
            </label>

            <label className="field-stack">
              金額（NT$）
              <span className="field">
                <span>NT$</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className="num"
                  aria-label="金額（NT$）"
                  placeholder="0"
                  value={amountStr}
                  onChange={(e) =>
                    setAmountStr(e.target.value.replace(/[^0-9]/g, '').slice(0, 9))
                  }
                />
              </span>
            </label>

            <label className="field-stack">
              頻率
              <span className="field">
                <select
                  aria-label="頻率"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                >
                  <option value="weekly">每週</option>
                  <option value="monthly">每月</option>
                  <option value="yearly">每年</option>
                </select>
              </span>
            </label>

            <label className="field-stack">
              開始日期
              <span className="field">
                <input
                  type="date"
                  aria-label="開始日期"
                  value={startOn}
                  onChange={(e) => setStartOn(e.target.value)}
                  required
                />
              </span>
            </label>

            <label className="field-stack">
              結束日期（選填）
              <span className="field">
                <input
                  type="date"
                  aria-label="結束日期（選填）"
                  value={endOn}
                  onChange={(e) => setEndOn(e.target.value)}
                />
              </span>
            </label>

            <label className="field-stack">
              備註（選填）
              <span className="field">
                <input
                  type="text"
                  aria-label="備註（選填）"
                  maxLength={200}
                  placeholder="例如：房租、月薪"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </span>
            </label>
          </div>

          <button
            type="submit"
            className="btn primary"
            disabled={
              createMut.isPending ||
              !effectiveCatId ||
              !amountStr ||
              Number(amountStr) <= 0
            }
          >
            {createMut.isPending ? '建立中...' : '新增週期性項目'}
          </button>
        </form>
      </section>
    </div>
  );
};

export default RecurringSettings;
