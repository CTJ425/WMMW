# P2 計畫：記帳頁與數字鍵盤

上層規格：`docs/UI-SPEC.md` 第 5 節、12.1b（連線錯誤）、12.1d（P2 完成條件）。原型：`artifacts/app.html` 的 `entryPanel()`、`homeScreen()`、`routeList()`、`budgetPanel()`。

## 1. 範圍

| 項目 | 內容 |
|---|---|
| 記帳面板 | 本月剩餘列、金額列、分類區、日期／備註列、數字鍵盤、儲存按鈕（5.1–5.5） |
| 算式 | 純函式模組 `src/lib/amountExpr.ts`（5.3） |
| 儲存與回饋 | 寫入、清空、toast、復原、5 秒與 1.8 秒消失、失敗保留輸入（5.4） |
| 桌機右欄 | 精簡預算面板（前 3 列加「看本月全部」）、最近 6 筆交易的路線列表（5.6） |
| 共用元件 | `RouteList`（P3 明細沿用）、`BudgetPanel`（P4 本月沿用，P2 只用 `compact`） |
| 連線錯誤 | 寫入或復原因網路失敗時顯示「伺服器暫時無法連線」，保留輸入 |

不在範圍：
- 編輯面板的新樣式（P3）。點交易仍開啟現有的 `TransactionDialog`。
- 本月頁的完整預算面板與圖表（P4）。

## 2. 決策

### E1. 金額顯示用 `<output>`，不用輸入框
- 原型的金額是 `<output aria-live="polite">`。輸入來源只有螢幕鍵盤與實體鍵盤。
- 因為沒有輸入框，觸控裝置不會跳出系統鍵盤，5.3 的 `inputmode="none"` 與 `isTouchPointer` 判斷不再需要。切片最後修正 UI-SPEC 5.3。
- `<output>` 有 `aria-label="金額"`。

### E2. 算式規則（`amountExpr.ts`）
- 內部字串只含 `0-9`、`+`、`-`。顯示時運算符換成 `−`（U+2212），數字加千分位。
- `press(expr, key)`，`key` 為 `0`–`9`、`00`、`+`、`-`、`back`、`clear`、`=`：
  - 數字、`00`：整個算式的數字總數（不含運算符）最多 9 位，超過則不變。目前這段數字是 `0` 時，以新輸入取代（`00` 取代後仍為 `0`）。算式為空時按 `00` 得到 `0`。
  - `+`、`-`：算式不為空且最後一個字元不是運算符時才附加。
  - `back`：刪除最後一個字元；`clear`：清空。
  - `=`：以 `String(evaluate(expr))` 取代；空算式維持空。
- `evaluate(expr)`：忽略結尾的運算符，由左到右加減；結果小於 0 時為 0；空算式為 0。
- `hasOperator(expr)`：去掉結尾運算符後仍含運算符。
- 9 位上限讓結果不會超過 999,999,999，不另外截斷。
- 與舊實作的差異：舊版只允許一個運算符，第二個運算符會先求值。新版依原型，允許連續加減。

### E3. 分類選取
- 不自動選第一個分類（舊實作會），依 5.4，「金額 > 0 且已選分類」才能儲存。
- 切換支出／收入、切換帳本時清除選取。
- 分類依群組分段：段標題是群組色塊加群組名。只列未封存的群組與分類，順序沿用 `fetchCategories` 的排序。

### E4. 本月剩餘列
- 整本預算：`fetchEffectiveBudgets` 中 `group_id` 與 `category_id` 都是 null 的那一筆。
- 本月支出：本月交易中 `kind === 'expense'` 的金額總和。
- 有整本預算：左「本月剩餘」，右「**剩餘** / 總預算」。超支時左側改「本月超支」，粗體數字為超支金額，用 `--over` 色。（UI-SPEC 未定義超支，此為本計畫決定）
- 沒有整本預算：左「本月支出」，右側粗體為支出總額。

