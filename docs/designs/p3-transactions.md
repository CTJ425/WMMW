# P3 計畫：明細頁與編輯面板

上層規格：`docs/UI-SPEC.md` 第 6、10、11 節、12.1d（P3 完成條件：月合計與本月頁數字一致）。`docs/SPEC.md` 第 112 行（共用帳本每筆交易顯示記錄者）。原型：`artifacts/app.html` 的 `txScreen()`、`routeList()`、`sheetHtml()` 與 `.sheet`、`.totals`、`.filters` 樣式。

## 1. 範圍

| 項目 | 內容 |
|---|---|
| 明細頁 | 頁首與月份切換、月份合計面板、篩選列（群組下拉、搜尋）、路線列表、空狀態、載入與錯誤（6、11 節） |
| 合計 | 純函式 `src/lib/totals.ts`，明細頁與本月頁（目前是 `Charts`）共用 |
| 編輯面板 | 新元件 `TransactionSheet` 取代 `TransactionDialog`：手機底部面板、桌機置中對話框、改帳本、刪除二次確認（10 節） |
| 記錄者 | 共用帳本的交易列顯示記錄者（SPEC.md） |

不在範圍：
- 本月頁的新版面（P4）。P3 只讓現有 `Charts` 的合計改用同一個函式。
- 明細頁的「新存交易展開動畫」：明細頁本身不新增交易，動畫已在記帳頁的最近交易列表實作。

## 2. 決策

### T1. 月份切換
- 頁首左側 `<h1 class="title">明細</h1>`；右側 `‹`、「2026 年 11 月」、`›`。按鈕是 `.icon-btn`，名稱「上個月」「下個月」。
- 「›」在目前月份停用（6 節「不可切到未來月份」）。「‹」沒有下限。
- 切換月份時保留篩選與搜尋。

### T2. 月份合計
- 以整個月的交易計算，不受篩選影響：完成條件要求與本月頁一致，而本月頁沒有篩選。（原實作用篩選後的列表計算，改掉）
- `sumTotals(entries: { kind: EntryKind; amount: number }[])` 回傳 `{ expense, income, net }`。明細頁傳入交易；`Charts` 傳入 `get_period_summary` 的列（`total_amount` 轉為 `amount`）。兩者的收支別都來自分類群組的 `kind`，所以數字一致。
- 收入欄 `--income` 色，不加「+」（原型）。結餘：`net >= 0` 加「+」，否則加「−」（U+2212）。
- 載入中三欄顯示「—」。

### T3. 篩選與搜尋
- 群組下拉：「全部分類」加本月交易出現過的群組，依群組名稱 `localeCompare('zh-Hant')` 排序，值是 `group_id`。
- 切換月份後若選中的群組不在新的選項中，視同「全部分類」（以衍生值處理，不用 effect）。
- 搜尋：去除前後空白、不分大小寫，比對 `category_name` 與 `note`。輸入時即時篩選。
- 版面 `.filters`：兩欄 1:1.3；搜尋欄前有搜尋圖示。兩個欄位以 `.vh` 標籤命名「分類篩選」「搜尋備註或分類」。

### T4. 列表、空狀態、載入、錯誤
- `RouteList` 沿用，`emptyText` 為「這個條件下沒有交易。試著清除篩選或換個月份。」
- 載入中顯示「載入中...」。
- 載入失敗：頁面頂端 `role="alert"` 錯誤列。網路錯誤顯示「伺服器暫時無法連線」，其他錯誤顯示「明細載入失敗：{訊息}」。
- `isNetworkError` 從 `Home.tsx` 移到 `src/lib/errors.ts`，兩頁共用。

### T5. 記錄者與週期標記（`RouteList`）
- 新增 prop `showCreator?: boolean`。為 true 且 `creator_name` 有值時，第二行加上記錄者。
- 交易有 `recurring_rule_id` 時第二行加「週期」（沿用舊明細頁）。
- 第二行依序為備註、記錄者、週期，以「 · 」連接；全部為空時不渲染。
- 明細頁與記帳頁在目前帳本是共用帳本時傳 `showCreator`。

