# P4 計畫：本月頁

上層規格：`docs/UI-SPEC.md` 第 7 節、11 節、12.1d（P4 完成條件：數字與明細、SQL 查詢結果一致）。原型：`artifacts/app.html` 的 `monthScreen()`、`budgetPanel()`、`trendChart()` 與 `.stack`、`.legend-row`、`.chart` 樣式。

## 1. 範圍

| 項目 | 內容 |
|---|---|
| 本月頁 | 頁首與月份切換、預算面板（7.1）、支出分布（7.2）、支出趨勢（7.3），取代暫時的 `Month.tsx` |
| 共用元件 | `BudgetPanel` 從 `Home.tsx` 抽出，記帳頁用 `compact`，本月頁用完整版；`MonthBar` 從 `Transactions.tsx` 抽出 |
| 趨勢資料 | 純函式模組 `src/lib/trend.ts`：期間範圍、分桶、座標軸標籤 |
| 刪除 | `src/pages/Charts.tsx`、暫時的 `Month.tsx` 內容，以及只有 `Charts` 使用的 CSS |

不在範圍：
- 預算編輯頁 `/settings/budgets`（P5）。`Budgets.tsx` 保留，它仍使用的舊樣式留到 P5。
- 收入圖表（7.4 已決定移除）。

## 2. 決策

### M1. 資料來源
- 預算面板與支出分布用本月交易（`fetchTransactionsRange`，與明細、記帳頁同一個 query key，共用快取）、`fetchEffectiveBudgets`、`fetchCategories`（預算列需要沒有交易的群組名稱與顏色）。
- 總支出用 `sumTotals(transactions).expense`，所以「共 X」與明細的「支出」必然相同。
- 支出趨勢用 `get_period_series`（7.3「沿用 M4 的 RPC」）。

### M2. 月份切換
- 與明細相同，抽成 `MonthBar`（`year`、`month`、`onShift(delta)`）；目前月份時「›」停用。明細頁改用它。
- 切換月份影響全部三個面板：預算面板與分布顯示該月；趨勢以該月為終點（M5）。

### M3. `BudgetPanel`
- props：`year`、`month`、`budgets`、`transactions`、`categories`、`compact`、`loading`。
- 內部邏輯沿用 `Home.tsx` 的 `budgetLines`：整本預算用 `group_id`、`category_id` 都是 null 的那筆；群組預算以群組支出計，分類預算以分類支出計。
- 本月：標題右側「還有 N 天」，N = 本月天數 − 今天日期；進度線位置 = 今天日期 ÷ 本月天數。
- 過去的月份（UI-SPEC 未定義，此為本計畫決定）：右側「已結束」；不畫進度線；進度說明只留左側「已用 X%」。`aria-label` 只寫「已用 N%」。
- 預算列：使用率由高到低。`compact` 取前 3 列並加「看本月全部」；完整版列出全部、不加按鈕。
- 沒有任何預算：「尚未設定預算」與連到 `/settings/budgets` 的「設定預算」。（記帳頁原文字「尚未設定本月預算」改為共用文字，同步改測試）
- 超支沿用 P2：大數字改「超支 X」用 `--over`，進度條 `--over`；預算列 `--over-tint` 背景與「超支 X」標籤。

### M4. 支出分布
- 只計支出。依群組加總，金額 0 的群組不列。依金額由大到小。
- 標題右側「共 {總支出}」。堆疊條 `role="img"`，`aria-label`「各群組支出比例」。
- 圖例列：色塊、群組名、百分比（小數 1 位）、金額粗體。
- 沒有支出：「這個月還沒有支出」。

### M5. 支出趨勢（`src/lib/trend.ts`）
- 終點日 `anchor`：本月是今天；過去的月份是該月最後一天。
- `trendRange(mode, anchor)` 回傳 `{ start, end, bucket }`：
  - 週：週一為一週開始。終點週是 `anchor` 所在的週；起點是往前 7 週的週一。`bucket = 'day'`，`end = anchor`。
  - 月：`anchor` 所在月往前 5 個月的 1 日到 `anchor`，`bucket = 'month'`。
  - 年：`2000-01-01` 到 `anchor`，`bucket = 'month'`（RPC 只回傳有資料的月份，不會產生 300 個空桶）。
- `trendPoints(mode, rows, anchor, today)` 把 RPC 列分桶並補 0，回傳 `{ key, label, value }[]`：
  - 週：8 點，標籤是週一的 `M/D`。
  - 月：6 點，標籤 `M月`。
  - 年：從最早有資料的年份到 `anchor` 年；沒有資料時只有 `anchor` 年一點。標籤 `YYYY`；`anchor` 是今天時，最後一年標籤為「2026 至今」。
- `axisValue(n)`：`n >= 10000` 寫成 `Math.round(n / 1000) + 'k'`，否則千分位。
- 圖表：
  - 期間分段控制「週／月／年」，預設「月」，`aria-label`「期間」。
  - viewBox：容器寬度小於 700px 為 360×200，否則 640×220。以 `ResizeObserver` 量容器寬度；沒有 `ResizeObserver` 時用 360×200。
  - 上限 = 最大值 × 1.12；全部為 0 時上限 1，避免除以 0。只有一點時畫在中間，不畫折線。
  - `role="img"`，`aria-label`「支出趨勢：」加上各點「標籤 金額」，以「、」連接。
- query key 以 `['charts', 'series', ...]` 開頭，交易寫入時已會 invalidate `charts`。