### E5. 儲存
- 按下儲存時，若算式含運算符，以求值結果寫入，不先要求按 `=`。
- 寫入後：
  - 清空金額、分類、備註；保留日期與支出／收入。
  - 以伺服器回傳的交易列立即插入本月交易的快取（`setQueryData`），再 invalidate `transactions`、`budgets`、`charts`。
  - 不做送出前的樂觀插入：復原需要伺服器產生的 id。5.4 的「立即更新」以「回應後立即更新快取」達成。
- toast：「已記入{帳本名稱}：{分類} {金額}」，附「復原」。5 秒後消失。新的 toast 取代舊的並重新計時。
- 「復原」：呼叫 `deleteTransaction(id)`；成功後 toast 改「已復原」，1.8 秒後消失，並 invalidate 同樣三個 key。失敗時 toast 改「復原失敗，請到明細刪除」，5 秒後消失。
- 寫入失敗：保留所有輸入，在儲存按鈕上方以 `role="alert"` 顯示錯誤。
  - 網路錯誤（`TypeError`，或訊息含 `Failed to fetch`、`NetworkError`、`Load failed`）：「伺服器暫時無法連線，輸入內容已保留」。
  - 其他錯誤：顯示錯誤訊息。
- 離線（`isOffline`）時儲存按鈕停用（沿用現行）；Layout 的離線橫幅照常顯示。
- 儲存中按鈕文字不變、停用，避免重複送出。

### E6. 實體鍵盤
- 在 `document` 監聽 `keydown`；焦點在 `input`、`select`、`textarea` 或 contenteditable 時不處理；有修飾鍵（Ctrl、Meta、Alt）時不處理。
- 處理的鍵：`0`–`9`、`+`、`-`、`Backspace`、`=`。
- 不處理 `Enter`：焦點在鍵盤按鈕上時，Enter 會觸發該按鈕，若再當成 `=` 會重複。
- 不處理 `Escape`：5.3 規定 Esc 用來關閉選單與面板，不清空金額。

### E7. 日期欄
- `<label>` 內是日曆圖示、顯示文字（「今天」或「11/27（週五）」）與覆蓋在上方的透明 `<input type="date">`（沿用現有 `native-date-input` 做法）。
- 日期 input 的 `max` 不設限（可補記未來的帳，沿用現行）。

### E8. 桌機右欄（≥1024px）
- 版面依 5.6。手機不渲染右欄的視覺（CSS 隱藏），但 DOM 中存在；為了避免手機多抓資料，右欄使用的資料與左欄相同（本月交易、預算、分類），不新增查詢。
- 精簡預算面板：
  - 標題「{M} 月預算」，右側「還有 N 天」，N = 本月天數 − 今天日期（原型 11/28 顯示「還有 2 天」）。
  - 有整本預算：大字剩餘（超支時為「超支 X」，`--over`），小字「剩餘 · 已用 X / Y」；進度條 `--line`，超支 `--over`；進度線位置 = 今天是本月第幾天 / 本月天數。
  - 下方列出非整本的預算列，依「已用 / 預算」由高到低，取前 3 列：色塊、名稱、超支標籤、「已用 / 預算」、進度條。
  - 底部右側按鈕「看本月全部」連到 `/month`。
  - 沒有任何預算：顯示「尚未設定本月預算」，連結「設定預算」到 `/settings/budgets`。
- 最近交易：標題「最近交易」，右側「看全部明細」連到 `/transactions`；內容為本月最近 6 筆的 `RouteList`；沒有交易時顯示「本月還沒有記錄」。
- 新存的交易在列表中以 `clip-path` 展開（6 節）。

