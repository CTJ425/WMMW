# P1：外殼、Token、登入頁、PWA 更新 — 實作計畫（第 2 版）

- 狀態：第 1 版經 EGM 審查（`docs/designs/reviews/consolidated_review_report.md`），本版依行動項 A1–A16、N1–N9 與擁有者三項裁決修訂，待 EGM 複審。
- 上層文件：[`docs/UI-SPEC.md`](../UI-SPEC.md) 第 2、3、4、9、12.1b、12.1d、12.1e、12.2、12.3 節；[`docs/SPEC.md`](../SPEC.md)。
- 「原型」一律指 [`artifacts/app.html`](../../artifacts/app.html)。
- 分支：`redesign/metro`。
- 開發流程：TDD。依第 6 節的切片順序，一次一個切片，紅 → 綠。複審通過前不寫實作。

## 1. 目的

P1 換掉整個 App 的外框：導覽、帳本識別、登入頁、PWA 更新機制。完成後應達到：
- 家人在任何頁面都能看出自己在哪本帳上（色帶與選單色條）。
- 導覽改成 4 個目的地。
- 改版後的新版本能可靠地推送到已安裝的 PWA。

頁面內容（記帳、明細、本月、設定）在 P1 維持舊版面，P2–P5 再逐頁替換。

## 2. 範圍

### 2.1 要做

1. **設計 token**：`src/styles/tokens.css` 依 UI-SPEC 第 2 節整份重寫。
   - 深淺色沿用現行的 meta 機制（D0）。
   - 帳本衍生色依 `data-ledger` 切換。
   - 舊變數提供完整的對照表（D1）。
2. **Icon 元件**：`src/components/Icon.tsx`，涵蓋 UI-SPEC 2.5 節列出的全部圖示。
3. **外殼重寫**：`src/components/Layout.tsx` 加上新檔 `src/styles/shell.css`。
   - 手機頂欄、6px 帳本色帶、4 分頁底部分頁列
   - 桌機 232px 側欄，加上 6px 直式色帶
   - 帳本切換選單
   - 根元素 `data-ledger` 同步目前帳本類型
   - 側欄底部顯示版本號
   - 側欄不再提供外觀切換與登出：現有 `Settings.tsx` 已有這兩項，功能不會消失
   - Layout 對外契約不變（D3）
4. **路由調整**：路由表抽成 `src/AppRoutes.tsx`，`src/App.tsx` 只保留 Provider 外框。
   - 新增 `/month`，`/charts`、`/budgets` 導向 `/month`。
   - 新增 `/settings/budgets`，暫時渲染現有的 `Budgets`。
5. **暫時的本月頁**：`src/pages/Month.tsx`。
   - 以 lazy 載入，依序渲染現有的 `Budgets` 與 `Charts`。
   - P4 會整頁取代。
6. **登入頁重寫**：`src/pages/Login.tsx`，依 UI-SPEC 第 9 節。
   - 保留現有的錯誤解析、登入後導向、開放導向防護。
7. **帳本成員數**：`fetchLedgers` 改由既有的第二個查詢在前端計算 `member_count`（D5）。
8. **PWA 換版**：
   - 改用 `vite-plugin-pwa`，設定放在 `vite.config.ts`（D6）。
   - 刪除 `public/sw.js` 與 `public/manifest.webmanifest`。
   - 新增 PNG 圖示（D7）。
   - 更新 `index.html` 的 meta。
9. **更新提示**：`src/components/UpdatePrompt.tsx`，有新版時顯示 toast「有新版本」，附「更新」與「稍後」兩個按鈕。
10. **測試基礎設施**：
    - Vitest、jsdom、Testing Library；`npm test` 執行 `vitest run`。
    - CI 加上 `npm test`。
    - 詳見 D8。

### 2.2 不做