### M6. 載入與錯誤
- 各面板載入中顯示「載入中...」。
- 交易、預算或趨勢任一載入失敗，頁面頂端 `role="alert"`。錯誤文字函式從 `Transactions.tsx` 移到 `src/lib/errors.ts` 的 `loadErrorText(err, what)`：網路錯誤「伺服器暫時無法連線」，其他「{what}載入失敗：{訊息}」。

### M7. 樣式
- 新檔 `src/styles/month.css`：`.stack`、`.legend-row`、`.chart`。預算面板樣式已在 `panels.css`。
- 刪除只有 `Charts.tsx` 使用的規則（實作時以 grep 確認）。

## 3. 測試 seam 與案例

只在邊界 mock `src/lib/api`（`fetchTransactionsRange`、`fetchEffectiveBudgets`、`fetchCategories`、`fetchPeriodSeries`）。今天固定為 2026-11-28（週六）。

### A. `trend`（`src/lib/trend.test.ts`）
1. 週：`anchor` 2026-11-28 → `start` 2026-10-05、`end` 2026-11-28、`bucket` day；分桶後 8 點，標籤 `10/5` … `11/23`；跨週的日資料加進對的週。
2. 月：`start` 2026-06-01、`bucket` month；6 點，標籤 `6月` … `11月`；缺的月份補 0。
3. 年：資料有 2024、2026 → 三點 2024、2025（0）、「2026 至今」；`anchor` 是過去的月底時最後一點標籤為 `2026`；沒有資料時一點。
4. `axisValue`：39,200 → `39k`；9,800 → `9,800`。

### B. `BudgetPanel`（`src/components/BudgetPanel.test.tsx`）
1. 本月：剩餘大數字、「還有 2 天」、`aria-label`「已用 N%，今天的進度線在 93%」、「今天進度 93%（照進度應用 X）」。
2. 完整版列出全部預算列，依使用率排序，超支列在最前且有「超支 X」。
3. `compact` 只有 3 列與「看本月全部」。
4. 過去月份：「已結束」，沒有進度線與今天進度。
5. 沒有預算：「尚未設定預算」與連到 `/settings/budgets` 的連結。

### C. `Month`（`src/pages/Month.test.tsx`）
1. 頁首「本月」、「2026 年 11 月」；「下個月」停用。
2. 支出分布：「共 X」等於 `sumTotals(交易).expense`；圖例依金額排序、百分比小數 1 位；不含收入群組。
3. 趨勢預設「月」：以 `2026-06-01`、`2026-11-28`、`month` 呼叫 `fetchPeriodSeries`；圖的 `aria-label` 含 `11月 X`。
4. 切到「週」：以 `2026-10-05`、`day` 呼叫。
5. 「上個月」：預算面板標題「10 月預算」與「已結束」；交易以 10 月範圍查詢；趨勢終點為 `2026-10-31`。
6. 載入失敗顯示 `role="alert"`。

### D. 回歸
- `Home.test.tsx` 的桌機右欄案例改用新的空狀態文字，其餘不變。
- `Transactions.test.tsx` 全部通過（`MonthBar` 抽出後行為不變）。

## 4. 切片

| 切片 | 內容 | 測試 |
|---|---|---|
| 1 | `trend.ts` | A |
| 2 | `BudgetPanel`、`MonthBar` 抽出；`Home`、`Transactions` 改用；`loadErrorText` | B、D |
| 3 | `Month` 重寫、`month.css`；刪除 `Charts.tsx` 與其 CSS | C |
| 4 | 截圖（390×844、1280×800；淺色、深色、共用帳本、週／年）、UI-SPEC 修正、P4 報告、HANDOFF | — |

## 5. 驗證
- `npm run lint && npm run typecheck && npm test && npm run build`；CSS 變數 grep。
- 截圖：scratchpad 的 Playwright 腳本，攔截 Supabase 請求；`get_period_series` 由腳本依示範交易計算。
- 完成條件：
  - 與明細一致：C2 以同一份交易證明「共 X」等於明細的支出；兩頁共用 `sumTotals`。
  - 與 SQL 一致：本機無法連到有資料的資料庫，報告附上 SQL 查詢，由擁有者在 Supabase 上比對。

## 6. 主 session 自我審查（2026-12-04）

已對照 UI-SPEC 第 7 節、原型 `monthScreen()`、`budgetPanel()`、`trendChart()`、現行 `Home.tsx`（預算面板）、`Charts.tsx`、`api.ts`、`get_period_series` 確認。修正已寫入上文：

| # | 問題 | 處理 |
|---|---|---|
| Q1 | 7.1 只定義本月；切到過去月份時「還有 N 天」與進度線沒有意義 | M3 定義過去月份的顯示 |
| Q2 | 年趨勢「所有年份」需要最早年份，但沒有現成 API | M5 用很早的起點加 month 分桶；RPC 只回傳有資料的月份 |
| Q3 | 全部為 0 或只有一點時，原型的算法會除以 0 | M5 上限至少 1；一點時不畫折線 |
| Q4 | 趨勢要用 7.3 的 RPC，分布若改用 `get_period_summary` 會多一個資料來源 | M1 分布用交易，與明細同源；趨勢用 RPC |
| Q5 | 記帳頁與本月頁的預算面板若各寫一份會分歧 | M3 抽成共用元件 |

其他確認過、不需修改的事項：
- `get_period_series` 的收支別取自分類群組，與交易的 `kind` 一致。
- 交易寫入、編輯、刪除都會 invalidate `transactions`、`budgets`、`charts`，三個面板都會更新。
- CSV 匯出在設定頁，刪除 `Charts.tsx` 不會失去功能；舊圖表頁的收入圖、分類下鑽、表格依 7.4 移除。
