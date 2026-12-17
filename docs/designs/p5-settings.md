# P5 計畫：設定與管理頁面 + 舊樣式清除

上層規格：`docs/UI-SPEC.md` 第 8 節、11 節、12.1d（P5 完成條件：現有功能全部可用）。原型：`artifacts/app.html` 的 `settingsScreen()`、`categoriesScreen()` 與 `.set-group`、`.set-row`、`.grp`、`.grp-head`、`.grp-cats`、`.add-row`、`.swatches` 樣式。

## 1. 範圍

| 項目 | 內容 |
|---|---|
| 設定首頁 | `src/pages/Settings.tsx`：三組面板、右側即時數量、CSV 匯出、外觀展開切換、登出、版本號 |
| 分類管理 | `src/pages/Categories.tsx`：返回鍵、收支分段控制、群組色帶與分類標籤（含已封存刪除線）、inline 編輯群組／分類、底部新增群組列與 8 色色票 |
| 預算設定 | `src/pages/Budgets.tsx`：返回鍵、月份切換（沿用 `MonthBar`，允許未來月份）、生效預算列表與移除、底部新增／更新表單 |
| 週期性項目 | `src/pages/RecurringSettings.tsx`：返回鍵、「立即補齊」按鈕、規則列表（暫停／啟用／刪除）、底部新增規則表單 |
| 帳本管理 | `src/pages/LedgersSettings.tsx`：返回鍵、單一面板分帳本區塊（切換／改名／二次確認刪除／成員管理／邀請成員）、底部建立共用帳本列 |
| 白名單 | `src/pages/WhitelistSettings.tsx`：返回鍵、上限計數、非管理員提示、已授權帳號列表與移除、底部新增列 |
| 樣式與清理 | 新增 `src/styles/settings.css`；重寫 `NotFound.tsx` 與 `AppRoutes.tsx` 載入畫面；刪除 `Slip.tsx`、`tokens.css` 過渡別名、`style.css` 舊樣式 |

## 2. 決策

### S1. 設定首頁（`Settings.tsx`）
- 依 UI-SPEC 8.1 分三組：
  1. `目前帳本：{帳本名}`：分類（`{N} 個群組`，不含已封存）、預算（`{N} 項`，取本月生效預算）、週期性項目（`{N} 項`）。
  2. `帳本與成員`：帳本管理（`{N} 本`）、白名單（`{N} / 5`，僅 `isAdmin` 顯示）。
  3. `其他`：匯出 CSV（無帳本、匯出中或離線時停用）、外觀（顯示「自動／淺色／深色」）、登出（副標為目前 email，登出後導向 `/login`）。
- 外觀互動：點擊「外觀」列展開下方一列（`aria-expanded`），內含 `.seg` 分段控制（「自動」「淺色」「深色」，沿用 `useTheme`）。初始收合時與原型畫面完全一致。
- 匯出成功以 `role="status"` 顯示在面板下方；失敗以 `.page-error`（`role="alert"`）顯示。
- 頁尾保留版本號 `版本 v{__APP_VERSION__}`（取代原型的「示範資料」）。

### S2. 分類管理（`Categories.tsx`）
- 頁首：返回設定（`icon-btn` + `Icon name="left"`）、標題「分類」、右側 `.seg`「支出／收入」。
- 單一 `.panel` 依群組分段（`.grp`）：
  - 群組與分類皆顯示已封存項目，以 `.arch`（`--ink-3` 加刪除線）標示，呼應 UI-SPEC 8.2 與頁尾「刪除線為已封存分類」，不另設「顯示已封存」核取方塊。
  - 群組標題列：28×8px 群組色帶、群組名（粗體）、`{未封存分類數} 個分類`、`編輯` 按鈕（開啟時改「完成」）。
  - 展開群組編輯（`.grp-edit`）：改名輸入框與「儲存」、8 色色票（僅支出，點擊即更新）、上移／下移、封存／還原。
  - 分類標籤列（`.grp-cats`）：每個分類為按鈕（`.cat-chip`，已封存加 `.arch`），最後為虛線框「＋ 新增分類」（已封存群組不顯示）。
  - 點擊任一分類標籤展開該分類的 inline 編輯列（`.cat-edit`）：改名、上移／下移、封存／還原、關閉；點擊「＋ 新增分類」展開 inline 新增列。
