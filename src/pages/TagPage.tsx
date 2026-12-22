import React, { useId, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { useLedger } from '../components/ledgerContext';
import { RouteList } from '../components/RouteList';
import { TransactionSheet } from '../components/TransactionSheet';
import { fetchTags, fetchTagTransactions } from '../lib/api';
import { loadErrorText } from '../lib/errors';
import { formatAmount, formatShare, toLocalDateStr } from '../lib/format';
import { groupFromTransactions } from '../lib/groupSpend';
import { tagDatesText } from '../lib/tags';
import { sumTotals } from '../lib/totals';
import type { TransactionWithDetails } from '../lib/types';

// One tag's own statement: everything it cost, whatever the month.

export const TagPage: React.FC = () => {
  const { tagId = '' } = useParams();
  const { ledgers, currentLedger } = useLedger();
  const ledgerId = currentLedger?.id;
  const spendHeadingId = useId();
  const listHeadingId = useId();
  const [editingTx, setEditingTx] = useState<TransactionWithDetails | null>(null);

  const tagsQuery = useQuery({
    queryKey: ['tags', ledgerId],
    queryFn: () => fetchTags(ledgerId!),
    enabled: Boolean(ledgerId),
  });
  const tag = tagsQuery.data?.find((t) => t.id === tagId);

  const txQuery = useQuery({
    queryKey: ['transactions', ledgerId, 'tag', tagId],
    queryFn: () => fetchTagTransactions(ledgerId!, tagId),
    enabled: Boolean(ledgerId && tag),
  });

  const transactions = useMemo(() => txQuery.data ?? [], [txQuery.data]);
  const totals = useMemo(() => sumTotals(transactions), [transactions]);
  const groups = useMemo(() => groupFromTransactions(transactions), [transactions]);
  const error = tagsQuery.error ?? txQuery.error;

  return (
    <div className="page">
      <div className="page-head">
        <div className="sub-head">
          <Link to="/month" className="icon-btn" aria-label="返回統計">
            <Icon name="left" />
          </Link>
          <h1 className="title">{tag?.name ?? '標籤'}</h1>
        </div>
        <Link to="/settings/tags" className="btn btn-sm">
          管理標籤
        </Link>
      </div>

      {error && (
        <p className="page-error" role="alert">
          {loadErrorText(error, '標籤')}
        </p>
      )}

      {tagsQuery.data && !tag ? (
        <div className="empty-box">「{currentLedger?.name}」沒有這個標籤</div>
      ) : !txQuery.data ? (
        !error && <div className="empty-box">載入中...</div>
      ) : (
        <>
          <section className="stmt-totals" aria-label="標籤合計">
            <div className="stmt-totals-lead">
              <span className="stmt-totals-label">支出合計</span>
              <b className="stmt-totals-hero num">{formatAmount(totals.expense)}</b>
              <span className="stmt-totals-note num">{['所有月份合計', tag && tagDatesText(tag)].filter(Boolean).join('・')}</span>
            </div>
            <div>
              <span className="stmt-totals-label">收入</span>
              <b className="stmt-totals-fig num">{formatAmount(totals.income)}</b>
            </div>
            <div>
              <span className="stmt-totals-label">筆數</span>
              <b className="stmt-totals-fig num">{transactions.length}</b>
            </div>
          </section>

          {groups.length > 0 && (
            <section className="panel" aria-labelledby={spendHeadingId}>
              <div className="panel-head">
                <h2 className="sec" id={spendHeadingId}>
                  花在哪些分類
                </h2>
              </div>
              <table className="ledger">
                <thead>
                  <tr>
                    <th scope="col">分類</th>
                    <th scope="col">金額</th>
                    <th scope="col">佔支出</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => (
                    <React.Fragment key={g.id}>
                      <tr className="is-group">
                        <td>{g.name}</td>
                        <td className="num">{formatAmount(g.amount)}</td>
                        <td className="num">{formatShare(g.amount, totals.expense)}</td>
                      </tr>
                      {g.categories.map((c) => (
                        <tr key={c.id} className="is-cat">
                          <td>{c.name}</td>
                          <td className="num">{formatAmount(c.amount)}</td>
                          <td className="num">{formatShare(c.amount, totals.expense)}</td>
                        </tr>
                      ))}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <section className="panel" aria-labelledby={listHeadingId}>
            <div className="panel-head">
              <h2 className="sec" id={listHeadingId}>
                每日明細
              </h2>
            </div>
            <RouteList
              transactions={transactions}
              today={toLocalDateStr(new Date())}
              onSelect={setEditingTx}
              showCreator={currentLedger?.kind === 'shared'}
              emptyText="還沒有交易使用這個標籤"
            />
          </section>
        </>
      )}

      {editingTx && (
        <TransactionSheet
          transaction={editingTx}
          ledgers={ledgers}
          onClose={() => setEditingTx(null)}
        />
      )}
    </div>
  );
};

export default TagPage;