| 項目 | 屬於 |
|---|---|
| 記帳、明細、本月正式版、設定頁的新版面 | P2–P5 |
| 儲存按鈕使用帳本色、記帳頁的「記入 {帳本}」 | P2 |
| 明細路線使用帳本色 | P3 |
| 切換帳本時清除記帳分類與明細篩選 | P2、P3 |
| 伺服器連線中斷提示「伺服器暫時無法連線」 | P2 |
| 設定首頁的新版面與 `/settings/budgets` 的入口 | P5；P1 期間只能直接輸入網址進入 |
| `Home.tsx:574` 的「/budgets」連結 | 不改。它會導向 `/month`，P2 重寫記帳頁時移除 |
| RLS 測試基礎設施（`supabase/config.toml`、pgTAP、CI job） | 移出 P1，另開切片「R1：補齊 RLS 測試」，排在 P6 自架之前（擁有者 2026-12-02 裁決） |
| 選單的 `Home`／`End`／`Tab` 鍵、深淺色兩種 `theme-color` | P7 |
| 自架 Supabase | P6 |

## 3. 與上層規格的差異

| 項目 | 上層規格 | P1 做法 | 處理 |
|---|---|---|---|
| 手動深淺色 | UI-SPEC 2.2 寫 `data-theme` | 沿用 meta 機制（D0） | 修正 UI-SPEC 2.2（擁有者裁決） |
| 樣式檔 | UI-SPEC 12.3 寫重寫 `style.css` | 外殼放 `shell.css`，`style.css` 只刪舊外殼規則（D2） | P5 結束時整併 |
| 選單定位 | 原型以 `getBoundingClientRect` 計算 | CSS 絕對定位（D4） | 不影響外觀 |
| 導覽請求 | UI-SPEC 12.1b 寫 network-first | 預快取加「有新版本」提示（D6） | 修正 UI-SPEC 12.1b |
| 三處換色驗收 | UI-SPEC 12.1d 寫三處一起換色 | P1 只驗色帶（頂欄、側欄）與選單色條；儲存按鈕 P2、明細路線 P3 | 修正 12.1d 的 P1 完成條件 |

## 4. 設計決策

### D0. 深淺色機制
- 沿用現行做法：`src/lib/theme.ts` 與 `index.html` 的 inline script 修改 `meta[name="color-scheme"]` 的 `content`。
- `tokens.css` 的選擇器結構與現行相同：
  - 淺色：預設 `:root`，以及 `:root:has(> head > meta[name="color-scheme"][content="light"])`
  - 深色：`:root:has(> head > meta[name="color-scheme"][content="dark"])`
  - 跟隨系統：`@media (prefers-color-scheme: dark) { :root:not(:has(> head > meta[name="color-scheme"][content="light"])) }`
- `theme.ts` 與 `index.html` 的 inline script 不改。

### D1. 舊變數對照表
P2–P5 改版前，舊頁面仍使用舊變數。`tokens.css` 末段以註解標示「過渡別名，P5 結束時刪除」。新程式碼不得使用這些別名，這條列為 code review 規則。

| 舊變數 | 處理 | 對應 |
|---|---|---|
| `--ground` `--surface` `--rule` `--ink` `--ink-2` `--ink-3` `--income` `--over` `--shell` `--shell-ink` `--g1`–`--g8` | 同名改值 | 新值見 UI-SPEC 2.1 |
| `--accent` | 別名 | `var(--personal)`：固定個人藍，不跟帳本變色。舊 CSS 有 18 處把它當文字色，改用帳本色會讓共用帳本出現白底橘字 |
| `--accent-hover` | 別名 | `color-mix(in srgb, var(--personal) 85%, #000)` |
| `--on-accent` | 別名 | `#FFFFFF`，搭配固定藍底，對比 5.0:1 |
| `--on-income` | 別名 | `#FFFFFF` |
| `--warn` | 保留舊值 | 淺 `#B45309`、深沿用現行深色值；新規格沒有對應 token |
| `--ledger-personal`、`--ledger-personal-shell` | 別名 | `var(--personal)` |
| `--ledger-shared`、`--ledger-shared-shell` | 別名 | `var(--family)` |
| `--shell-hover` `--shell-active` `--shell-border` | 別名 | `var(--shell-2)` |
| `--shell-ink-2` | 別名 | `var(--shell-muted)` |
| `--surface-sub` | 別名 | `var(--sunk)` |
| `--rule-strong` | 別名 | `var(--rule-2)` |
| `--selection-bg` | 別名 | `var(--line)` |
| `--scrollbar-thumb` | 別名 | `var(--rule-2)` |
| `--scrollbar-track` | 別名 | `transparent` |
| `--radius-chip` | 別名 | `4px` |
| `--radius-control`、`--radius-sheet` | 別名 | `var(--r)` |