- 面板底部 `.add-row`：8 色色票（支出顯示，選中加 `.on` 雙圈）、名稱輸入框（`placeholder="新群組名稱，例如：寵物"`）、主按鈕「新增群組」。手機窄螢幕（< 640px）色票自成一列，避免 360px 溢出。

### S3. 其他四個設定子頁（8.3）
- 皆使用統一子頁頁首（`.sub-head`：返回設定 `icon-btn` + `h1.title`）與單一 `.panel`（列表分段 + 底部新增表單）。
- `Budgets.tsx`：
  - `MonthBar` 增加可選屬性 `allowFuture?: boolean`（預設 `false`，不影響明細與本月頁）；預算設定傳 `allowFuture`，允許設定未來月份起生效的預算。
  - 列表列出當月生效預算（整本／群組／分類），顯示色塊、名稱、生效月份、金額與「移除」按鈕；底部表單維持對象下拉、金額輸入（整數最多 9 位）、「儲存預算」。進度條已在 `/month` 的 `BudgetPanel`，此頁不再重複抓交易或畫進度條。
- `RecurringSettings.tsx`：
  - 頁首右側「立即補齊」按鈕（`runLedgerRecurringRules`）。
  - 列表列顯示色塊、分類名、頻率標籤、`已暫停` 標籤、備註、下次執行與結束日、金額（收入加 `+` 與 `.inc`）、「暫停／啟用」、「刪除」。
  - 底部表單保留收支 `.seg`、分類／金額／頻率／開始日／結束日／備註欄位與「新增週期性項目」。
- `LedgersSettings.tsx`：
  - 單一 `.panel`，每本帳本一個 `.grp`：標題列顯示路線色帶（`--personal` 或 `--family`）、名稱、角色／狀態（「使用中」或「切換使用」）、共用帳本 owner 的「改名」「刪除」；展開 inline 改名或二次確認刪除條（`.btn.danger.confirm`）；下方列出成員與 owner 的邀請下拉表單。
  - 底部 `.add-row` 建立共用帳本。
- `WhitelistSettings.tsx`：
  - 頁首右側顯示 `{emails.length} / 5`（管理員載入後）。
  - 驗證權限中與非管理員狀態顯示在 `.panel` 的 `.empty-box`。
  - 列表顯示 email、`管理員`、`目前帳號` 標籤與非自己的「移除」按鈕；底部 `.add-row` 輸入 Email 並「加入白名單」（達 5 人時停用並顯示「已達 5 人上限」）。

### S4. 舊樣式與過渡別名清除
- `NotFound.tsx` 改用 `.page` + `.panel` + `.btn`；`AppRoutes.tsx` 的 `LoadingFallback` 改用 `.page` + `.empty-box`。
- 刪除 `src/components/Slip.tsx`。
- `src/styles/tokens.css` 刪除 `--warn` 與底部整個 `Transitional aliases` 區塊；`accent-color` 改為 `var(--line)`。
- `src/style.css` 只保留 `@import` 與基礎樣式（reset、`html`/`body`、`::selection` 用 `var(--line)` / `var(--line-ink)`、表單字型繼承、`.visually-hidden`、`.skip-link`、scrollbar 用 `var(--rule-2)`、`:focus-visible` 用 `var(--line)`），刪除所有舊 Slip 與舊頁面規則。

## 3. 測試 seam 與案例

在邊界 mock `src/lib/api` 與 `src/lib/csv`（或 `useTheme`）。

### A. `Settings`（`src/pages/Settings.test.tsx`）
1. 顯示三組面板、目前帳本名與各項數量（群組數不含已封存、預算項數、週期項數、帳本數）；非管理員不顯示「白名單」。
2. 管理員可見「白名單」與 `N / 5`。
3. 點擊「外觀」展開選項，切換至「深色」更新顯示文字與 `<meta name="color-scheme">`。
4. 點擊「匯出 CSV」呼叫 `fetchAllLedgerTransactions` 與下載並顯示狀態；離線時停用。
5. 點擊「登出」呼叫 `signOut` 並導向 `/login`。

