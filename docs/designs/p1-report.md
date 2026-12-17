# P1 完成報告：外殼、token、登入、PWA

分支 `redesign/metro`，計畫 `docs/designs/p1-shell.md`（v3 加第 11 節自我審查修正）。

## 結論

P1 的程式部分完成。lint、typecheck、36 個測試、build 全部通過，初始 JS 為 164.7 KB gzip，低於 200 KB 上限。登入頁截圖與原型在淺色、深色下一致。還沒驗證的是需要登入或實機的項目（見最後一節），由擁有者執行。

## 切片與 commit

| 切片 | 內容 | Commit | 測試 |
|---|---|---|---|
| 0 | Vitest、jsdom、Testing Library、全域 Supabase mock、fixtures、CI 加 `npm test` | `8359f17` | S1-12 |
| 1 | `tokens.css` 三層重寫、舊變數別名 | `ae6c4a6` | 變數 grep |
| 2 | `Icon`（原型 22 個圖示） | `d64576d` | — |
| 3 | `fetchLedgers` 回傳 `member_count`；成員異動後 invalidate `['ledgers']` | `0a177ab` | S6 × 3 |
| 4 | 外殼重寫、`shell.css`、刪除舊外殼 CSS | `27f380a` | S1 × 14 |
| 5 | `AppRoutes`、暫時的 `Month`、`/settings/budgets`、`/charts` 與 `/budgets` 導向 | `5d093ab` | S2 × 5 |
| 6 | 登入頁 | `3b78e5c` | S3 × 6 |
| 7 | `vite-plugin-pwa`、`UpdatePrompt`、新圖示、`index.html` | `727ff57` | S4 × 6、S5 × 2 |
| 8 | UI-SPEC 修正、本報告 | 本 commit | — |

## 驗證結果

| 項目 | 結果 |
|---|---|
| `npm run lint` | 通過，0 警告 |
| `npm run typecheck` | 通過 |
| `npm test` | 6 個檔案、36 個測試全部通過 |
| `npm run build` | 通過；`dist/sw.js` 預快取 20 項，沒有 runtime 快取；manifest 由外掛注入 |
| 初始 JS（gzip -9） | `index` 89.2 KB + `supabase` 57.9 KB + `vendor` 17.6 KB = 164.7 KB |
| CSS 變數 grep | `src/` 用到的 `var(--*)` 全都有定義；唯一例外 `--cat-color` 由 `Home`、`TransactionDialog` 以 inline style 設定 |
| 登入頁截圖 | `.impeccable/review/p1/login-app-{light,dark}.png` 與 `login-proto-{light,dark}.png` 在 390×844 下位置與配色一致 |
| 圖示 | 兩條色帶最遠的角距中心約 163px，在 maskable 安全圓（半徑 205px）內 |

## 與計畫不同的地方

| 計畫 | 實作 | 原因 |
|---|---|---|
| D6：`pwaOptions` 從 `vite.config.ts` 匯出 | 移到 `pwa.config.ts`，`vite.config.ts` 匯入 | 測試匯入 `vite.config.ts` 會載入 Vite 與 esbuild，esbuild 的 TextEncoder 檢查在 jsdom 下失敗。新檔只有 type-only 匯入 |
| D10：11 個 lazy 頁面，含 `Charts` | 10 個；`Charts` 不再有路由，由 `Month` 靜態匯入 | lazy 的 `Charts` 沒有任何路由使用 |
| S3：`<Login />` 與 `LocationProbe` 並列渲染 | `Login` 掛在 `/login` 路由上 | `useNavigate` 在位置改變後回傳新函式，登入導向的 effect 會再跑一次；`post_login_redirect` 已被刪掉，所以第二次導向 `/`。App 裡 `Login` 導向後會卸載，測試照 App 的掛法 |
| D8：`vitest.config.ts` | 另加 `poolOptions.forks.execArgv: ['--no-experimental-webstorage']` | 本機 Node 26 內建的 `localStorage` 會蓋過 jsdom 的版本，導致 `localStorage.clear` 是 undefined |
| D8：未提 ESLint | 測試檔與 `src/test/**` 關閉 `react-refresh/only-export-components` | fixtures 同時匯出元件與函式，Fast Refresh 不適用 |
| S2：每個頁面各寫一個 mock factory | 共用 `src/test/pageStub.tsx` | 12 個 factory 內容相同 |
| 第 3 節：換色驗收含「選單色條」 | 帳本按鈕色條 | 第 11 節 R4：選單色條是固定色，不隨帳本變 |

## 已知的過渡狀態

- 舊頁面的容器底部仍保留給舊固定底部導覽的 `56px + safe area` 內距。新外殼的分頁列在 grid 內，不蓋住內容，所以只會多出空白。P2–P5 重寫各頁時移除。
- `Home.tsx:574` 的 `/budgets` 連結會被導向 `/month`，P2 重寫記帳頁時移除。
- `/settings/budgets` 在 P1 期間沒有入口，只能直接輸入網址，P5 加入設定首頁。
- 舊頁面仍使用 `tokens.css` 的過渡別名（`--accent` 等），P5 結束時刪除。
- `.ledger-mark*` 仍留在 `style.css`，供舊記帳頁使用。

## 需要擁有者驗證

這些項目需要真實登入或實機，無法在本機自動化：

1. 登入後的外殼：360、390、1280px 下與原型比對，淺色與深色各一次；切換帳本時頂欄色帶、側欄色帶、帳本按鈕色條一起變色。
2. iPhone（Safari 與主畫面 PWA）、Android（Chrome 與 PWA）實機 Google 登入，重新整理後仍維持登入。
3. PWA 更新：部署後，已安裝舊版的裝置會看到一次「有新版本」；按「稍後」後切到背景再回來，提示重新出現；按「更新」後載入新版。
4. iOS 主畫面 PWA 的頂欄是否正確避開狀態列（`black-translucent` 加 `env(safe-area-inset-top)`）。

## 下一步

- R1：RLS 測試（P6 之前）。
- P2：記帳頁與數字鍵盤。
