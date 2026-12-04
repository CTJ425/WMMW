# 交接文件：捷運指標系統改版（2026-12-04，P4 後更新）

給下一個接手的 session 或開發者。先讀本文件，再依「從哪裡開始」的順序讀其他文件。

## 目前狀態

- 分支 `redesign/metro`，**尚未 push，也沒有開 PR**。
- P1（外殼、token、登入、PWA）、P2（記帳頁、數字鍵盤）、P3（明細頁、編輯面板）、P4（本月頁）程式完成，本機驗證通過。
- 最後一次檢查：lint、typecheck、14 個測試檔共 111 個測試、build 全部通過。初始 JS 164.6 KB gzip，上限 200 KB。
- 尚未完成：P5–P7、R1，P4 的「與 SQL 一致」比對，以及 P1–P3 中需要實機或真實登入的驗證。

## 從哪裡開始

| 順序 | 文件 | 用途 |
|---|---|---|
| 1 | `docs/UI-SPEC.md` | UI 規格（唯一依據）；第 12 節是技術棧、階段 P1–P7、風險 |
| 2 | `artifacts/app.html` | 互動原型，視覺與互動的對照來源；`?theme=dark`、`?ledger=family` 可切換 |
| 3 | `docs/designs/p4-report.md` | 最近一次完成報告：驗證方式、與計畫的差異、已知限制；含 SQL 比對查詢 |
| 3b | `docs/designs/p3-report.md` | P3 完成報告 |
| 3a | `docs/designs/p2-report.md` | P2 完成報告；截圖腳本的做法記在這裡 |
| 4 | `docs/designs/p1-report.md` | P1 完成報告 |
| 5 | `docs/designs/p1-shell.md`、`p2-entry.md`、`p3-transactions.md`、`p4-month.md` | 各階段計畫；寫下一階段計畫時照這個格式 |
| 6 | `.impeccable/surfaces/src-components-layout-tsx.md` | 視覺方向契約 |

## 已完成

### 設計與規格
- 視覺方向：台北捷運指標系統。帳本是路線、交易是站；炭灰外殼，6px 帳本色帶；個人帳本藍 `--personal`，共用帳本琥珀 `--family`。
- 原型 `artifacts/app.html`、畫廊 `artifacts/index.html`、規格 `docs/UI-SPEC.md`。
- UI-SPEC 已依 P1、P2 的實作決定修正（2.1、2.2、5.1、5.3、5.4、12.1b、12.1d）。

### P1（commit `8359f17`–`72bdee1`）
- 測試基礎：Vitest 3 + jsdom + Testing Library；全域 mock `src/lib/supabase`，任何未 mock 的呼叫都會丟錯；fixtures 在 `src/test/fixtures.tsx`。
- token 三層（`src/styles/tokens.css`）：淺色基礎、深色分支（meta 與系統兩個）、`[data-ledger="shared"]` 只改 `--line*`。舊變數名留有過渡別名，P5 結束時刪除。
- `Icon`（原型 22 個圖示）、外殼 `Layout` 與 `shell.css`、帳本選單（menuitemradio、成員數）。
- 路由 `src/AppRoutes.tsx`：新增 `/month`（暫時渲染舊的預算與圖表頁）；`/charts`、`/budgets` 導向 `/month`；預算編輯在 `/settings/budgets`。
- 登入頁、`vite-plugin-pwa`（預快取加「有新版本」提示，設定在 `pwa.config.ts`）、新圖示。

### P2（commit `a7a8fcf`–`617ff98`）
- `src/lib/amountExpr.ts`：算式按鍵規則與求值。
- `src/components/RouteList.tsx`：路線列表，P3 明細頁直接沿用。
- `src/components/Keypad.tsx`、新的 `src/pages/Home.tsx`、`src/styles/entry.css`、`src/styles/panels.css`。
- 刪除舊記帳 CSS 與 `NumericKeypad.tsx`。

### P3（commit `f7d6615`–P3 報告）
- `src/lib/totals.ts`：`sumTotals`，明細與本月共用的月合計。**P4 的本月頁必須沿用**，這是 P3 完成條件的依據。
- `src/lib/errors.ts`：`isNetworkError`。
- `RouteList`：共用帳本顯示記錄者（`showCreator`），週期性交易標「週期」。
- `src/components/TransactionSheet.tsx`、`src/styles/sheet.css`：新的編輯面板（原生 `<dialog>`），取代並刪除 `TransactionDialog`。
- 新的 `src/pages/Transactions.tsx`、`src/styles/transactions.css`（`.page`、`.page-head`、`.totals`、`.filters`，P4 可沿用）。
- `src/test/setup.ts` 補了 jsdom 沒有的 `showModal`、`close`。

