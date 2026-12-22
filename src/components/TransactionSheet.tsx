import React, { useEffect, useId, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from './Icon';
import { deleteTransaction, fetchCategories, fetchTags, updateTransaction } from '../lib/api';
import { isNetworkError } from '../lib/errors';
import { formatAmount, getGroupCssVar } from '../lib/format';
import { selectableTags } from '../lib/tags';
import type { CategoryWithGroup, Ledger, TransactionWithDetails } from '../lib/types';

// Edit sheet (docs/UI-SPEC.md §10): bottom sheet on phones, centred dialog on desktop.
// Mount it only while editing; it opens itself as a native modal dialog.

export interface TransactionSheetProps {
  transaction: TransactionWithDetails;
  ledgers: Ledger[];
  onClose: () => void;
}

const MAX_DIGITS = 9;

function errorText(err: unknown, fallback: string) {
  if (isNetworkError(err)) return '伺服器暫時無法連線，修改內容已保留';
  return err instanceof Error ? err.message : fallback;
}

export const TransactionSheet: React.FC<TransactionSheetProps> = ({
  transaction,
  ledgers,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const queryClient = useQueryClient();
  const titleId = useId();
  const fieldId = useId();

  const [ledgerId, setLedgerId] = useState(transaction.ledger_id);
  const [categoryId, setCategoryId] = useState(transaction.category_id);
  const [digits, setDigits] = useState(String(transaction.amount));
  const [occurredOn, setOccurredOn] = useState(transaction.occurred_on);
  const [note, setNote] = useState(transaction.note ?? '');
  const [tagId, setTagId] = useState(transaction.tag_id ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories', ledgerId],
    queryFn: () => fetchCategories(ledgerId),
  });

  const { data: tags = [] } = useQuery({
    queryKey: ['tags', ledgerId],
    queryFn: () => fetchTags(ledgerId),
  });
  const tagOptions = selectableTags(tags, tagId);

  // Active categories, plus the current one even if archived so the select can show it.
  const options = categories.filter(
    (c) => (!c.archived_at && !c.group.archived_at) || c.id === categoryId,
  );
  const byKind = (kind: CategoryWithGroup['group']['kind']) =>
    options.filter((c) => c.group.kind === kind);
  const selected = options.find((c) => c.id === categoryId);
  const chipColor = selected ? selected.group.color : transaction.group_color;

  const invalidateMoney = () => {
    void queryClient.invalidateQueries({ queryKey: ['transactions'] });
    void queryClient.invalidateQueries({ queryKey: ['budgets'] });
    void queryClient.invalidateQueries({ queryKey: ['charts'] });
  };

  const amount = Number(digits);

  const updateMut = useMutation({
    mutationFn: () =>
      updateTransaction(transaction.id, {
        ledger_id: ledgerId,
        category_id: categoryId,
        amount,
        occurred_on: occurredOn,
        note,
        tag_id: tagId || null,
      }),
    onSuccess: () => {
      invalidateMoney();
      onClose();
    },
    onError: (err) => setErrorMsg(errorText(err, '儲存失敗')),
  });

  const deleteMut = useMutation({
    mutationFn: () => deleteTransaction(transaction.id),
    onSuccess: () => {
      invalidateMoney();
      onClose();
    },
    onError: (err) => setErrorMsg(errorText(err, '刪除失敗')),
  });

  const busy = updateMut.isPending || deleteMut.isPending;
  const canSave = !busy && amount > 0 && Boolean(selected) && Boolean(occurredOn);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setErrorMsg(null);
    updateMut.mutate();
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setErrorMsg(null);
    deleteMut.mutate();
  };

  const optionLabel = (c: CategoryWithGroup) =>
    `${c.group.name} · ${c.name}${c.archived_at || c.group.archived_at ? '（已封存）' : ''}`;

  return (
    <dialog
      ref={dialogRef}
      className="sheet"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // A click on the backdrop targets the dialog itself; content sits in .sheet-inner.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="sheet-inner" onSubmit={handleSubmit}>
        <div className="grab" aria-hidden="true" />
        <div className="sheet-head">
          <h2 id={titleId}>
            <span
              className="chip"
              style={{ background: getGroupCssVar(chipColor) }}
              aria-hidden="true"
            />
            編輯交易
          </h2>
          <button type="button" className="icon-btn" aria-label="關閉" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>

        <div className="sheet-form">
          <label className="sheet-label" htmlFor={`${fieldId}-amount`}>
            金額
            <span className="field">
              <span aria-hidden="true">NT$</span>
              <input
                id={`${fieldId}-amount`}
                className="num"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                aria-label="金額（NT$）"
                value={digits ? formatAmount(Number(digits)) : ''}
                onChange={(e) => setDigits(e.target.value.replace(/\D/g, '').slice(0, MAX_DIGITS))}
              />
            </span>
          </label>

          {ledgers.length > 1 && (
            <label className="sheet-label">
              帳本
              <span className="field">
                <select
                  value={ledgerId}
                  onChange={(e) => {
                    setLedgerId(e.target.value);
                    setCategoryId('');
                    setTagId('');
                  }}
                >
                  {ledgers.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}（{l.kind === 'personal' ? '個人' : '共用'}）
                    </option>
                  ))}
                </select>
              </span>
            </label>
          )}

          <label className="sheet-label">
            分類
            <span className="field">
              <select value={selected ? categoryId : ''} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="" disabled>
                  選擇分類
                </option>
                {(
                  [
                    ['expense', '支出'],
                    ['income', '收入'],
                  ] as const
                ).map(([kind, label]) => {
                  const list = byKind(kind);
                  if (list.length === 0) return null;
                  return (
                    <optgroup key={kind} label={label}>
                      {list.map((c) => (
                        <option key={c.id} value={c.id}>
                          {optionLabel(c)}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </span>
          </label>

          <label className="sheet-label">
            日期
            <span className="field">
              <Icon name="cal" size={18} />
              <input
                type="date"
                required
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
              />
            </span>
          </label>

          <label className="sheet-label">
            備註
            <span className="field">
              <input
                type="text"
                maxLength={200}
                placeholder="備註（選填）"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </span>
          </label>

          {tagOptions.length > 0 && (
            <label className="sheet-label">
              標籤
              <span className="field">
                <select value={tagId} onChange={(e) => setTagId(e.target.value)}>
                  <option value="">無標籤</option>
                  {tagOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.archived_at ? '（已封存）' : ''}
                    </option>
                  ))}
                </select>
              </span>
            </label>
          )}
        </div>

        {errorMsg && (
          <p className="sheet-error" role="alert">
            {errorMsg}
          </p>
        )}

        <div className="sheet-acts">
          <button
            type="button"
            className={`btn danger${confirmDelete ? ' confirm' : ''}`}
            disabled={busy}
            onClick={handleDelete}
          >
            {confirmDelete ? '確定刪除？' : '刪除'}
          </button>
          <button type="submit" className="btn primary" disabled={!canSave}>
            儲存變更
          </button>
        </div>
      </form>
    </dialog>
  );
};

export default TransactionSheet;
