# P5 完成報告：設定與管理頁面 + 舊樣式清除（2026-12-17）

P5 程式與舊樣式清理完成。lint、typecheck、21 個測試檔共 126 個測試、build 全部通過；初始 JS 164.6 KB gzip（與 P4 相同），CSS 縮減至 25.2 KB（5.8 KB gzip）。

## 完成條件（UI-SPEC 12.1d）

| 條件 | 結果 | 證據 |
|---|---|---|
| 現有功能全部可用 | 通過 | 設定首頁（三組面板、即時數量、CSV 匯出、外觀切換、登出）、分類管理（收支切換、新增群組與選色、群組與分類改名／排序／封存還原、新增分類）、預算設定（含未來月份切換、新增／更新／移除）、週期性項目（列表、立即補齊、暫停／啟用、刪除、新增）、帳本管理（切換、建立共用帳本、改名、二次確認刪除、成員邀請與移除）、白名單（管理員權限檢查、新增、移除、5 人上限）皆有單元測試覆蓋 |
| 刪除舊樣式與過渡別名 | 通過 | `src/components/Slip.tsx` 已刪除；`src/styles/tokens.css` 過渡別名與 `--warn` 已刪除；`src/style.css` 刪減 1,000+ 行舊樣式；CSS 變數 grep 未定義僅剩 inline 設定的 `--c` |

## 切片與 commit

| 切片 | 內容 | Commit | 測試 |
|---|---|---|---|
| 1 | P5 計畫、`src/styles/settings.css`、`Settings.tsx` 重寫 | `1dd784d` | A × 5 |
| 2 | `Categories.tsx` 重寫 | `3f6414e` | B × 4 |
| 3 | `MonthBar` `allowFuture`、`Budgets.tsx` 與 `RecurringSettings.tsx` 重寫 | `483d5e9` | C（預算、週期）× 2 |
| 4 | `LedgersSettings.tsx` 與 `WhitelistSettings.tsx` 重寫 | `fa745af` | C（帳本、白名單）× 4 |
| 5 | `NotFound.tsx`、`AppRoutes.tsx`、`RequireAuth.tsx`、`Layout.tsx`、`shell.css` 清理；刪除 `Slip.tsx`、`tokens.css` 過渡別名、`style.css` 舊樣式 | `9c8ca59` | 全套 21 檔 126 測試 + CSS grep |
| 6 | UI-SPEC 修正、本報告、HANDOFF 更新 | 本 commit | — |

## 驗證

| 項目 | 結果 |
|---|---|
| `npm run lint`、`npm run typecheck` | 通過 |
| `npm test` | 21 個檔案、126 個測試通過 |
| `npm run build` | 通過；初始 JS 合計 164.6 KB（gzip -9）；設定與各子頁皆為 lazy chunk |
| CSS 變數 grep | 未定義的只有 inline 設定的 `--c`；零過渡別名殘留 |

## 與計畫的差異
- 切片 5 額外清除了 `shell.css` 殘留的 `var(--accent)` 以及 `RequireAuth.tsx`、`Layout.tsx` 中原本依賴舊 CSS 的 `.phone-container`、`.slip-empty`、`.sheet-empty`，全部改用 `.page` 與 `.empty-box`。

## 已知限制
- 設定頁與各子頁尚未做實機／Playwright 截圖比對（本機可於 P7 收尾審查時與深色模式一併檢視）。
- 深色模式下選中分類按鈕白字對比度留待 P7 處理。
