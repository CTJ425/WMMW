import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { Icon } from '../components/Icon';
import {
  addAllowedEmail,
  checkIsAdmin,
  fetchAllowedEmails,
  removeAllowedEmail,
} from '../lib/api';
import { loadErrorText } from '../lib/errors';

export const WhitelistSettings: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [newEmail, setNewEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: isAdmin = false, isLoading: loadingAdmin } = useQuery({
    queryKey: ['is_admin', user?.id],
    queryFn: checkIsAdmin,
    enabled: Boolean(user?.id),
  });

  const {
    data: emails = [],
    isLoading: loadingEmails,
    error: emailsError,
  } = useQuery({
    queryKey: ['allowed_emails'],
    queryFn: fetchAllowedEmails,
    enabled: isAdmin,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['allowed_emails'] });
  };

  const addMut = useMutation({
    mutationFn: async () => {
      if (!user) return;
      const normalized = newEmail.trim().toLowerCase();
      if (!normalized || !normalized.includes('@')) {
        throw new Error('請輸入有效的 Google Email');
      }
      await addAllowedEmail(normalized, user.id);
    },
    onSuccess: () => {
      setNewEmail('');
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '新增失敗'),
  });

  const removeMut = useMutation({
    mutationFn: (email: string) => removeAllowedEmail(email),
    onSuccess: () => {
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '移除失敗'),
  });

  const selfEmail = (user?.email ?? '').toLowerCase();
  const alertText = errorMsg ?? (emailsError ? loadErrorText(emailsError, '白名單') : null);

  return (
    <div className="page">
      <div className="page-head">
        <div className="sub-head">
          <Link to="/settings" className="icon-btn" aria-label="返回設定">
            <Icon name="left" />
          </Link>
          <h1 className="title">白名單</h1>
        </div>
        {isAdmin && <span className="grp-count num">{emails.length} / 5</span>}
      </div>

      {loadingAdmin ? (
        <section className="panel">
          <div className="empty-box">驗證權限中...</div>
        </section>
      ) : !isAdmin ? (
        <section className="panel">
          <div className="empty-box">僅管理員可查看與管理登入白名單。</div>
        </section>
      ) : (
        <>
          {alertText && (
            <p className="page-error" role="alert">
              {alertText}
            </p>
          )}

          <section className="panel">
            {loadingEmails ? (
              <div className="empty-box">載入中...</div>
            ) : emails.length === 0 ? (
              <div className="empty-box">尚無白名單資料</div>
            ) : (
              emails.map((row) => (
                <div key={row.email} className="sub-row">
                  <div className="sub-row-main">
                    <div className="sub-row-text">
                      <span className="sub-row-title">
                        <span>{row.email}</span>
                        {row.is_admin && <span className="sub-tag">管理員</span>}
                        {row.email === selfEmail && <span className="sub-tag">目前帳號</span>}
                      </span>
                    </div>
                  </div>
                  {row.email !== selfEmail && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => removeMut.mutate(row.email)}
                      disabled={removeMut.isPending}
                    >
                      移除
                    </button>
                  )}
                </div>
              ))
            )}

            <form
              className="add-row"
              onSubmit={(e) => {
                e.preventDefault();
                addMut.mutate();
              }}
            >
              <label className="field">
                <span className="vh">Google 帳號 Email</span>
                <input
                  type="email"
                  aria-label="Google 帳號 Email"
                  placeholder="example@gmail.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  disabled={emails.length >= 5}
                />
              </label>
              <button
                type="submit"
                className="btn primary"
                disabled={addMut.isPending || emails.length >= 5 || !newEmail.trim()}
              >
                {emails.length >= 5 ? '已達 5 人上限' : '加入白名單'}
              </button>
            </form>
          </section>

          <p className="set-foot">
            最多可設定 5 個授權登入的 Google 帳號。移除後會立即登出該帳號，歷史紀錄仍會保留。
          </p>
        </>
      )}
    </div>
  );
};

export default WhitelistSettings;