驗證：改完後執行一次 grep，確認 `src/` 中每個 `var(--…)` 都有定義（指令與結果附在 P1 完成報告）。這個檢查不進 CI。

### D2. 外殼樣式
- 新外殼的規則放在 `src/styles/shell.css`，class 沿用原型：`.app`、`.topbar`、`.band`、`.tabbar`、`.tab`、`.rail`、`.rail-band`、`.ledger-btn`、`.menu`、`.wordmark`。
- `src/style.css` 第 2 行加上 `@import './styles/shell.css';`，緊接在 tokens 之後。
- `src/style.css` 刪除的選擇器：`.app-shell`、`.side-rail*`、`.top-bar*`、`.bottom-nav`、`.nav-item`、`.nav-label`、`.nav-icon`、`.brand-*`、`.rail-*`、`.ledger-switcher-*`、`.ledger-btn*`、`.ledger-chevron*`、`.ledger-popover*`、`.ledger-option*`、`.app-content`。
  - 第 90–91、112、2338–2350 行引用上述選擇器的複合規則，一併刪除或改寫。
- 保留：`.ledger-mark*`（`Home.tsx:337` 使用）、`.entry-ledger-strip`、`.skip-link`、`.offline-banner`、`.visually-hidden`。
- 頂欄高度為 `calc(52px + env(safe-area-inset-top))`，內容區往下推 `env(safe-area-inset-top)`。
- 刪除舊 CSS 與重寫 `Layout` 在同一個切片完成（第 6 節切片 4）。

### D3. Layout 對外契約不變
以下行為原樣保留，只換外觀：
- Outlet context 六個欄位：`ledgers`、`currentLedger`、`setLedgerId`、`isLoadingLedgers`、`ledgerError`、`isOffline`。`Home.tsx:84,242`、`Settings.tsx:35,140` 都依賴這些欄位。
- 離線橫幅：`role="alert"`，文字不變。
- 週期性項目補跑查詢：`recurring_catchup`。
- localStorage `active-ledger-id` 的讀寫。
- 存的 id 無效時，校正為第一本帳。
- `data-ledger`：
  - 帳本資料尚未載入時為 `personal`。
  - 載入後，等於 `currentLedger.kind`，值只有 `personal` 或 `shared`。不要照抄原型的 `family`。
  - 元件卸載時不還原。

### D4. 帳本選單
- DOM 中有兩份帳本切換器：側欄一份、頂欄一份，CSS 依斷點隱藏其中一份。
- 兩個導覽區使用不同的 `aria-label`：側欄為「側欄導覽」，底部分頁列為「底部導覽」。
- 按鈕屬性：`aria-haspopup="menu"`、`aria-expanded`、`aria-controls`。
- 選單屬性：`role="menu"`，`aria-label="切換帳本"`；每個選項是 `role="menuitemradio"`，以 `aria-checked` 標示目前帳本。
- 選項內容：
  - 22×8px 路線色條
  - 帳本名稱
  - 第二行說明：個人帳本為「只有你看得到」；共用帳本為「共用 · {member_count} 位成員」，`member_count` 為 `null` 時只寫「共用」
  - 目前帳本加上勾號圖示
- 外觀：最小寬度 220px。
  - 選單以 `position: absolute` 掛在切換器容器下方 6px。
  - 頂欄版靠右對齊（`right: 0`），側欄版靠左對齊（`left: 0`）。
  - 兩者都不會超出視窗左側 8px 的邊界：頂欄的按鈕位於畫面右側，側欄寬 232px，選單一定放得下。
- 焦點：
  - 開啟時，焦點移到目前帳本那一項。
  - 上下方向鍵在選項間循環移動焦點。
  - Esc：關閉，焦點回到按鈕。
  - 選擇一個帳本：關閉，焦點回到按鈕。
  - 點選單外：關閉，焦點回到按鈕（擁有者 2026-12-02 裁決；EGM 建議不還焦點，此處採擁有者決定）。

### D5. 成員數
- `fetchLedgers` 的第二個查詢（`api.ts:43-46`）改成：
  - 拿掉 `.eq('user_id', userId)`
  - select `ledger_id, user_id, role`
