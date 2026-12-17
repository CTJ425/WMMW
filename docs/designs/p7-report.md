# P7 完成報告：收尾與合併主線（2026-12-17）

捷運指標系統改版前端收尾完成。因擁有者決定暫緩 P6（自架 Supabase 與備份還原演練），目前仍沿用 Supabase Cloud，因此刻意保留 `.github/workflows/keepalive.yml` 與 `docs/SPEC.md` 第 7 節設定，避免 Cloud 專案休眠或遺失連線資訊。

## 收尾項目

| 項目 | 結果 | 說明 |
|---|---|---|
| 深色模式對比修正 | 完成 | `src/styles/entry.css` 的 `.cat[aria-pressed="true"]` 文字與色塊改用 `var(--income-ink)`（淺色 `#FFFFFF`、深色 `#0B0D10`），修正深色模式下亮群組色對比不足問題（提升至 WCAG AA ≥ 5.5:1） |
| 錯誤提示與動態偏好 | 完成 | 補齊 `entry.css` 的 `.save-wrap .form-error` 樣式（原依賴舊 `style.css`）；`entry.css`（`.remain-row`）與 `panels.css`（`.btn.primary`）補齊 `prefers-reduced-motion: reduce` |
| 重寫 `DESIGN.md` | 完成 | 取代舊藍圖設計系統，完整記錄捷運指標系統 token 三層架構、字體、版面、元件與無障礙規則 |
| `keepalive.yml` 與 Cloud | 刻意保留 | 待日後執行 P6 自架遷移後再移除 `keepalive.yml` 並停用 Cloud |

## 驗證

| 項目 | 結果 |
|---|---|
| `npm run lint`、`npm run typecheck` | 通過 |
| `npm test` | 21 個檔案、126 個測試通過 |
| `npm run build` | 通過；初始 JS 164.6 KB gzip（上限 200 KB） |
| CSS 變數 grep | 未定義僅剩 inline `--c` |