### E9. `RouteList` 元件
- props：`transactions`（已依日期、建立時間新到舊排序）、`today`、`newId?`、`onSelect(tx)`、`emptyText`。
- 依 6 節：日期分站、今天的站點樣式、小計（只有支出「支出 X」；淨額為正「結餘 +X」；淨額為負但有收入時「支出 X」以淨支出表示）、交易列。
- 每筆交易是 `<button>`，accessible name 包含分類、備註、金額。

### E10. 樣式
- 新檔 `src/styles/entry.css`（記帳面板、分類、鍵盤、日期備註）、`src/styles/panels.css`（`.panel`、`.btn`、`.seg`、`.field`、路線列表、預算面板）。由 `style.css` 匯入。
- 刪除 `style.css` 中只有舊 `Home` 使用的規則（實作時以 grep 確認每個 class 只出現在 `Home.tsx` 與 `NumericKeypad.tsx`），並刪除 `NumericKeypad.tsx`。
- 手機：`.home` 高度 100%，記帳面板 flex column，分類區 `flex: 1` 捲動，其餘固定，達成 390×844 不捲動即可儲存。
- 桌機鍵盤鍵高 40px（5.3）。

## 3. 測試 seam 與案例

只在邊界 mock：`src/lib/api`（`fetchCategories`、`fetchTransactionsRange`、`fetchEffectiveBudgets`、`createTransaction`、`deleteTransaction`）。`Home` 以 `renderWithProviders` 加上提供 `LedgerOutletContext` 的父路由渲染。

### A. `amountExpr`（`src/lib/amountExpr.test.ts`）
1. 依序按 `1 2 0` 得 `120`。
2. 開頭 `0` 被取代：`0` 後按 `5` 得 `5`；空算式按 `00` 得 `0`。
3. 數字總數上限 9 位：`123456789` 再按 `1` 不變；`12345+6789` 再按 `0` 不變。
4. 運算符：空算式按 `+` 不變；`12+` 再按 `-` 不變；`12` 按 `-` 得 `12-`。
5. `back` 刪最後一字；`clear` 清空。
6. `evaluate`：`120+65` = 185；`100-30+5` = 75；`50-80` = 0；`12+` = 12；空 = 0。
7. `=`：`120+65` 變 `185`；`50-80` 變 `0`。
8. `hasOperator`：`12+3` 為 true；`12+` 為 false；`12` 為 false。
9. 顯示：`formatExpr('1200+65')` 為 `1,200+65`；`formatExpr('1200-65')` 為 `1,200−65`（U+2212）。

### B. `Home`（`src/pages/Home.test.tsx`）
1. 本月剩餘列：總預算 20,000、本月支出 4,500 → 顯示「本月剩餘」「15,500」「/ 20,000」。
2. 沒有整本預算 → 「本月支出」與支出總額。
3. 超支 → 「本月超支」與超支金額。
4. 金額：初始 `0`；按鍵盤 `1 2 0 + 6 5` → 金額顯示 `185`，下一行 `120+65`。
5. 儲存按鈕：名稱「記入 個人帳本」；未選分類或金額 0 時停用；兩者皆有時可按。
6. 儲存：呼叫 `createTransaction({ ledger_id, category_id, amount: 185, occurred_on: 今天, note: '早餐店', created_by: 'u-self' })`；之後金額回到 `0`、分類未選、備註清空；toast「已記入個人帳本：午餐 185」與「復原」按鈕。
7. 復原：呼叫 `deleteTransaction(新 id)`；toast 變「已復原」。
8. toast 5 秒後消失（fake timers）。
9. 寫入失敗（`TypeError('Failed to fetch')`）：`role="alert"` 為「伺服器暫時無法連線，輸入內容已保留」；金額、分類、備註都還在。
10. 切換到收入：清除分類選取，只列收入分類。
11. 實體鍵盤：焦點在 body 時按 `4` `2` → 金額 `42`；焦點在備註欄時按 `4` 只輸入到備註。
12. 沒有分類 → 「尚無分類」與連到 `/settings/categories` 的「前往新增分類」。
13. 日期：預設「今天」；改成 `2026-11-27` 後顯示「11/27（週五）」，儲存時 `occurred_on` 為 `2026-11-27`，且儲存後日期保留。
14. 離線時儲存按鈕停用。
15. 桌機右欄：「最近交易」最多 6 筆；「看全部明細」連到 `/transactions`；「看本月全部」連到 `/month`；預算列最多 3 列，依使用率排序。

