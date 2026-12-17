import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { useLedger } from '../components/ledgerContext';
import {
  createCategory,
  createCategoryGroup,
  fetchCategories,
  fetchCategoryGroups,
  updateCategory,
  updateCategoryGroup,
} from '../lib/api';
import { loadErrorText } from '../lib/errors';
import { GROUP_COLOR_OPTIONS, getGroupCssVar } from '../lib/format';
import type { Category, CategoryGroup, EntryKind, GroupColorCode } from '../lib/types';

export const Categories: React.FC = () => {
  const { currentLedger } = useLedger();
  const queryClient = useQueryClient();

  const [kind, setKind] = useState<EntryKind>('expense');
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupColor, setNewGroupColor] = useState<GroupColorCode>('g5');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupNameDraft, setGroupNameDraft] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catNameDraft, setCatNameDraft] = useState('');
  const [addingCatGroupId, setAddingCatGroupId] = useState<string | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const ledgerId = currentLedger?.id ?? '';

  const {
    data: groups = [],
    isLoading: loadingGroups,
    error: groupsError,
  } = useQuery({
    queryKey: ['category_groups', ledgerId],
    queryFn: () => fetchCategoryGroups(ledgerId),
    enabled: Boolean(ledgerId),
  });

  const {
    data: categories = [],
    isLoading: loadingCats,
    error: catsError,
  } = useQuery({
    queryKey: ['categories', ledgerId],
    queryFn: () => fetchCategories(ledgerId),
    enabled: Boolean(ledgerId),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['category_groups', ledgerId] });
    void queryClient.invalidateQueries({ queryKey: ['categories', ledgerId] });
    void queryClient.invalidateQueries({ queryKey: ['transactions'] });
  };

  const kindGroups = useMemo(
    () =>
      groups
        .filter((g) => g.kind === kind)
        .sort((a, b) => a.sort_order - b.sort_order),
    [groups, kind],
  );

  const catsByGroup = useMemo(() => {
    const map = new Map<string, Category[]>();
    for (const c of categories) {
      const list = map.get(c.group_id) ?? [];
      list.push(c);
      map.set(c.group_id, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.sort_order - b.sort_order);
    }
    return map;
  }, [categories]);

  const addGroupMut = useMutation({
    mutationFn: async () => {
      if (!ledgerId) return;
      const trimmed = newGroupName.trim();
      if (!trimmed) throw new Error('請輸入群組名稱');
      const maxOrder = groups.reduce((m, g) => Math.max(m, g.sort_order), 0);
      await createCategoryGroup({
        ledger_id: ledgerId,
        name: trimmed,
        kind,
        color: kind === 'income' ? 'income' : newGroupColor,
        sort_order: maxOrder + 10,
      });
    },
    onSuccess: () => {
      setNewGroupName('');
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '新增群組失敗'),
  });

  const addCatMut = useMutation({
    mutationFn: async ({ groupId, name }: { groupId: string; name: string }) => {
      if (!ledgerId) return;
      const trimmed = name.trim();
      if (!trimmed) throw new Error('請輸入分類名稱');
      const siblings = categories.filter((c) => c.group_id === groupId);
      const maxOrder = siblings.reduce((m, c) => Math.max(m, c.sort_order), 0);
      await createCategory({
        ledger_id: ledgerId,
        group_id: groupId,
        name: trimmed,
        sort_order: maxOrder + 10,
      });
    },
    onSuccess: () => {
      setNewCatName('');
      setAddingCatGroupId(null);
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '新增分類失敗'),
  });

  const renameGroupMut = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const trimmed = name.trim();
      if (!trimmed) throw new Error('名稱不可空白');
      await updateCategoryGroup(id, { name: trimmed });
    },
    onSuccess: () => {
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '改名失敗'),
  });

  const renameCatMut = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const trimmed = name.trim();
      if (!trimmed) throw new Error('名稱不可空白');
      await updateCategory(id, { name: trimmed });
    },
    onSuccess: () => {
      setEditingCatId(null);
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '改名失敗'),
  });

  const toggleArchiveGroup = useMutation({
    mutationFn: async (group: CategoryGroup) => {
      await updateCategoryGroup(group.id, {
        archived_at: group.archived_at ? null : new Date().toISOString(),
      });
    },
    onSuccess: () => {
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '更新失敗'),
  });

  const toggleArchiveCat = useMutation({
    mutationFn: async (cat: Category) => {
      await updateCategory(cat.id, {
        archived_at: cat.archived_at ? null : new Date().toISOString(),
      });
    },
    onSuccess: () => {
      setEditingCatId(null);
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '更新失敗'),
  });

  const recolorGroup = async (groupId: string, color: GroupColorCode) => {
    try {
      await updateCategoryGroup(groupId, { color });
      setErrorMsg(null);
      invalidate();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '更換顏色失敗');
    }
  };

  const moveGroup = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= kindGroups.length) return;
    const a = kindGroups[index];
    const b = kindGroups[targetIdx];
    const aOrder = a.sort_order === b.sort_order ? (index + 1) * 10 : a.sort_order;
    const bOrder = a.sort_order === b.sort_order ? (targetIdx + 1) * 10 : b.sort_order;
    try {
      await Promise.all([
        updateCategoryGroup(a.id, { sort_order: bOrder }),
        updateCategoryGroup(b.id, { sort_order: aOrder }),
      ]);
      setErrorMsg(null);
      invalidate();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '調整順序失敗');
    }
  };

  const moveCat = async (list: Category[], index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const a = list[index];
    const b = list[targetIdx];
    const aOrder = a.sort_order === b.sort_order ? (index + 1) * 10 : a.sort_order;
    const bOrder = a.sort_order === b.sort_order ? (targetIdx + 1) * 10 : b.sort_order;
    try {
      await Promise.all([
        updateCategory(a.id, { sort_order: bOrder }),
        updateCategory(b.id, { sort_order: aOrder }),
      ]);
      setErrorMsg(null);
      invalidate();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '調整順序失敗');
    }
  };

  const loadErr = groupsError ?? catsError;
  const alertText = errorMsg ?? (loadErr ? loadErrorText(loadErr, '分類') : null);

  return (
    <div className="page">
      <div className="page-head">
        <div className="sub-head">
          <Link to="/settings" className="icon-btn" aria-label="返回設定">
            <Icon name="left" />
          </Link>
          <h1 className="title">分類</h1>
        </div>
        <div className="seg" role="group" aria-label="收支">
          <button
            type="button"
            aria-pressed={kind === 'expense'}
            onClick={() => {
              setKind('expense');
              setEditingGroupId(null);
              setEditingCatId(null);
              setAddingCatGroupId(null);
            }}
          >
            支出
          </button>
          <button
            type="button"
            data-kind="income"
            aria-pressed={kind === 'income'}
            onClick={() => {
              setKind('income');
              setEditingGroupId(null);
              setEditingCatId(null);
              setAddingCatGroupId(null);
            }}
          >
            收入
          </button>
        </div>
      </div>

      {alertText && (
        <p className="page-error" role="alert">
          {alertText}
        </p>
      )}

      <section className="panel">
        {loadingGroups || loadingCats ? (
          <div className="empty-box">載入中...</div>
        ) : kindGroups.length === 0 ? (
          <div className="empty-box">尚無分類群組</div>
        ) : (
          kindGroups.map((group, gIdx) => {
            const groupCats = catsByGroup.get(group.id) ?? [];
            const activeCount = groupCats.filter((c) => !c.archived_at).length;
            const isArchived = Boolean(group.archived_at);
            const isEditingGroup = editingGroupId === group.id;
            const activeCatIdx = groupCats.findIndex((c) => c.id === editingCatId);
            const editingCat = activeCatIdx >= 0 ? groupCats[activeCatIdx] : null;

            return (
              <div key={group.id} className="grp">
                <div className="grp-head">
                  <span
                    className="line"
                    style={{ background: getGroupCssVar(group.color) }}
                    aria-hidden="true"
                  />
                  <b className={isArchived ? 'arch' : undefined}>{group.name}</b>
                  <span className="grp-count num">{activeCount} 個分類</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      if (isEditingGroup) {
                        setEditingGroupId(null);
                      } else {
                        setEditingGroupId(group.id);
                        setGroupNameDraft(group.name);
                      }
                    }}
                  >
                    {isEditingGroup ? '完成' : '編輯'}
                  </button>
                </div>

                {isEditingGroup && (
                  <div className="grp-edit">
                    <form
                      className="inline-bar"
                      onSubmit={(e) => {
                        e.preventDefault();
                        renameGroupMut.mutate({ id: group.id, name: groupNameDraft });
                      }}
                    >
                      <label className="field">
                        <span className="vh">修改群組名稱</span>
                        <input
                          type="text"
                          aria-label="修改群組名稱"
                          maxLength={30}
                          value={groupNameDraft}
                          onChange={(e) => setGroupNameDraft(e.target.value)}
                        />
                      </label>
                      <button
                        type="submit"
                        className="btn btn-sm primary"
                        disabled={renameGroupMut.isPending || !groupNameDraft.trim()}
                      >
                        儲存
                      </button>
                    </form>

                    {kind === 'expense' && (
                      <div className="swatches" role="group" aria-label={`${group.name} 顏色`}>
                        {GROUP_COLOR_OPTIONS.map((c) => (
                          <button
                            key={c.code}
                            type="button"
                            className={`swatch ${group.color === c.code ? 'on' : ''}`}
                            style={{ background: getGroupCssVar(c.code) }}
                            aria-label={`${group.name} 改為 ${c.label}`}
                            aria-pressed={group.color === c.code}
                            onClick={() => void recolorGroup(group.id, c.code)}
                          />
                        ))}
                      </div>
                    )}

                    <div className="inline-bar">
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={gIdx === 0}
                        aria-label={`上移 ${group.name}`}
                        onClick={() => void moveGroup(gIdx, -1)}
                      >
                        ↑ 上移
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={gIdx === kindGroups.length - 1}
                        aria-label={`下移 ${group.name}`}
                        onClick={() => void moveGroup(gIdx, 1)}
                      >
                        ↓ 下移
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={toggleArchiveGroup.isPending}
                        onClick={() => toggleArchiveGroup.mutate(group)}
                      >
                        {isArchived ? '還原' : '封存'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grp-cats">
                  {groupCats.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`cat-chip ${cat.archived_at ? 'arch' : ''} ${
                        editingCatId === cat.id ? 'active' : ''
                      }`}
                      title={cat.archived_at ? '已封存' : undefined}
                      onClick={() => {
                        if (editingCatId === cat.id) {
                          setEditingCatId(null);
                        } else {
                          setEditingCatId(cat.id);
                          setCatNameDraft(cat.name);
                          setAddingCatGroupId(null);
                        }
                      }}
                    >
                      {cat.name}
                    </button>
                  ))}

                  {!isArchived && (
                    <button
                      type="button"
                      className="cat-chip add"
                      onClick={() => {
                        setAddingCatGroupId(addingCatGroupId === group.id ? null : group.id);
                        setNewCatName('');
                        setEditingCatId(null);
                      }}
                    >
                      ＋ 新增分類
                    </button>
                  )}
                </div>

                {editingCat && (
                  <div className="cat-edit">
                    <form
                      className="inline-bar"
                      onSubmit={(e) => {
                        e.preventDefault();
                        renameCatMut.mutate({ id: editingCat.id, name: catNameDraft });
                      }}
                    >
                      <label className="field">
                        <span className="vh">修改分類名稱</span>
                        <input
                          type="text"
                          aria-label="修改分類名稱"
                          maxLength={30}
                          value={catNameDraft}
                          onChange={(e) => setCatNameDraft(e.target.value)}
                        />
                      </label>
                      <button
                        type="submit"
                        className="btn btn-sm primary"
                        disabled={renameCatMut.isPending || !catNameDraft.trim()}
                      >
                        儲存
                      </button>
                    </form>
                    <div className="inline-bar">
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={activeCatIdx === 0}
                        aria-label={`上移 ${editingCat.name}`}
                        onClick={() => void moveCat(groupCats, activeCatIdx, -1)}
                      >
                        ↑ 上移
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={activeCatIdx === groupCats.length - 1}
                        aria-label={`下移 ${editingCat.name}`}
                        onClick={() => void moveCat(groupCats, activeCatIdx, 1)}
                      >
                        ↓ 下移
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={toggleArchiveCat.isPending}
                        onClick={() => toggleArchiveCat.mutate(editingCat)}
                      >
                        {editingCat.archived_at ? '還原' : '封存'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setEditingCatId(null)}
                      >
                        關閉
                      </button>
                    </div>
                  </div>
                )}

                {addingCatGroupId === group.id && (
                  <form
                    className="cat-edit"
                    onSubmit={(e) => {
                      e.preventDefault();
                      addCatMut.mutate({ groupId: group.id, name: newCatName });
                    }}
                  >
                    <div className="inline-bar">
                      <label className="field">
                        <span className="vh">在 {group.name} 新增分類</span>
                        <input
                          type="text"
                          aria-label={`在 ${group.name} 新增分類`}
                          placeholder={`在「${group.name}」新增分類`}
                          maxLength={30}
                          value={newCatName}
                          onChange={(e) => setNewCatName(e.target.value)}
                        />
                      </label>
                      <button
                        type="submit"
                        className="btn btn-sm primary"
                        disabled={addCatMut.isPending || !newCatName.trim()}
                      >
                        新增
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setAddingCatGroupId(null)}
                      >
                        取消
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })
        )}

        <form
          className={`add-row ${kind === 'expense' ? 'with-swatches' : ''}`}
          onSubmit={(e) => {
            e.preventDefault();
            addGroupMut.mutate();
          }}
        >
          {kind === 'expense' && (
            <div className="swatches" role="group" aria-label="選擇群組色盤">
              {GROUP_COLOR_OPTIONS.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  className={`swatch ${newGroupColor === c.code ? 'on' : ''}`}
                  style={{ background: getGroupCssVar(c.code) }}
                  aria-label={`顏色：${c.label}`}
                  aria-pressed={newGroupColor === c.code}
                  onClick={() => setNewGroupColor(c.code)}
                />
              ))}
            </div>
          )}

          <label className="field">
            <span className="vh">新群組名稱</span>
            <input
              type="text"
              placeholder="新群組名稱，例如：寵物"
              maxLength={30}
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
            />
          </label>

          <button
            type="submit"
            className="btn primary"
            disabled={addGroupMut.isPending || !newGroupName.trim()}
          >
            新增群組
          </button>
        </form>
      </section>

      <p className="set-foot">刪除線為已封存分類</p>
    </div>
  );
};

export default Categories;