- 在前端計算：
  - `my_role`：取 `user_id === userId` 的那一列
  - `member_count`：該 `ledger_id` 的列數
- 現有的 RLS policy「Members can select ledger_members」（m2 migration 第 357–360 行，`is_ledger_member(ledger_id)`）只回傳使用者所屬帳本的成員列，所以不會讀到別人帳本的資料，也不需要新增查詢形態或修改 policy。
- 回傳的 `Ledger` 只新增 `member_count: number | null` 一個欄位，不把原始成員列展開進物件。
- 查詢失敗時，維持現行行為：整個 `fetchLedgers` 丟錯，由 `Layout` 顯示 `ledgerError`。「失敗時只顯示共用」這條說法刪除。
- `member_count` 為 `null` 只會出現在一種情況：成員列裡找不到該帳本。

### D6. PWA 換版
- 刻意採用「預快取加更新提示」，取代 UI-SPEC 12.1b 原本寫的 network-first。理由：
  - 預快取讓 App 外殼立即開啟。
  - 提示讓使用者決定何時換版，避免記帳到一半畫面被重新載入。
- `vite-plugin-pwa` 設定直接寫在 `vite.config.ts`，並以具名匯出 `pwaOptions` 供測試使用：
  - `registerType: 'prompt'`
  - `injectRegister: false`
  - `filename: 'sw.js'`：維持舊檔名，讓已安裝舊版的裝置能直接接手更新
  - `manifest`：
    - `name`、`short_name` 為「個人記帳」
    - `description` 為「家庭與個人日常記帳」
    - `start_url: '/'`、`display: 'standalone'`、`lang: 'zh-Hant-TW'`
    - `theme_color`、`background_color` 為 `#23272D`
    - `icons`：見 D7
  - `workbox`：
    - `navigateFallback: '/index.html'`
    - `cleanupOutdatedCaches: true`
    - 不設定 `runtimeCaching`，跨網域的 Supabase 請求一律不經 service worker 快取
  - `devOptions.enabled: false`
- `UpdatePrompt` 的行為：
  - 以 `useRegisterSW` 註冊 service worker。
  - `needRefresh` 為 true 時，顯示 toast：
    - 「更新」：呼叫 `updateServiceWorker(true)`，啟用新版並重新載入
    - 「稍後」：關閉 toast，本次不再提示
  - `onRegisteredSW` 取得 registration 後，在 `document.visibilitychange` 變成 visible 時呼叫 `registration.update()`，讓回到前景的 PWA 能檢查新版。
  - 掛載時，如果 `window.caches` 存在，就呼叫 `caches.delete('ivan-account-shell-v1')` 刪除舊的手寫快取。
  - 不處理 `offlineReady`，因為 v1 只能連線使用。
- 首次部署時，舊的 `sw.js` 會被新版取代，使用者會看到一次「有新版本」，這是預期行為。
- `index.html` 的修改：
  - 刪除 `<link rel="manifest" href="/manifest.webmanifest">`，改由外掛注入。
  - `theme-color` 改為 `#23272D`。
  - `apple-touch-icon` 改指向 `/icons/apple-touch-icon-180.png`。
  - 新增 `apple-mobile-web-app-capable`，以及 `apple-mobile-web-app-status-bar-style=black-translucent`。
  - `favicon` 維持 `/icon.svg`（內容更新，見 D7）。
- `src/main.tsx` 刪除手寫的 service worker 註冊，在 `App` 旁邊掛上 `<UpdatePrompt />`。
- `src/vite-env.d.ts` 新增 `/// <reference types="vite-plugin-pwa/react" />`。

### D7. 圖示
- `public/icon.svg` 重畫：
  - 512×512 畫布，`#23272D` 底
  - 中央兩條水平圓端色帶：上方是 `#0070BD`（`--personal`），寬 60%；下方是 `#E8A317`（`--family`），寬 40%；各高 8%，左緣對齊
  - 所有內容都在中心 80% 的 maskable 安全區內