### T6. 編輯面板 `TransactionSheet`
- 結構：原生 `<dialog>` 以 `showModal()` 開啟，取得 modal 語意、焦點鎖定、Esc（`cancel` 事件）。`aria-labelledby` 指向標題。只在編輯時掛載（jsdom 的未開啟 dialog 不算隱藏）。
- 手機：貼齊底部、最大寬 560px、頂端兩角 12px、拖曳把手、260ms 由下滑入；`::backdrop` 為 `rgba(10,12,15,.45)`。桌機（≥1024px）：置中、圓角 10px、200ms 淡入、無把手。
- 點遮罩關閉：`click` 事件的 target 是 dialog 元素本身時關閉（點在遮罩上時 target 就是 dialog；內容包在內層 `div`，所以點內容不會觸發）。
- 標題列：群組色塊、「編輯交易」、右側關閉圖示按鈕「關閉」。（10 節沒有關閉按鈕；加上是為了鍵盤與報讀器使用者，切片 5 補進 UI-SPEC）
- 欄位，由上而下：
  1. 金額（NT$）：文字輸入，`inputmode="numeric"`，只保留數字、最多 9 位，顯示千分位。
  2. 帳本：只有一本以上帳本時顯示；選項「名稱（個人／共用）」。改帳本時分類清空，需重新選擇。
  3. 分類：`<select>`，以 `<optgroup label="支出">`、`<optgroup label="收入">` 分組，選項文字「群組 · 分類」。只列未封存的分類；目前的分類若已封存，仍列出並加「（已封存）」。分類未選時有一個停用的「選擇分類」選項。收支別由分類決定，不另設切換。
  4. 日期：`<input type="date">`，必填。
  5. 備註：最多 200 字。
- 按鈕列 1:2：左「刪除」（`.btn.danger`），右「儲存變更」（`.btn.primary`）。
  - 第一次按「刪除」：文字改「確定刪除？」並套用實心紅底；第二次按才呼叫 `deleteTransaction`。面板關閉即重置。
  - 「儲存變更」在金額 0、未選分類、日期空白或處理中時停用。
- 成功：invalidate `transactions`、`budgets`、`charts`，關閉面板。
- 失敗：面板內 `role="alert"`。網路錯誤「伺服器暫時無法連線，修改內容已保留」，其他錯誤顯示訊息。
- 記帳頁與明細頁都改用 `TransactionSheet`；刪除 `TransactionDialog.tsx` 與只有它使用的 CSS。

### T7. 樣式
- 新檔 `src/styles/transactions.css`：`.page`、`.page-head`、`h1.title`、`.icon-btn`、`.month-bar`、`.totals`、`.filters`、`.vh`。`.page` 在桌機改為 `28px 32px`、最大寬 980px。手機底部留出分頁列高度。
- 新檔 `src/styles/sheet.css`：`.sheet` 與 `.btn.danger`。
- 刪除 `style.css` 中只被舊 `Transactions.tsx`、`TransactionDialog.tsx` 使用的規則（以 grep 確認）。`Charts`、`Budgets` 還在用的 `month-pager`、`summary-*` 等保留到 P4。

### T8. 測試環境
- jsdom 25 的 `HTMLDialogElement` 沒有 `showModal`、`close`。在 `src/test/setup.ts` 補最小 polyfill：`showModal` 設 `open` 屬性；`close` 移除屬性並送出 `close` 事件。

## 3. 測試 seam 與案例

只在邊界 mock `src/lib/api`（`fetchTransactionsRange`、`fetchCategories`、`updateTransaction`、`deleteTransaction`）。今天固定為 2026-11-28（`vi.setSystemTime`，只 fake `Date`）。

### A. `totals`（`src/lib/totals.test.ts`）
1. 支出 120 + 65、收入 50,000 → `{ expense: 185, income: 50000, net: 49815 }`。
2. 空陣列 → 全為 0。
3. 一致性：同一組資料以交易列與 `get_period_summary` 形狀的列（依分類加總）計算，結果相同。

### B. `TransactionSheet`（`src/components/TransactionSheet.test.tsx`）
1. 開啟後是 modal dialog，名稱「編輯交易」；欄位帶入金額 `1,200`、分類「餐食 · 午餐」、日期、備註。
2. 分類選項依支出／收入分組；已封存的目前分類顯示「（已封存）」，其他已封存分類不列出。
3. 儲存：改金額為 `85`、備註、分類後按「儲存變更」→ `updateTransaction(id, { ledger_id, category_id, amount: 85, occurred_on, note })`，之後呼叫 `onClose`。
4. 金額清空時「儲存變更」停用；輸入非數字字元會被忽略。
5. 改帳本：分類清空、「儲存變更」停用；選新帳本的分類後送出的 `ledger_id` 是新帳本。只有一本帳本時沒有帳本欄。
6. 刪除二次確認：第一次按「刪除」不呼叫 API，按鈕變「確定刪除？」；再按呼叫 `deleteTransaction(id)` 與 `onClose`。
7. 失敗：`updateTransaction` 丟 `TypeError('Failed to fetch')` → `role="alert"`「伺服器暫時無法連線，修改內容已保留」，面板不關閉。
8. Esc（`cancel` 事件）與「關閉」按鈕呼叫 `onClose`。

