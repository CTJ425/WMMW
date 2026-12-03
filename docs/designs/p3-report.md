# P3 完成報告：明細頁與編輯面板（2026-12-03）

P3 完成。lint、typecheck、11 個測試檔共 91 個測試、build 全部通過；初始 JS 164.4 KB gzip（P2 為 164.8 KB）。12.1d 的完成條件「月合計與本月頁數字一致」以共用函式與一致性測試驗證；P4 的新本月頁必須沿用同一個函式。

## 完成條件（UI-SPEC 12.1d）

| 條件 | 結果 | 證據 |
|---|---|---|
| 月合計與本月頁數字一致 | 通過（以現行本月頁） | 明細與 `Charts` 都用 `sumTotals`（`src/lib/totals.ts`）；`totals.test.ts` A3 以同一組資料的交易列與 `get_period_summary` 形狀的列計算，結果相同；兩者的收支別都取自分類群組 |

## 切片與 commit

| 切片 | 內容 | Commit | 測試 |
|---|---|---|---|
| 1 | P3 計畫、`totals.ts`、`errors.ts`；`Charts` 改用 `sumTotals` | `f7d6615` | A × 3 |
| 2 | `RouteList` 第二行加記錄者與「週期」 | `2821ef2` | D × 1 |
| 3 | `TransactionSheet`、`sheet.css`、`--sheet-shadow` token、jsdom dialog polyfill；刪除 `TransactionDialog` 與其 CSS | `55d7e08` | B × 9 |
| 4 | `Transactions` 重寫、`transactions.css`、刪除舊篩選列 CSS | `3c86ab5` | C × 11 |
| 5 | 截圖、UI-SPEC 修正、本報告、HANDOFF 更新 | 本 commit | — |

## 驗證

| 項目 | 結果 |
|---|---|
| `npm run lint`、`npm run typecheck` | 通過 |
| `npm test` | 11 個檔案、91 個測試通過 |
| `npm run build` | 通過；初始 JS 合計 164.4 KB（gzip -9） |
| CSS 變數 grep | 未定義的只有 inline 設定的 `--c`（`Home` 分類按鈕）；`--cat-color` 隨 `TransactionDialog` 一起移除 |
| 截圖 | `.impeccable/review/p3/`（不進 repo）：明細 390×844、360×740、1280×800，淺色與深色，共用帳本，搜尋中；編輯面板手機與桌機、刪除確認狀態 |

截圖方式同 P2（`p2-report.md`）：scratchpad 的 Playwright 腳本、假 session、攔截 `*.supabase.co`。示範資料加了第二位成員，以確認共用帳本顯示記錄者。

比對結果：
- 頁首、月份切換、三欄合計、1:1.3 篩選列、路線與站點、交易列與原型 `txScreen()` 一致；「›」在 11 月停用。
- 編輯面板：手機由底部滑出、有把手與 45% 遮罩；桌機置中、無把手。欄位順序與 1:2 按鈕列與原型 `sheetHtml()` 一致，多了帳本欄與關閉按鈕（UI-SPEC 10 節已補）。
- 共用帳本的交易第二行顯示「備註 · 記錄者」。

## 與計畫的差異
- 群組下拉的排序用 `localeCompare('zh-Hant')`，ICU 的 zh-Hant 定序是筆畫序（交通、餐食、薪資），不是注音序。測試依實際定序修正。
- `.icon-btn`、`.vh` 放在 `panels.css`（多頁共用），不放 `transactions.css`。
- 新增 `--sheet-shadow` token（淺色與兩個深色分支），值取自原型。

## 已知限制
- 編輯面板的日期欄沿用原生日期輸入，顯示格式依瀏覽器語系（截圖環境為 en-US，顯示 `11/27/2026`）；手機實機上是系統日期選擇器。
- 編輯儲存或刪除後沒有 toast（10 節未要求）；交易從列表更新或消失即為回饋。
- 改帳本後交易從目前帳本的列表消失，沒有提示移到哪本帳本。
- `Charts`、`Budgets` 仍使用舊的 `month-pager`、`summary-*` 樣式，P4 改寫時一併刪除。

## 需要擁有者實機驗證
1. 手機上編輯面板由底部滑出，點遮罩可關閉；iOS 有避開底部安全區。
2. 編輯面板開啟時背景不會捲動；鍵盤彈出時欄位不被遮住。