- PNG 以 headless Chromium 對這個 SVG 截圖一次性產生，產生方式寫在 commit message，不放產生腳本：
  - `public/icons/icon-192.png`（purpose `any`）
  - `public/icons/icon-512.png`（purpose `any`）
  - `public/icons/icon-maskable-512.png`（purpose `maskable`）
  - `public/icons/apple-touch-icon-180.png`

### D8. 測試基礎設施
- `vitest.config.ts` 是獨立檔案，不併入 `vite.config.ts`：
  - `plugins: [react()]`
  - `define: { __APP_VERSION__: JSON.stringify('0.0.0-test') }`
  - `test.environment: 'jsdom'`
  - `test.setupFiles: ['src/test/setup.ts']`
  - `test.globals: false`：一律從 `vitest` import
  - `test.include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts']`
  - `resolve.alias`：`virtual:pwa-register/react` 指向 `src/test/stubs/pwa-register-react.ts`，讓測試環境不必載入外掛
- `src/test/setup.ts` 的內容：
  - `import '@testing-library/jest-dom/vitest'`
  - `afterEach`：執行 `cleanup()`、`localStorage.clear()`、`sessionStorage.clear()`、`delete document.documentElement.dataset.ledger`、`window.history.replaceState({}, '', '/')`
  - 全域 `vi.mock('../lib/supabase')`：替身的每個方法一被呼叫就丟出「測試不得連線 Supabase」。因為 `.env` 在版控中，這可以保證任何測試都不會打到 Supabase Cloud。個別測試需要時，自行覆寫替身。
- `src/test/fixtures.tsx` 提供：
  - `makeAuth(overrides)`：回傳完整的 `AuthContextType`，包含 `session`、`user`、`loading: false`、`isUnauthorized: false`、`signOut`
  - `renderWithProviders(ui, { route, auth })`：包上 `QueryClientProvider`（`retry: false`）、`AuthContext.Provider` 與 `MemoryRouter`
  - `LocationProbe`：把目前的 `pathname` 輸出到 `data-testid="pathname"`
- 型別：
  - `tsconfig.app.json` 已包含 `src`，測試檔由它檢查。
  - `tsconfig.node.json` 的 include 改為 `["vite.config.ts", "vitest.config.ts", "tests"]`。
  - jest-dom 的型別由 setup 檔的 import 帶入。
- `package.json` scripts 新增 `"test": "vitest run"`。
- CI 在 lint 之後執行 `npm test`。

## 5. 檔案清單

新增：
- `src/AppRoutes.tsx`
- `src/components/Icon.tsx`
- `src/components/UpdatePrompt.tsx`
- `src/pages/Month.tsx`
- `src/styles/shell.css`
- `src/test/setup.ts`、`src/test/fixtures.tsx`、`src/test/stubs/pwa-register-react.ts`
- `vitest.config.ts`
- `public/icons/icon-192.png`、`icon-512.png`、`icon-maskable-512.png`、`apple-touch-icon-180.png`
- 測試檔：
  - `src/components/Layout.test.tsx`
  - `src/AppRoutes.test.tsx`
  - `src/pages/Login.test.tsx`
  - `src/components/UpdatePrompt.test.tsx`
  - `src/lib/api.test.ts`
  - `tests/pwa-config.test.ts`

修改：
- `src/styles/tokens.css`
- `src/style.css`
- `src/components/Layout.tsx`
- `src/App.tsx`
- `src/pages/Login.tsx`
- `src/lib/api.ts`
- `src/lib/types.ts`
- `src/main.tsx`
- `src/vite-env.d.ts`
- `vite.config.ts`
- `tsconfig.node.json`
- `index.html`
- `public/icon.svg`
- `package.json`、`package-lock.json`
- `.github/workflows/ci.yml`
- `docs/UI-SPEC.md`：2.2、12.1b、12.1d，依第 3 節修正

刪除：
- `public/sw.js`
- `public/manifest.webmanifest`

## 6. 切片順序

每個切片結束時，`npm run lint && npm run typecheck && npm test` 都要通過。有測試的切片照紅 → 綠進行。

