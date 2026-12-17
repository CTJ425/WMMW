import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { Icon } from '../components/Icon';
import { useLedger } from '../components/ledgerContext';
import {
  addLedgerMember,
  createSharedLedger,
  deleteLedger,
  fetchLedgerMembers,
  fetchProfiles,
  removeLedgerMember,
  renameLedger,
} from '../lib/api';
import { loadErrorText } from '../lib/errors';
import type { Ledger } from '../lib/types';

export const LedgersSettings: React.FC = () => {
  const { user } = useAuth();
  const { ledgers, currentLedger, setLedgerId } = useLedger();
  const queryClient = useQueryClient();

  const [newLedgerName, setNewLedgerName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [selectedProfileByLedger, setSelectedProfileByLedger] = useState<
    Record<string, string>
  >({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: profiles = [], error: profilesError } = useQuery({
    queryKey: ['profiles'],
    queryFn: fetchProfiles,
  });

  const invalidateLedgers = () => {
    void queryClient.invalidateQueries({ queryKey: ['ledgers'] });
    void queryClient.invalidateQueries({ queryKey: ['ledger_members'] });
  };

  const createMut = useMutation({
    mutationFn: () => createSharedLedger(newLedgerName),
    onSuccess: (created) => {
      setNewLedgerName('');
      setErrorMsg(null);
      setLedgerId(created.id);
      invalidateLedgers();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '建立失敗'),
  });

  const renameMut = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      renameLedger(id, name),
    onSuccess: () => {
      setRenamingId(null);
      setErrorMsg(null);
      invalidateLedgers();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '改名失敗'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteLedger(id),
    onSuccess: (_d, deletedId) => {
      setConfirmDeleteId(null);
      setErrorMsg(null);
      if (currentLedger?.id === deletedId) {
        const personal = ledgers.find((l) => l.kind === 'personal');
        if (personal) setLedgerId(personal.id);
      }
      invalidateLedgers();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '刪除失敗'),
  });

  const alertText = errorMsg ?? (profilesError ? loadErrorText(profilesError, '成員') : null);

  return (
    <div className="page">
      <div className="page-head">
        <div className="sub-head">
          <Link to="/settings" className="icon-btn" aria-label="返回設定">
            <Icon name="left" />
          </Link>
          <h1 className="title">帳本管理</h1>
        </div>
      </div>

      <p className="sub-note">
        每位家人都有一本只有自己看得到的個人帳本；共用帳本可由建立者邀請已登入過的家人加入。
      </p>

      {alertText && (
        <p className="page-error" role="alert">
          {alertText}
        </p>
      )}

      <section className="panel">
        {ledgers.map((ledger) => (
          <LedgerSection
            key={ledger.id}
            ledger={ledger}
            isActive={ledger.id === currentLedger?.id}
            currentUserId={user?.id ?? ''}
            profiles={profiles}
            renaming={renamingId === ledger.id}
            renameVal={renameVal}
            confirmDelete={confirmDeleteId === ledger.id}
            selectedMemberToAdd={selectedProfileByLedger[ledger.id] ?? ''}
            onStartRename={() => {
              setRenamingId(ledger.id);
              setRenameVal(ledger.name);
              setConfirmDeleteId(null);
            }}
            onCancelRename={() => setRenamingId(null)}
            onChangeRenameVal={setRenameVal}
            onSubmitRename={() => renameMut.mutate({ id: ledger.id, name: renameVal })}
            onRequestDelete={() => {
              setConfirmDeleteId(ledger.id);
              setRenamingId(null);
            }}
            onCancelDelete={() => setConfirmDeleteId(null)}
            onConfirmDelete={() => deleteMut.mutate(ledger.id)}
            onSelectActive={() => setLedgerId(ledger.id)}
            onSelectProfile={(uid) =>
              setSelectedProfileByLedger((prev) => ({ ...prev, [ledger.id]: uid }))
            }
            onError={setErrorMsg}
          />
        ))}

        <form
          className="add-row"
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
        >
          <label className="field">
            <span className="vh">共用帳本名稱</span>
            <input
              type="text"
              aria-label="共用帳本名稱"
              placeholder="新共用帳本名稱，例如：家庭、旅遊"
              maxLength={40}
              value={newLedgerName}
              onChange={(e) => setNewLedgerName(e.target.value)}
            />
          </label>
          <button
            type="submit"
            className="btn primary"
            disabled={createMut.isPending || !newLedgerName.trim()}
          >
            {createMut.isPending ? '建立中...' : '建立共用帳本'}
          </button>
        </form>
      </section>
    </div>
  );
};

interface LedgerSectionProps {
  ledger: Ledger;
  isActive: boolean;
  currentUserId: string;
  profiles: { user_id: string; email: string; display_name: string | null }[];
  renaming: boolean;
  renameVal: string;
  confirmDelete: boolean;
  selectedMemberToAdd: string;
  onStartRename: () => void;
  onCancelRename: () => void;
  onChangeRenameVal: (v: string) => void;
  onSubmitRename: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onSelectActive: () => void;
  onSelectProfile: (uid: string) => void;
  onError: (msg: string) => void;
}

const LedgerSection: React.FC<LedgerSectionProps> = ({
  ledger,
  isActive,
  currentUserId,
  profiles,
  renaming,
  renameVal,
  confirmDelete,
  selectedMemberToAdd,
  onStartRename,
  onCancelRename,
  onChangeRenameVal,
  onSubmitRename,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onSelectActive,
  onSelectProfile,
  onError,
}) => {
  const queryClient = useQueryClient();
  const isOwner = ledger.my_role === 'owner';

  const { data: members = [] } = useQuery({
    queryKey: ['ledger_members', ledger.id],
    queryFn: () => fetchLedgerMembers(ledger.id),
  });

  const addMemberMut = useMutation({
    mutationFn: (userId: string) => addLedgerMember(ledger.id, userId),
    onSuccess: () => {
      onSelectProfile('');
      void queryClient.invalidateQueries({ queryKey: ['ledger_members', ledger.id] });
      void queryClient.invalidateQueries({ queryKey: ['ledgers'] });
    },
    onError: (err) => onError(err instanceof Error ? err.message : '加入成員失敗'),
  });

  const removeMemberMut = useMutation({
    mutationFn: (userId: string) => removeLedgerMember(ledger.id, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ledger_members', ledger.id] });
      void queryClient.invalidateQueries({ queryKey: ['ledgers'] });
    },
    onError: (err) => onError(err instanceof Error ? err.message : '移除成員失敗'),
  });

  const memberIds = new Set(members.map((m) => m.user_id));
  const availableProfiles = profiles.filter((p) => !memberIds.has(p.user_id));

  return (
    <div className="grp">
      <div className="grp-head">
        <span
          className="line"
          style={{
            background: ledger.kind === 'personal' ? 'var(--personal)' : 'var(--family)',
          }}
          aria-hidden="true"
        />
        <b>{ledger.name}</b>
        <span className="sub-tag">{ledger.kind === 'personal' ? '個人' : '共用'}</span>
        {isActive ? (
          <span className="sub-tag">使用中</span>
        ) : (
          <button type="button" className="btn btn-sm" onClick={onSelectActive}>
            切換使用
          </button>
        )}
        {ledger.kind === 'shared' && isOwner && (
          <>
            <button type="button" className="btn btn-sm" onClick={onStartRename}>
              改名
            </button>
            <button type="button" className="btn btn-sm danger" onClick={onRequestDelete}>
              刪除
            </button>
          </>
        )}
      </div>

      {renaming && (
        <form
          className="grp-edit"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitRename();
          }}
        >
          <div className="inline-bar">
            <label className="field">
              <span className="vh">修改帳本名稱</span>
              <input
                type="text"
                aria-label="修改帳本名稱"
                maxLength={40}
                value={renameVal}
                onChange={(e) => onChangeRenameVal(e.target.value)}
              />
            </label>
            <button type="submit" className="btn btn-sm primary" disabled={!renameVal.trim()}>
              儲存
            </button>
            <button type="button" className="btn btn-sm" onClick={onCancelRename}>
              取消
            </button>
          </div>
        </form>
      )}

      {confirmDelete && (
        <div className="inline-bar danger-bar">
          <span className="danger-msg">確定刪除此共用帳本與所有交易？</span>
          <button type="button" className="btn btn-sm danger confirm" onClick={onConfirmDelete}>
            確認刪除
          </button>
          <button type="button" className="btn btn-sm" onClick={onCancelDelete}>
            取消
          </button>
        </div>
      )}

      {members.length > 0 && (
        <div className="member-list">
          {members.map((m) => (
            <div key={m.user_id} className="sub-row">
              <div className="sub-row-main">
                <div className="sub-row-text">
                  <span className="sub-row-title">
                    <span>{m.profile?.display_name || m.profile?.email || m.user_id}</span>
                    <span className="sub-tag">{m.role === 'owner' ? '擁有者' : '成員'}</span>
                  </span>
                  {m.profile?.email && <span className="sub-row-meta">{m.profile.email}</span>}
                </div>
              </div>
              {ledger.kind === 'shared' && isOwner && m.user_id !== currentUserId && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => removeMemberMut.mutate(m.user_id)}
                  disabled={removeMemberMut.isPending}
                >
                  移除
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {ledger.kind === 'shared' && isOwner && (
        <form
          className="member-add"
          onSubmit={(e) => {
            e.preventDefault();
            if (selectedMemberToAdd) addMemberMut.mutate(selectedMemberToAdd);
          }}
        >
          <label className="field">
            <span className="vh">為 {ledger.name} 選擇要加入的家人</span>
            <select
              aria-label={`為 ${ledger.name} 選擇要加入的家人`}
              value={selectedMemberToAdd}
              onChange={(e) => onSelectProfile(e.target.value)}
            >
              <option value="">
                {availableProfiles.length === 0
                  ? '沒有其他已登入過的家人可加入'
                  : '選擇要加入的家人...'}
              </option>
              {availableProfiles.map((p) => (
                <option key={p.user_id} value={p.user_id}>
                  {p.display_name ? `${p.display_name} (${p.email})` : p.email}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="btn"
            disabled={!selectedMemberToAdd || addMemberMut.isPending}
          >
            加入成員
          </button>
        </form>
      )}
    </div>
  );
};

export default LedgersSettings;
