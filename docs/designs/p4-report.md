# P4 完成報告：本月頁（2026-12-04）

P4 程式完成。lint、typecheck、14 個測試檔共 111 個測試、build 全部通過；初始 JS 164.6 KB gzip（P3 為 164.4 KB）。12.1d 的完成條件分兩半：「與明細一致」已以共用函式與測試驗證；「與 SQL 查詢一致」需要有真實資料的資料庫，本機做不到，下方附上 SQL，請擁有者比對。

## 完成條件（UI-SPEC 12.1d）

| 條件 | 結果 | 證據 |
|---|---|---|
| 數字與明細一致 | 通過 | 本月頁與明細查同一個 query key 的交易，合計都用 `sumTotals`；`Month.test.tsx` C2 的「共 1,300」等於 `sumTotals(交易).expense`；預算面板的已用金額同樣取自這份交易 |
| 數字與 SQL 查詢一致 | 待擁有者驗證 | 用下方 SQL 在 Supabase 查同一帳本、同一月份，與本月頁的「共 X」、各群組金額、預算面板「已用」比對 |

```sql
-- 換成要比對的帳本 id 與月份
select cg.name as group_name, sum(t.amount) as expense
from public.transactions t
join public.categories c on c.id = t.category_id
join public.category_groups cg on cg.id = c.group_id
where t.ledger_id = '<ledger-id>'
  and cg.kind = 'expense'
  and t.occurred_on between '2026-11-01' and '2026-11-30'
group by cg.name
order by expense desc;
-- 各列加總 = 「支出分布」的「共 X」= 明細的「支出」= 預算面板的「已用」
```

## 切片與 commit

| 切片 | 內容 | Commit | 測試 |
|---|---|---|---|
| 1 | P4 計畫、`src/lib/trend.ts` | `907e920` | A × 7 |
| 2 | `BudgetPanel`、`MonthBar`、`useMonthCursor`、`loadErrorText` 抽出；記帳頁與明細頁改用 | `6c972f7` | B × 6，回歸 |
| 3 | `Month` 重寫、`TrendChart`、`month.css`；刪除 `Charts.tsx` 與 35 個只有它使用的 class | `ea57e56` | C × 7 |
| 4 | 截圖後修正：趨勢圖最後一個 X 軸標籤被裁切 | `b695eb1` | 截圖 |
| 5 | UI-SPEC 修正、本報告、HANDOFF 更新 | 本 commit | — |

## 驗證

| 項目 | 結果 |
|---|---|
| `npm run lint`、`npm run typecheck` | 通過 |
| `npm test` | 14 個檔案、111 個測試通過 |
| `npm run build` | 通過；初始 JS 合計 164.6 KB（gzip -9）。本月頁是 lazy chunk，不算在初始 JS |
| CSS 變數 grep | 未定義的只有 inline 設定的 `--c` |
| 截圖 | `.impeccable/review/p4/`（不進 repo）：390×844、1280×800／1400，淺色與深色，共用帳本，週／月／年，上個月；記帳頁桌機右欄回歸 |

截圖方式同 P2、P3。腳本另外模擬 `get_period_series`：11 月由示範交易計算，之前的月份用原型 `TREND` 的數字。

比對結果：
- 預算面板、進度線、超支列、堆疊條與圖例、趨勢折線與站點、最新一點的數值、`39k` 刻度與原型 `monthScreen()` 一致。
- 共用帳本整頁換成琥珀色（進度條、折線、站點）。
- 「上個月」：標題「10 月預算」、「已結束」、沒有進度線，趨勢終點為 10 月。截圖中 10 月的預算與分布數字和 11 月相同，是因為腳本的假資料不看日期範圍；App 以 10 月範圍查詢已由 C5 驗證。
- 記帳頁桌機右欄改用 `BudgetPanel` 後外觀不變。

## 與計畫的差異
- `trendPoints` 多一個參數 `today`，用來判斷最後一年是否標「至今」，讓函式保持純函式。
- `useMonthCursor` 放在獨立檔案：與元件放同一檔時，react-refresh 的 lint 規則會警告。
- 截圖發現最後一個 X 軸標籤「2026 至今」超出 viewBox；改為靠右對齊到右側內距內（切片 4）。
- 測試 C3 的刻度預期值從 `39k` 改為 `44k`：上限是最大值 × 1.12（39,200 → 43,904），與原型算法一致。

## 移除的功能（依 UI-SPEC 7.4，2026-12-02 已決定）
- 舊圖表頁的收入圖、收支對照、圓餅圖點擊下鑽到分類、明細表格、週／年的期間合計。CSV 匯出在設定頁，不受影響。

## 已知限制
- 年趨勢的查詢起點固定為 2000-01-01；更早的資料不會出現。
- 預算面板顯示的是該月生效的預算（`fetchEffectiveBudgets`），與舊預算頁相同。
- `Budgets.tsx`（`/settings/budgets`）與設定類頁面仍用舊樣式，P5 改寫。