| # | 切片 | 測試 |
|---|---|---|
| 0 | 測試基礎設施（D8）、CI | 以 S1-12 版本號回歸測試作為第一個紅燈：它在現行 `Layout` 下就應該通過，用來證明基礎設施可用 |
| 1 | `tokens.css` 重寫與舊變數對照表（D0、D1），加上 grep 驗證 | 無單元測試；以截圖與 grep 驗證 |
| 2 | `Icon.tsx` | 無獨立測試；由 S1、S3 間接涵蓋 |
| 3 | `fetchLedgers` 成員數（D5） | S6 |
| 4 | `Layout` 重寫、`shell.css`、刪除舊外殼 CSS（D2、D3、D4） | S1 |
| 5 | `AppRoutes`、`Month`、`/settings/budgets` | S2 |
| 6 | `Login` 重寫 | S3 |
| 7 | PWA：外掛設定、刪除 `sw.js` 與 manifest、`index.html`、圖示、`UpdatePrompt`、`main.tsx`（D6、D7） | S4、S5 |
| 8 | 文件：修正 UI-SPEC；P1 完成報告 | — |

## 7. 測試 seam 與測試案例

原則：
- 透過公開介面測試行為。
- 只在系統邊界 mock：`src/lib/supabase`（全域）、`src/lib/api`、`virtual:pwa-register/react`。
- 路由測試把頁面元件換成替身，因為頁面行為不在路由測試的範圍內。
- 不斷言 CSS class。
- 期望值來自 UI-SPEC 的文字或本計畫的決策。

### S1. `Layout`（`src/components/Layout.test.tsx`）
- 測試方式：`renderWithProviders`，加上一條子路由，渲染 `OutletProbe`：以 `useLedger()` 輸出 `currentLedger.name` 與 `isOffline`。
- `src/lib/api` 的 mock：
  - `fetchLedgers` 回傳兩本帳：個人帳本（personal，`member_count: 1`）、家庭（shared，`member_count: 4`）
  - `runLedgerRecurringRules` 回傳 0
- 選單相關斷言一律用 `within(側欄)` 或 `within(頂欄)` 限定範圍。
- 可以抓到：導覽、選中狀態、帳本切換、鍵盤與焦點、`data-ledger`、localStorage、對外契約。
- 抓不到：版面與配色（由第 8 節的截圖負責）。

測試案例：
1. 「側欄導覽」與「底部導覽」兩個導覽區各有 4 個連結，依序為「記帳」`/`、「明細」`/transactions`、「本月」`/month`、「設定」`/settings`。
2. 在 `/transactions` 時，兩個導覽區的「明細」都有 `aria-current="page"`，其他連結沒有。
3. 在 `/settings/categories` 時，「設定」有 `aria-current="page"`。
4. 載入完成後，頂欄的帳本按鈕顯示「個人帳本」，有 `aria-haspopup="menu"`，且 `document.documentElement.dataset.ledger === 'personal'`。
5. 點頂欄帳本按鈕後：
   - 按鈕 `aria-expanded="true"`。
   - 出現 `role="menu"`，名稱為「切換帳本」，內有 2 個 `menuitemradio`。
   - 「個人帳本」那一項：`aria-checked="true"`，含「只有你看得到」。
   - 「家庭」那一項：`aria-checked="false"`，含「共用 · 4 位成員」。
6. 在選單中選「家庭」後：
   - 選單消失。
   - 頂欄按鈕顯示「家庭」。
   - `dataset.ledger === 'shared'`。
   - `localStorage.getItem('active-ledger-id')` 等於家庭帳本的 id。
   - 焦點在頂欄帳本按鈕。
   - `OutletProbe` 顯示「家庭」。
7. 開啟選單後按 Esc：選單消失，焦點在帳本按鈕。
8. 開啟選單後點選單外的主內容區：選單消失，焦點在帳本按鈕。
9. 開啟選單時，焦點在「個人帳本」那一項；按向下鍵，焦點移到「家庭」；再按向下鍵，焦點回到「個人帳本」。
10. 預先在 localStorage 存入家庭帳本的 id，初次載入後按鈕顯示「家庭」，`dataset.ledger === 'shared'`。
11. 預先存入一個不存在的 id，載入後按鈕顯示「個人帳本」，localStorage 被校正為個人帳本的 id。
12. 回歸測試：側欄顯示「v0.0.0-test」。
13. 某本共用帳本的 `member_count` 為 `null` 時，說明文字只有「共用」。
14. 觸發 `offline` 事件後，出現 `role="alert"`，內容為「目前處於離線狀態，請連線後再新增或更新資料」，且 `OutletProbe` 的 `isOffline` 變成 true（契約回歸測試）。