### P4（commit `907e920`–P4 報告）
- `src/lib/trend.ts`：週／月／年的查詢範圍、分桶補 0、座標軸標籤。
- `src/components/BudgetPanel.tsx`：預算面板，本月頁完整版、記帳頁 `compact`；過去月份顯示「已結束」、不畫進度線。
- `src/components/MonthBar.tsx`、`useMonthCursor.ts`：明細與本月共用的月份切換。
- `src/components/TrendChart.tsx`：SVG 折線圖，`ResizeObserver` 決定尺寸。
- 新的 `src/pages/Month.tsx`、`src/styles/month.css`；刪除 `Charts.tsx` 與其 CSS。
- `src/lib/errors.ts` 加 `loadErrorText(err, what)`。

## 未完成

### 下一個階段（擇一開始）

| 項目 | 內容 | 備註 |
|---|---|---|
| P5 | 設定首頁、分類、預算、週期性項目、帳本管理、白名單 | UI-SPEC 第 8、9 節；頁面框架沿用 `.page`、`.page-head`；結束時刪除 `tokens.css` 過渡別名與舊 CSS |
| R1 | RLS 測試 | 目前不存在。`fetchLedgers` 的成員數依賴 RLS 只回傳自己帳本的成員列；必須在 P6 之前完成 |

### 之後的階段（UI-SPEC 12.1d）
- P6：自架 Supabase、Cloudflare Tunnel、OAuth、備份還原演練；完成後刪除 `docs/SPEC.md` 第 7 節的 Cloud 網址與金鑰。
- P7：無障礙、深色模式收尾、impeccable 最終審查、重寫 DESIGN.md、移除 `keepalive.yml`、停用 Cloud。

### 需要擁有者實機驗證（P1、P2 累積）
1. iPhone（Safari 與主畫面 PWA）、Android（Chrome 與 PWA）的 Google 登入，重新整理後維持登入。
2. iOS 主畫面 PWA 的頂欄有避開狀態列。
3. PWA 更新：部署後看到一次「有新版本」；「稍後」後切到背景再回來會再提示；「更新」載入新版。
4. 手機上不捲動就能按儲存；數字鍵盤不會叫出系統鍵盤。
5. 飛航模式下儲存停用、離線橫幅出現、輸入保留。
6. 日期欄會開啟系統日期選擇器。
7. 編輯面板在手機由底部滑出、點遮罩可關閉、避開底部安全區；開啟時背景不捲動，鍵盤彈出時欄位不被遮住。
8. P4「與 SQL 一致」：用 `p4-report.md` 的 SQL 比對本月頁數字。

### 已知限制（已接受，記在報告中）
- 記帳 toast 屬於記帳頁，切頁後不能再按「復原」；與「有新版本」提示同時出現時位置重疊。
- 深色模式下，選中分類按鈕的白字在較亮群組色上對比約 2:1（UI-SPEC 5.2 規定白字），P7 處理。
- 舊頁面底部有給舊導覽的多餘內距；`Home.tsx` 以外的舊頁面仍用舊樣式與過渡別名。
- `/settings/budgets` 目前沒有入口，P5 加。
- 編輯面板儲存或刪除後沒有 toast；改帳本後交易從列表消失，沒有提示移到哪本帳本。
- `Budgets` 與設定類頁面仍用舊的 `page-header-row`、`month-pager` 等樣式，P5 刪除。
- 年趨勢的查詢起點固定為 2000-01-01。

## 工作方式（擁有者已決定）

- 每個階段：先寫計畫（`docs/designs/pN-*.md`），由主 session 自我審查並寫在計畫末節，再用 TDD 逐片實作（紅 → 綠），每片一個 commit，最後修正 UI-SPEC 並寫完成報告。
- 不要用 EGM 或其他多 agent 審查（太耗 token），除非擁有者要求。
- 後端相容規則（P2–P6）：migration 與 RPC 採 expand → contract；先部署 migration 再部署前端。
- 回覆擁有者用繁體中文；程式註解與 commit message 用英文。

## 常用指令與工具

| 用途 | 做法 |
|---|---|
| 全套檢查 | `npm run lint && npm run typecheck && npm test && npm run build` |
| CSS 變數檢查 | `grep -rhoE 'var\(--[a-z0-9-]+' src` 與 `src/styles`、`src/style.css` 的定義比對；`--c`、`--cat-color` 由 inline style 設定 |
| 原型截圖 | `python3 -m http.server 8765 --directory artifacts`，再用 `~/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell --no-sandbox --screenshot=... --window-size=W,H` |
| 登入後畫面截圖 | scratchpad 的 Playwright 腳本（`playwright-core` 臨時安裝，假 session 加攔截 `*.supabase.co`）；做法記在 `p2-report.md`。scratchpad 可能已被清掉，需重寫 |

注意事項：
- 本機 Node 26 內建的 `localStorage` 會蓋掉 jsdom 的，`vitest.config.ts` 已加 `--no-experimental-webstorage`。
- 測試頁面時，未開啟的 `<dialog>` 在 jsdom 不算隱藏；`TransactionSheet` 因此只在編輯時掛載。
- `pkill -f` 會匹配到自己的 shell 而讓指令中斷；關伺服器請用 `ss -ltnp` 找 pid 再 `kill`。
- `.env` 有進 repo，指向 Supabase Cloud；測試已全域 mock，不會連線。