### C. `RouteList`（`src/components/RouteList.test.tsx`）
1. 依日期分站，站名 `11/28` 加「今天 · 週六」。
2. 小計：只有支出「支出 225」；含收入且淨額為正「結餘 +51,430」。
3. 收入金額加「+」。
4. 點交易呼叫 `onSelect` 並帶入該筆交易。
5. 空列表顯示 `emptyText`。

## 4. 切片

| 切片 | 內容 | 測試 |
|---|---|---|
| 1 | `amountExpr.ts` | A |
| 2 | `RouteList` 與 `panels.css` 的路線樣式 | C |
| 3 | `Home` 重寫：面板、分類、鍵盤、日期備註、儲存、toast、復原、實體鍵盤、右欄、`BudgetPanel` | B |
| 4 | 刪除舊 CSS 與 `NumericKeypad`；截圖比對（390×844、360×740、1280×800；淺色與深色） | grep、截圖 |
| 5 | UI-SPEC 修正（5.3 `inputmode`、5.4 超支與樂觀更新寫法）、P2 報告 | — |

## 5. 驗證
- `npm run lint && npm run typecheck && npm test && npm run build`。
- CSS 變數 grep。
- 截圖：scratchpad 中的 Playwright 腳本（`playwright-core` 臨時安裝，使用本機快取的 Chromium），在頁面載入前寫入假的 Supabase session，並攔截 `/rest/v1/**` 回傳假資料。腳本與套件都不進 repo。順便補上 P1 報告中「登入後外殼與原型比對」一項。
- 完成條件（12.1d）：390×844 不捲動即可儲存（擁有者實機確認）；算式規則有單元測試；復原會刪除那筆交易；斷網時保留已輸入內容。

## 6. 主 session 自我審查（2026-12-03）

已對照 UI-SPEC 第 5 節、原型 `entryPanel()` 與事件處理、現行 `Home.tsx`、`api.ts`、`format.ts`、`types.ts` 確認。修正已寫入上文：

| # | 問題 | 處理 |
|---|---|---|
| Q1 | E6 原本讓 Esc 清空金額，與 5.3「Esc 關閉選單與面板」衝突 | Esc 不處理 |
| Q2 | Enter 當成 `=` 會和按鈕的 Enter 啟動重複 | 不處理 Enter |
| Q3 | 「還有 N 天」的算法沒寫清楚 | 寫明 N = 本月天數 − 今天日期 |
| Q4 | A9 的期望值寫成問句 | 改成確定值 |
| Q5 | 截圖方式沒有可行方案 | 改用 scratchpad Playwright 腳本 |

其他確認過、不需修改的事項：
- `createTransaction` 已會 trim 備註並把空字串轉 null，`Home` 直接傳輸入值。
- 寫入後要插入快取的交易需要 `category_name`、`group_*`、`kind`、`creator_name`：由選中的分類與目前使用者組出；只在 `occurred_on` 落在本月時插入。
- 切換帳本時，`Home` 不會重新掛載，所以清除分類要靠 `currentLedger.id` 的 effect。
- `TransactionDialog` 從 `lib/api` 匯入其他函式；測試的 `vi.mock` 以 `importOriginal` 展開原模組，再覆寫用到的函式，避免缺少匯出。
- 已知限制：toast 屬於 `Home`，切換到其他頁面時 toast 與復原機會一起消失；`UpdatePrompt` 與記帳 toast 同時出現時位置重疊。兩者都很少發生，P2 接受。