### S2. `AppRoutes`（`src/AppRoutes.test.tsx`）
- 測試方式：
  - `renderWithProviders(<AppRoutes /><LocationProbe />, { route })`。
  - `auth` 提供 `session` 非 null、`loading: false`。
  - mock `src/lib/api`：`fetchLedgers` 回傳一本個人帳本，`runLedgerRecurringRules` 回傳 0。
  - 用 `vi.mock` 把每個 lazy 頁面模組換成 `{ default: () => <h1>{頁名}</h1> }`，包括 `Home`、`Month`、`Budgets`、`Charts`、`Settings`、`Categories` 等。
- 可以抓到：路由表與導向。抓不到：頁面內容。

測試案例：
1. 進入 `/charts`：pathname 變成 `/month`，並顯示本月頁替身。
2. 進入 `/budgets`：pathname 變成 `/month`。
3. 進入 `/settings/budgets`：顯示預算頁替身，pathname 不變。
4. 回歸測試：進入 `/categories`，pathname 變成 `/settings/categories`。
5. 回歸測試：沒有 session 時進入 `/month`，pathname 變成 `/login`。

### S3. `Login`（`src/pages/Login.test.tsx`）
- 測試方式：
  - 以 `window.history.pushState` 設定網址，因為 `Login` 直接讀取 `window.location`；每個測試由 setup 重設網址。
  - `renderWithProviders(<Login /><LocationProbe />, { route: '/login', auth })`，`auth` 的 `loading: false`。
  - 覆寫 `src/lib/supabase` 替身的 `auth.signInWithOAuth`，讓它回傳 `{ error: null }`。

測試案例：
1. 顯示以下內容：
   - heading level 1「個人記帳」
   - 副標「家裡的收支，一人一本，也能一起記。」
   - 按鈕「使用 Google 帳號登入」
   - 說明「只有白名單內的帳號可以登入。需要加入請找管理員。」
2. 點按鈕後，`signInWithOAuth` 被呼叫一次，參數等於 `{ provider: 'google', options: { redirectTo: window.location.origin + '/login' } }`。若現行實作還有其他 options 欄位，此處以 `toMatchObject` 比對。
3. `isUnauthorized: true` 時，以 `role="alert"` 顯示「此 Google 帳號未被授權使用，請聯絡管理員」。
4. 網址為 `/login?error=access_denied&error_description=access_denied` 時，顯示「已取消 Google 登入程序」。
5. 有 session，且 sessionStorage 的 `post_login_redirect` 為 `/transactions` 時，pathname 變成 `/transactions`。
6. 開放導向防護的回歸測試：`post_login_redirect` 為 `//evil.example` 時，pathname 變成 `/`。

### S4. `UpdatePrompt`（`src/components/UpdatePrompt.test.tsx`）
- 測試方式：
  - 以 `vi.mock('virtual:pwa-register/react')` 控制 `useRegisterSW` 回傳的 `needRefresh`，監看 `updateServiceWorker`，並取得傳入的 `onRegisteredSW`。
  - `window.caches` 以 `{ delete: vi.fn() }` 替身提供。

測試案例：
1. `needRefresh` 為 false 時，畫面上沒有「有新版本」。
2. `needRefresh` 為 true 時，`role="status"` 內有「有新版本」、「更新」、「稍後」。
3. 點「更新」：`updateServiceWorker` 以 `true` 被呼叫一次。
4. 點「稍後」：toast 消失，`updateServiceWorker` 沒有被呼叫。
5. 呼叫 `onRegisteredSW('/sw.js', registration)` 後，觸發 `visibilitychange`（visible）時，`registration.update` 被呼叫一次。
6. 掛載時，`caches.delete` 以 `'ivan-account-shell-v1'` 被呼叫。

### S5. PWA 設定（`tests/pwa-config.test.ts`）
- 測試方式：從 `vite.config.ts` 匯入具名匯出 `pwaOptions`，在 Node 環境執行（檔案開頭 `// @vitest-environment node`）。
- 可以抓到：誤加 runtime 快取、圖示檔遺失。
- 抓不到：瀏覽器實際的安裝與更新行為（由第 8 節的實機驗證負責）。