### C. `Transactions`（`src/pages/Transactions.test.tsx`）
1. 頁首「明細」與「2026 年 11 月」；「下個月」停用。
2. 合計：支出、收入、結餘「+49,815」；結餘為負時用「−」。
3. 「上個月」→ 標籤「2026 年 10 月」，以 `2026-10-01`、`2026-10-31` 查詢；「下個月」可按。
4. 群組下拉只列本月出現過的群組；選「交通」只剩交通的交易；合計不變。
5. 搜尋「早餐」比對備註、「捷運」比對分類名；大小寫不分。
6. 無結果顯示空狀態文字。
7. 點交易開啟編輯面板。
8. 共用帳本顯示記錄者；個人帳本不顯示。
9. 載入失敗顯示 `role="alert"` 錯誤列。

### D. `RouteList`（補案例）
1. `showCreator` 時第二行為「早餐店 · 小明」；有 `recurring_rule_id` 時加「週期」。

## 4. 切片

| 切片 | 內容 | 測試 |
|---|---|---|
| 1 | `totals.ts`、`errors.ts`；`Charts` 改用 `sumTotals`；`Home` 改用 `isNetworkError` | A |
| 2 | `RouteList` 記錄者與週期 | D |
| 3 | `TransactionSheet`、`sheet.css`、dialog polyfill；`Home` 改用；刪除 `TransactionDialog` | B |
| 4 | `Transactions` 重寫、`transactions.css`、刪除舊 CSS | C |
| 5 | 截圖比對（390×844、1280×800；淺色、深色、共用帳本）、UI-SPEC 修正、P3 報告、HANDOFF 更新 | — |

## 5. 驗證
- `npm run lint && npm run typecheck && npm test && npm run build`。
- CSS 變數 grep（HANDOFF 的做法）。
- 截圖：scratchpad 的 Playwright 腳本，假 session 加攔截 Supabase 請求（`p2-report.md` 的做法）。
- 完成條件：A3 以測試證明明細與本月頁使用同一個合計函式且結果一致；P4 的本月頁必須沿用 `sumTotals`。

## 6. 主 session 自我審查（2026-12-03）

已對照 UI-SPEC 第 6、10、11 節、原型 `txScreen()`、`sheetHtml()`、現行 `Transactions.tsx`、`TransactionDialog.tsx`、`RouteList.tsx`、`api.ts`、`get_period_summary` 確認。修正已寫入上文：

| # | 問題 | 處理 |
|---|---|---|
| Q1 | 原實作的合計用篩選後的交易計算，和本月頁不會一致 | T2 改為整月 |
| Q2 | 新版面沒有顯示記錄者，違反 SPEC.md「每筆交易顯示記錄者」 | T5 |
| Q3 | 舊對話框遇到已封存的目前分類，會自動改選第一個分類，使用者不察覺就存錯 | T6 保留並標示「（已封存）」 |
| Q4 | 舊對話框改帳本時自動選第一個分類，同樣可能存錯 | T6 改為清空並要求重選 |
| Q5 | jsdom 沒有 `showModal`，測試無法開啟面板 | T8 polyfill |
| Q6 | 10 節沒有關閉按鈕，桌機鍵盤以外的使用者只能點遮罩 | T6 加關閉按鈕並補 UI-SPEC |

其他確認過、不需修改的事項：
- `updateTransaction` 已 trim 備註並把空字串轉 null。
- `fetchTransactionsRange` 已依日期、建立時間新到舊排序，`RouteList` 直接使用。
- 收支別在 `fetchTransactionsRange` 與 `get_period_summary` 都取自分類群組，所以 A3 的一致性在資料來源層面也成立。
- 改帳本後交易會從目前帳本的列表消失，invalidate `transactions` 即可，不需特別處理。
