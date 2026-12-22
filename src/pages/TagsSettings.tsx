import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { useLedger } from '../components/ledgerContext';
import { createTag, deleteTag, fetchTags, fetchTagSummary, updateTag } from '../lib/api';
import { loadErrorText } from '../lib/errors';
import { formatAmount } from '../lib/format';
import { tagDatesText } from '../lib/tags';
import type { Tag } from '../lib/types';

type TagFields = Pick<Tag, 'name' | 'start_on' | 'end_on'>;

const TagForm: React.FC<{
  title: string;
  initial?: Tag;
  busy: boolean;
  submitLabel: string;
  onSubmit: (fields: TagFields) => void;
  onCancel?: () => void;
}> = ({ title, initial, busy, submitLabel, onSubmit, onCancel }) => {
  const [name, setName] = useState(initial?.name ?? '');
  const [startOn, setStartOn] = useState(initial?.start_on ?? '');
  const [endOn, setEndOn] = useState(initial?.end_on ?? '');

  const dateError =
    Boolean(startOn) !== Boolean(endOn)
      ? '開始和結束日期要一起填，或都留空'
      : startOn && endOn < startOn
        ? '結束日期不可早於開始日期'
        : null;

  return (
    <form
      className="add-block"
      aria-label={title}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ name: name.trim(), start_on: startOn || null, end_on: endOn || null });
      }}
    >
      <h2 className="sec">{title}</h2>
      <div className="add-grid">
        <label className="field-stack">
          名稱
          <span className="field">
            <input
              type="text"
              maxLength={30}
              placeholder="例如：東京旅行"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </span>
        </label>
        <label className="field-stack">
          開始日期（選填）
          <span className="field">
            <input type="date" value={startOn} onChange={(e) => setStartOn(e.target.value)} />
          </span>
        </label>
        <label className="field-stack">
          結束日期（選填）
          <span className="field">
            <input type="date" value={endOn} onChange={(e) => setEndOn(e.target.value)} />
          </span>
        </label>
      </div>
      {dateError && <p className="form-error">{dateError}</p>}
      <div className="inline-bar">
        <button type="submit" className="btn primary" disabled={busy || !name.trim() || Boolean(dateError)}>
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            取消
          </button>
        )}
      </div>
    </form>
  );
};

export const TagsSettings: React.FC = () => {
  const { currentLedger } = useLedger();
  const queryClient = useQueryClient();
  const ledgerId = currentLedger?.id ?? '';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const tagsQuery = useQuery({
    queryKey: ['tags', ledgerId],
    queryFn: () => fetchTags(ledgerId),
    enabled: Boolean(ledgerId),
  });
  const totalsQuery = useQuery({
    queryKey: ['charts', 'tags', ledgerId, 'all'],
    queryFn: () => fetchTagSummary(ledgerId),
    enabled: Boolean(ledgerId),
  });

  const tags = tagsQuery.data ?? [];
  const totals = new Map((totalsQuery.data ?? []).map((t) => [t.tag_id, t]));

  const onSuccess = () => {
    setErrorMsg(null);
    void queryClient.invalidateQueries({ queryKey: ['tags'] });
    void queryClient.invalidateQueries({ queryKey: ['transactions'] });
    void queryClient.invalidateQueries({ queryKey: ['charts'] });
  };
  const onError = (err: unknown) => setErrorMsg(loadErrorText(err, '標籤'));

  const createMut = useMutation({
    mutationFn: (fields: TagFields) => createTag({ ledger_id: ledgerId, ...fields }),
    onSuccess: () => {
      onSuccess();
      setFormKey((k) => k + 1);
    },
    onError,
  });
  const updateMut = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Parameters<typeof updateTag>[1] }) =>
      updateTag(id, patch),
    onSuccess: () => {
      onSuccess();
      setEditingId(null);
    },
    onError,
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteTag(id),
    onSuccess: () => {
      onSuccess();
      setDeletingId(null);
    },
    onError,
  });

  const loadErr = tagsQuery.error ?? totalsQuery.error;
  const alertText = errorMsg ?? (loadErr ? loadErrorText(loadErr, '標籤') : null);

  return (
    <div className="page">
      <div className="page-head">
        <div className="sub-head">
          <Link to="/settings" className="icon-btn" aria-label="返回設定">
            <Icon name="left" />
          </Link>
          <h1 className="title">標籤</h1>
        </div>
      </div>

      <p className="sub-note">
        標籤把一趟旅行或一個專案的花費另外加總；交易仍照常計入每日、每週、每月支出和預算。設定日期後，期間內的支出會自動帶入標籤。
      </p>

      {alertText && (
        <p className="page-error" role="alert">
          {alertText}
        </p>
      )}

      <section className="panel">
        {tagsQuery.isLoading ? (
          <div className="empty-box">載入中...</div>
        ) : tags.length === 0 ? (
          <div className="empty-box">尚未建立標籤</div>
        ) : (
          tags.map((tag) => {
            const count = totals.get(tag.id)?.tx_count ?? 0;
            if (editingId === tag.id) {
              return (
                <TagForm
                  key={tag.id}
                  title={`編輯「${tag.name}」`}
                  initial={tag}
                  busy={updateMut.isPending}
                  submitLabel="儲存"
                  onSubmit={(fields) => updateMut.mutate({ id: tag.id, patch: fields })}
                  onCancel={() => setEditingId(null)}
                />
              );
            }
            return (
              <div key={tag.id} role="group" aria-label={tag.name} className="grp tag-item">
                <div className="sub-row">
                  <div className="sub-row-main">
                    <div className="sub-row-text">
                      <span className="sub-row-title">
                        <Link to={`/month/tags/${tag.id}`} className="tag-link">
                          {tag.name}
                        </Link>
                        {tag.archived_at && <span className="sub-tag">已封存</span>}
                      </span>
                      <span className="sub-row-meta num">
                        {[tagDatesText(tag), totalsQuery.data && `${count} 筆`].filter(Boolean).join(' · ')}
                      </span>
                    </div>
                  </div>
                  <div className="sub-row-acts">
                    <span className="sub-amt num">
                      {totalsQuery.data ? formatAmount(totals.get(tag.id)?.expense_total ?? 0) : '—'}
                    </span>
                    <button type="button" className="btn btn-sm" onClick={() => setEditingId(tag.id)}>
                      編輯
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={updateMut.isPending}
                      onClick={() =>
                        updateMut.mutate({
                          id: tag.id,
                          patch: { archived_at: tag.archived_at ? null : new Date().toISOString() },
                        })
                      }
                    >
                      {tag.archived_at ? '取消封存' : '封存'}
                    </button>
                    <button type="button" className="btn btn-sm danger" onClick={() => setDeletingId(tag.id)}>
                      刪除
                    </button>
                  </div>
                </div>
                {deletingId === tag.id && (
                  <div className="inline-bar danger-bar">
                    <span className="danger-msg">刪除標籤？交易會保留，只移除標記。</span>
                    <button
                      type="button"
                      className="btn btn-sm danger"
                      disabled={deleteMut.isPending}
                      onClick={() => deleteMut.mutate(tag.id)}
                    >
                      確定刪除
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => setDeletingId(null)}>
                      取消
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}

        <TagForm
          key={`new-${formKey}`}
          title="新增標籤"
          busy={createMut.isPending || !ledgerId}
          submitLabel="新增標籤"
          onSubmit={(fields) => createMut.mutate(fields)}
        />
      </section>
    </div>
  );
};

export default TagsSettings;