測試案例：
1. `pwaOptions.workbox.runtimeCaching` 為 undefined。
2. `pwaOptions.manifest.icons` 的每個 `src` 都對應到 `public/` 下實際存在的檔案（以 `fs.existsSync` 檢查），而且至少有一個 `purpose` 為 `maskable` 的 512×512 PNG。

### S6. `fetchLedgers`（`src/lib/api.test.ts`）
- 測試方式：
  - 覆寫 `src/lib/supabase` 替身。
  - `rpc('ensure_personal_ledger')` 回傳 `{ error: null }`。
  - `from('ledgers').select('*').order().order()` 回傳兩本帳。
  - `from('ledger_members').select('ledger_id, user_id, role')` 回傳成員列：個人帳本 1 列（自己，owner）；家庭 4 列（自己 member 加 3 位他人）。

測試案例：
1. 家庭帳本的 `member_count` 為 4，`my_role` 為 `member`；個人帳本的 `member_count` 為 1，`my_role` 為 `owner`。
2. 成員列裡找不到某本帳時，該帳本的 `member_count` 為 `null`，`my_role` 為 `member`（沿用現行預設值）。
3. 回傳的帳本物件不含 `ledger_members` 等原始欄位。

## 8. 非單元測試的驗證

| 項目 | 方式 | 負責人 | 判定 |
|---|---|---|---|
| 登入頁外觀 | 以 headless Chromium 擷取 `npm run preview` 的 `/login`，以及原型的 `#login`，各在 390×844、1280×800，並排存到 `.impeccable/review/p1/` | Claude | 字標、色帶、按鈕、文字位置與配色一致 |
| 已登入的外殼外觀 | 開發環境沒辦法自動完成 Google 登入，由擁有者在 360、390、1280px 下和原型比對 | 擁有者 | 頂欄、色帶、分頁列、側欄、選單與原型一致；切換帳本時，色帶與選單色條換色 |
| 實機登入 | iOS Safari、iOS 主畫面 PWA、Android Chrome、Android PWA：登入，再重新整理，確認仍維持登入 | 擁有者 | 四種情況都通過 |
| PWA 更新提示 | 部署兩個版本後，在已安裝的 PWA 上確認出現「有新版本」，按「更新」後換成新版 | 擁有者 | 通過 |
| 靜態檢查 | `npm run lint && npm run typecheck && npm test && npm run build` | Claude | 全部 exit 0 |
| 初始 JS 大小 | build 後，加總 `dist/index.html` 以 `<script>` 與 `modulepreload` 引用的 JS 檔的 gzip 大小 | Claude | 小於 200 KB（上限出處：`docs/SPEC.md` 第 5 節非功能需求） |
| 變數定義完整 | D1 的 grep | Claude | 沒有未定義的變數 |

## 9. 完成條件

- **P1 程式完成**：
  - 第 7 節的測試全部存在並通過，CI 執行 `npm test`。
  - 第 8 節由 Claude 負責的項目全部達到判定標準，截圖路徑與量測數字寫在 P1 完成報告中。
- **P1 關閉**：程式完成，加上第 8 節由擁有者負責的項目全部通過。
  - 擁有者項目未通過前，可以先開始 P2；但 iOS PWA 登入失敗時，依 UI-SPEC 12.1e 的處理方式，另開切片處理後才能關閉 P1。

## 10. 風險

| 風險 | 處理 |
|---|---|
| 舊頁面套用新 token 後配色不協調 | 過渡狀態，可以接受；D1 的對照表確保每個變數都有定義，`--accent` 固定藍色以維持對比 |
| 首次換版時，使用者看到一次「有新版本」 | 預期行為；上線當天告知家人按「更新」 |
| iOS 主畫面 PWA 的 OAuth 跳轉 | 由擁有者實機驗證；失敗時依 UI-SPEC 12.1e 另開切片處理 |
| `vite-plugin-pwa` 與 Vite 6 相容 | 安裝支援 Vite 6 的最新版（`^1`），以 `npm run build` 驗證 |
| RLS 測試仍然不存在 | 已排入 R1 切片，在 P6 自架之前完成 |