### B. `Categories`（`src/pages/Categories.test.tsx`）
1. 顯示支出群組、色帶、分類標籤（含已封存刪除線）；切換至「收入」顯示收入群組並隱藏新增色票。
2. 底部表單新增群組（含選色）。
3. 點「編輯」展開群組編輯：改名、換色、封存／還原、上移／下移。
4. 點分類標籤可改名與封存／還原；點「＋ 新增分類」可新增分類。

### C. `Budgets`、`RecurringSettings`、`LedgersSettings`、`WhitelistSettings`
- `Budgets.test.tsx`：顯示生效預算、切換至下個月（允許未來月份）、新增預算呼叫 `upsertBudget`、移除呼叫 `deleteBudget`。
- `RecurringSettings.test.tsx`：顯示規則列表、新增週期項目呼叫 `createRecurringRule`、暫停／啟用、刪除、「立即補齊」呼叫 `runLedgerRecurringRules`。
- `LedgersSettings.test.tsx`：顯示個人與共用帳本、建立共用帳本、owner 改名與二次確認刪除、加入與移除成員。
- `WhitelistSettings.test.tsx`：非管理員顯示權限不足；管理員顯示帳號與 `N / 5`、新增與移除帳號、滿 5 人停用。

## 4. 切片

| 切片 | 內容 | 測試 |
|---|---|---|
| 1 | 本計畫、`src/styles/settings.css`、`Settings.tsx` 重寫 | A |
| 2 | `Categories.tsx` 重寫 | B |
| 3 | `MonthBar` `allowFuture`、`Budgets.tsx` 與 `RecurringSettings.tsx` 重寫 | C（預算、週期） |
| 4 | `LedgersSettings.tsx` 與 `WhitelistSettings.tsx` 重寫 | C（帳本、白名單） |
| 5 | `NotFound.tsx`、`AppRoutes.tsx` 清理；刪除 `Slip.tsx`、`tokens.css` 過渡別名、`style.css` 舊樣式 | 全套測試 + CSS 變數 grep |
| 6 | UI-SPEC 修正、P5 報告、HANDOFF 更新 | — |

## 5. 驗證
- `npm run lint && npm run typecheck && npm test && npm run build`
- CSS 變數 grep：`grep -rhoE 'var\(--[a-z0-9-]+' src` 比對定義，確認零未定義與零過渡別名。
- 確認初始 JS 仍低於 200 KB gzip。

## 6. 主 session 自我審查（2026-12-17）

已對照 UI-SPEC 第 8 節、原型 `settingsScreen()`、`categoriesScreen()`、現行 6 個頁面與 `Slip.tsx`、`tokens.css`、`style.css` 確認：

| # | 問題 | 處理 |
|---|---|---|
| Q1 | 原型設定頁「外觀」是一列按鈕，沒有展開後的畫面 | S1 以 inline 展開 `.seg` 處理，初始外觀與原型一致且無需額外對話框 |
| Q2 | 原型分類頁把所有分類平鋪為標籤，但現行頁有改名、排序、封存、換色 | S2 用群組「編輯」展開 `.grp-edit`、點分類標籤展開 `.cat-edit`，預設畫面與原型一致且保留全部操作 |
| Q3 | 現行 `Budgets.tsx` 允許切到未來月份設預算，但 `MonthBar` 會鎖住下個月 | S3 為 `MonthBar` 加可選 `allowFuture`，不影響明細與本月頁 |
| Q4 | `NotFound.tsx` 與 `AppRoutes.tsx` 仍用到 `Slip` 或 `.phone-container` | S4 納入切片 5 一併替換，才能乾淨刪除 `Slip.tsx` 與舊 CSS |
| Q5 | `::selection` 在 `style.css` 原本只設 `background-color: var(--selection-bg)`，改用 `var(--line)` 時在共用帳本琥珀底上需配 `var(--line-ink)` 維持對比 | S4 同時設定 `background-color: var(--line); color: var(--line-ink);` |
