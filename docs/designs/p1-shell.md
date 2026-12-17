# P1：外殼、Token、登入頁、PWA 更新 — 實作計畫（第 3 版）

- 狀態：待 EGM 第三次審查。
  - 第 1 版審查報告：`docs/designs/reviews/consolidated_review_report.md`。
  - 第 2 版審查報告：`docs/designs/reviews/v2/consolidated_review_report.md`。
  - 本版依第 2 版報告的 B1–B2、M1–M9、N1–N9 修訂。
- 上層文件：[`docs/UI-SPEC.md`](../UI-SPEC.md) 第 2、3、4、9、12.1b、12.1d、12.1e、12.2、12.3 節；[`docs/SPEC.md`](../SPEC.md)。
- 「原型」一律指 [`artifacts/app.html`](../../artifacts/app.html)。
- 文中的程式碼行號以 commit `8fd286b` 為準。
- 分支：`redesign/metro`。
- 開發流程：TDD。依第 6 節的切片順序，一次一個切片，紅 → 綠。審查通過前不寫實作。

擁有者裁決（2026-12-02，不再討論）：
1. RLS 測試移出 P1，另開切片 R1。
2. 點帳本選單外時，焦點拉回帳本按鈕。
3. 深淺色沿用 meta 機制。
4. 後端必須相容前一版前端（第 10 節）。
5. 深色模式路線色上的文字色為 `#0B0D10`。

## 1. 目的

P1 換掉整個 App 的外殼：導覽、帳本識別、登入頁、PWA 更新機制。完成後應達到以下三點，每點都有可驗證的條件：

| 結果 | 驗證 |
|---|---|
| 任何頁面都看得出目前在哪本帳上 | S1-4、S1-6，加上第 8 節的外殼截圖 |
| 導覽是 4 個目的地 | S1-1、S2 |
| 新版本能推送到已安裝的 PWA | S4，加上第 8 節「PWA 更新提示」實機項目 |

頁面內容（記帳、明細、本月、設定）在 P1 維持舊版面，P2–P5 再逐頁替換。

## 2. 範圍

### 2.1 要做

1. **設計 token**：`src/styles/tokens.css` 依 UI-SPEC 第 2 節整份重寫（D0、D1）。
2. **Icon 元件**：`src/components/Icon.tsx`（D9）。
3. **外殼重寫**：`src/components/Layout.tsx` 加上新檔 `src/styles/shell.css`（D2、D3、D4）。
4. **路由**：新增 `src/AppRoutes.tsx`，由 `src/App.tsx` 使用（D10）。
   - 新增 `/month`；`/charts`、`/budgets` 導向 `/month`。
   - 新增 `/settings/budgets`，暫時渲染現有的 `Budgets`。
5. **暫時的本月頁**：`src/pages/Month.tsx`。
   - 以 lazy 載入，default 匯出。
   - 內容依序渲染現有的 `Budgets` 與 `Charts`。
   - P4 會整頁取代。
6. **登入頁重寫**：`src/pages/Login.tsx`，依 UI-SPEC 第 9 節。保留現有的錯誤解析、登入後導向、開放導向防護。
7. **帳本成員數**：`fetchLedgers` 回傳 `member_count`（D5）。
8. **PWA 換版**：`vite-plugin-pwa`、圖示、`index.html`、刪除舊的 service worker 與 manifest（D6、D7）。
9. **更新提示**：`src/components/UpdatePrompt.tsx`（D6）。
10. **測試基礎設施**（D8）。

### 2.2 不做

| 項目 | 屬於 |
|---|---|
| 記帳、明細、本月正式版、設定頁的新版面 | P2–P5 |
| 儲存按鈕使用帳本色、「記入 {帳本}」 | P2 |
| 明細路線使用帳本色 | P3 |
| 切換帳本時清除記帳分類與明細篩選 | P2、P3 |
| 伺服器連線中斷提示 | P2 |
| 設定首頁新版面、`/settings/budgets` 的入口 | P5；P1 期間只能直接輸入網址進入 |
| `Home.tsx:574` 的 `/budgets` 連結 | 不改；它會導向 `/month`，P2 重寫記帳頁時移除 |
| RLS 測試基礎設施 | 切片 R1，排在 P6 之前 |
| 選單的 `Home`／`End`／`Tab` 鍵、深淺色兩種 `theme-color` | P7 |
| 自架 Supabase | P6 |

## 3. 與上層規格的差異

| 項目 | 上層規格 | P1 做法 | 處理 |
|---|---|---|---|
| 手動深淺色 | UI-SPEC 2.2 寫 `data-theme` | meta 機制（D0） | 切片 8 修正 UI-SPEC 2.2 |
| 樣式檔 | UI-SPEC 12.3 寫重寫 `style.css` | 外殼放 `shell.css`，`style.css` 只刪舊外殼規則（D2） | P5 結束時整併 |
| 選單定位 | 原型以 `getBoundingClientRect` 計算 | CSS 絕對定位（D4） | 不影響外觀 |
| 導覽快取與更新 | UI-SPEC 12.1b 寫 network-first | 預快取加「有新版本」提示；「稍後」只隱藏到 App 回到前景（D6） | 切片 8 修正 UI-SPEC 12.1b |
| 群組色鍵順序 | UI-SPEC 2.1 的 g5–g8 為棕、青綠、草綠、桃紅 | 依舊色相重排為桃紅、草綠、青綠、棕（D1） | 切片 8 修正 UI-SPEC 2.1 |
| 三處換色驗收 | UI-SPEC 12.1d 寫三處一起換色 | P1 只驗頂欄色帶、側欄色帶與選單色條；儲存按鈕 P2、明細路線 P3 | 切片 8 修正 UI-SPEC 12.1d 的 P1 完成條件 |

## 4. 設計決策

### D0. 深淺色與帳本色的選擇器分層

深淺色沿用現行機制：
- `src/lib/theme.ts` 與 `index.html` 的 inline script 修改 `meta[name="color-scheme"]` 的 `content`。
- 這兩個檔案不改。

`tokens.css` 分成三層。每一層只定義自己負責的變數，所以不會因為選擇器權重不同而互相覆蓋。

**第 1 層：淺色基底 `:root`**
- 定義 UI-SPEC 2.1 的所有中性色、狀態色、群組色。
- 定義兩本帳各自的原始色：

  | 變數 | 淺色值 |
  |---|---|
  | `--personal` | `#0070BD` |
  | `--personal-ink` | `#FFFFFF` |
  | `--personal-tint` | `#E3EFF8` |
  | `--family` | `#E8A317` |
  | `--family-ink` | `#1A1E23` |
  | `--family-tint` | `#FBF1DC` |
  | `--income-ink` | `#FFFFFF` |

- 定義帳本衍生色，預設指向個人帳本：
  - `--line: var(--personal)`
  - `--line-ink: var(--personal-ink)`
  - `--line-tint: var(--personal-tint)`

**第 2 層：深色分支**
- 選擇器：
  - `:root:has(> head > meta[name="color-scheme"][content="dark"])`
  - `@media (prefers-color-scheme: dark) { :root:not(:has(> head > meta[name="color-scheme"][content="light"])) }`
- 只重新定義第 1 層的原始色與中性色，數值依 UI-SPEC 2.1 的深色欄。
  - `--personal-ink`、`--family-ink`、`--income-ink` 都是 `#0B0D10`。
  - `--personal-tint` 為 `#172C3D`，`--family-tint` 為 `#382C12`。
- 不碰 `--line`、`--line-ink`、`--line-tint`。

**第 3 層：帳本分支 `:root[data-ledger="shared"]`**
- 只重新定義三個衍生色，讓它們改指向共用帳本：
  - `--line: var(--family)`
  - `--line-ink: var(--family-ink)`
  - `--line-tint: var(--family-tint)`
- 不碰任何原始色。

結果：`var()` 在同一個元素（`:root`）上解析，所以 4 種組合（淺／深 × 個人／共用）都能拿到正確的值，不受選擇器權重影響。第 8 節的截圖要涵蓋這 4 種組合。

### D1. 舊變數對照表

P2–P5 改版前，舊頁面仍使用舊變數。`tokens.css` 末段以註解標示「過渡別名，P5 結束時刪除」。新程式碼不得使用這些別名，這條列為 code review 規則。

| 舊變數 | 處理 | 對應 |
|---|---|---|
| `--ground` `--surface` `--rule` `--ink` `--ink-2` `--ink-3` `--income` `--over` `--shell` `--shell-ink` `--g1`–`--g8` | 同名改值 | UI-SPEC 2.1 |
| `--accent` | 別名 | `var(--personal)`：固定個人藍，不跟帳本變色。舊 CSS 有 18 處把它當文字色用 |
| `--accent-hover` | 別名 | `color-mix(in srgb, var(--personal) 85%, #000)` |
| `--on-accent` | 別名 | `var(--personal-ink)`：淺色白字，對 `#0070BD` 為 5.18:1；深色 `#0B0D10`，對 `#4AA3E8` 約 7.1:1 |
| `--on-income` | 別名 | `var(--income-ink)`：淺色白字對 `#00805A`；深色 `#0B0D10` 對 `#33C48F` |
| `--warn` | 保留舊值 | 淺色 `#B45309`；深色沿用現行 `tokens.css` 的深色值 |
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

其他：
- `::selection` 的文字色改為 `var(--line-ink)`。
- 群組色的鍵依舊色票的色相順序對應，使用者已選的群組顏色只會變深淺，不會變色相：

  | 鍵 | 舊色相 | 新淺色 | 新深色 |
  |---|---|---|---|
  | g1 | 藍 | `#0B6FB8` | `#4AA3E8` |
  | g2 | 橘 | `#D98200` | `#F0A43A` |
  | g3 | 綠 | `#008659` | `#33B884` |
  | g4 | 紫 | `#7A4FB0` | `#A783DB` |
  | g5 | 玫瑰紅 | `#C2307A` | `#E5679F` |
  | g6 | 橄欖綠 | `#6E8B1F` | `#9DBB4A` |
  | g7 | 青綠 | `#0C8C99` | `#36B5C2` |
  | g8 | 棕 | `#A0662A` | `#C99257` |

  這和 UI-SPEC 2.1 群組色票表的 g5–g8 順序不同（色值相同、鍵重排），切片 8 修正 UI-SPEC。

切片 1 的驗證：列出 `src/` 中所有 `var(--…)` 引用的變數名，逐一確認在 `tokens.css` 或 `shell.css` 中有定義，沒有遺漏。指令：

```
grep -rhoE 'var\(--[a-z0-9-]+' src | sort -u
```

這個檢查不進 CI。

### D2. 外殼樣式
- 新外殼的規則放在 `src/styles/shell.css`，class 沿用原型：`.app`、`.topbar`、`.band`、`.tabbar`、`.tab`、`.rail`、`.rail-band`、`.ledger-btn`、`.menu`、`.wordmark`。
- `src/style.css` 第 2 行加上 `@import './styles/shell.css';`，緊接在 tokens 之後。
- `src/style.css` 要刪除的選擇器（只限 `style.css`）：
  - `.app-shell`
  - `.side-rail*`、`.side-nav-link*`
  - `.top-bar*`
  - `.bottom-nav`、`.nav-item`、`.nav-label`、`.nav-icon`
  - `.brand-*`、`.rail-*`
  - `.ledger-switcher-*`、`.ledger-btn*`、`.ledger-chevron*`、`.ledger-popover*`、`.ledger-option*`
  - `.app-content`
  - 第 90–91、112、2338–2350 行引用上述選擇器的複合規則，一併刪除或改寫。
- 保留：`.ledger-mark*`（`Home.tsx:337` 使用）、`.entry-ledger-strip`、`.skip-link`、`.offline-banner`、`.visually-hidden`。
- Safe area 依原型的 grid 寫法：
  - 頂欄 `padding-top: env(safe-area-inset-top)`，高度為 `calc(52px + env(safe-area-inset-top))`。
  - 底部分頁列 `padding-bottom: env(safe-area-inset-bottom)`。
  - 主內容區是 grid 的中間列，不需要另外推移。
- 刪除舊 CSS 與重寫 `Layout` 在同一個切片（切片 4）完成。

### D3. Layout 對外契約

以下行為原樣保留，只換外觀：
- Outlet context 六個欄位：`ledgers`、`currentLedger`、`setLedgerId`、`isLoadingLedgers`、`ledgerError`、`isOffline`。
  - 傳入時以 `satisfies LedgerOutletContext` 檢查型別。
  - `Home.tsx:84,242`、`Settings.tsx:35,140` 依賴這些欄位。
- 離線橫幅：`role="alert"`，文字不變。
- 週期性項目補跑：query key 為 `recurring_catchup` 的查詢。
- localStorage `active-ledger-id` 的讀寫；存的 id 無效時，校正為第一本帳。

變更項目：
- 側欄移除外觀切換、email、登出。這三項在 `Settings.tsx` 都有，功能不會消失。
- 帳本按鈕在帳本尚未載入時，顯示「載入中...」並停用（`disabled`），和現行相同。

`data-ledger` 的規則：
- 帳本資料尚未載入時，值為 `personal`。
- 載入後，等於 `currentLedger.kind`，值只有 `personal` 或 `shared`。不要照抄原型的 `family`。
- 元件卸載時不還原。

### D4. 帳本選單與 landmark

Landmark：
- 手機頂欄：`<header>`（banner），內含字標與頂欄版帳本切換器。
- 桌機側欄：`<aside aria-label="側欄">`，內含字標、側欄版帳本切換器、`<nav aria-label="側欄導覽">`、版本號。
- 底部分頁列：`<nav aria-label="底部導覽">`。
- 主內容：`<main id="main-content">`。
- DOM 中同時存在兩份帳本切換器（頂欄、側欄），CSS 依斷點隱藏其中一份。

帳本按鈕：
- 不設定 `aria-label`。accessible name 就是可見文字，也就是帳本名稱；箭頭圖示設定 `aria-hidden`。
- 屬性：`aria-haspopup="menu"`、`aria-expanded`、`aria-controls`。
- 名稱過長時以省略號截斷：按鈕內文字加上 `min-width: 0`、`text-overflow: ellipsis`。帳本名稱上限是 40 字。

選單：
- `role="menu"`，`aria-label="切換帳本"`。
- 每個選項是 `role="menuitemradio"`，以 `aria-checked` 標示目前帳本。
- 選項內容：
  - 22×8px 路線色條
  - 帳本名稱
  - 第二行說明：個人帳本為「只有你看得到」；共用帳本為「共用 · {member_count} 位成員」，`member_count` 為 `null` 時只寫「共用」
  - 目前帳本加上勾號圖示

外觀：
- `min-width: 220px`、`max-width: calc(100vw - 16px)`。
- 以 `position: absolute` 掛在切換器容器下方 6px。
- 頂欄版靠右對齊（`right: 0`），側欄版靠左對齊（`left: 0`）。

焦點行為：
- 開啟時，焦點移到目前帳本那一項。
- 上下方向鍵在選項間循環移動焦點。
- Esc：關閉，焦點回到按鈕。
- 選擇一個帳本：關閉，焦點回到按鈕。
- 點選單外：關閉，焦點回到按鈕（擁有者裁決）。

### D5. 成員數
- `fetchLedgers` 的第二個查詢（`api.ts:43-46`）改成：
  - 拿掉 `.eq('user_id', userId)`。
  - select `ledger_id, user_id, role`。
- 在前端計算：
  - `my_role`：取 `user_id === userId` 那一列的 `role`；找不到時為 `member`（現行預設）。
  - `member_count`：該 `ledger_id` 的列數；完全沒有列時為 `null`。
- `Ledger` 型別新增必填欄位 `member_count: number | null`。回傳的物件只包含 `ledgers` 表的欄位，加上 `my_role` 與 `member_count`。
- RLS：現有 policy「Members can select ledger_members」（m2 migration 第 357–360 行，`is_ledger_member(ledger_id)`）只回傳使用者所屬帳本的成員列。不新增查詢形態，也不改 policy。
- 查詢失敗時，維持現行行為：整個 `fetchLedgers` 丟錯，`Layout` 顯示 `ledgerError`。

### D6. PWA 換版

**策略**
- 採用預快取加更新提示，不改回 network-first。
  - 理由：主畫面 PWA 從背景回到前景時，不會發出導覽請求，所以 network-first 也不能保證拿到新版。
  - 真正的換版時機由兩件事控制：「回到前景時檢查更新」與「提示」。
- 舊版前端在使用者按「更新」前可能還會繼續使用一段時間，所以第 10 節要求後端相容前一版前端。

**`vite.config.ts`**
- 以具名匯出 `pwaOptions` 宣告設定，型別寫成 `satisfies Partial<VitePWAOptions>`；`plugins` 使用 `VitePWA(pwaOptions)`。
- 內容：

```ts
export const pwaOptions = {
  registerType: 'prompt',
  injectRegister: false,
  filename: 'sw.js',
  devOptions: { enabled: false },
  manifest: {
    name: '個人記帳',
    short_name: '個人記帳',
    description: '家庭與個人日常記帳',
    start_url: '/',
    display: 'standalone',
    lang: 'zh-Hant',
    theme_color: '#23272D',
    background_color: '#23272D',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    navigateFallback: '/index.html',
    cleanupOutdatedCaches: true,
  },
} satisfies Partial<VitePWAOptions>;
```

- `filename: 'sw.js'` 維持舊檔名，讓已安裝舊版的裝置能直接接手更新。
- `lang` 與 `index.html` 的 `<html lang="zh-Hant">` 一致。
- 不設定 `runtimeCaching`：跨網域的 Supabase 請求一律不經 service worker 快取。

**`UpdatePrompt`（`src/components/UpdatePrompt.tsx`）**
- 以 `useRegisterSW({ onRegisteredSW })` 取得：
  - `needRefresh: [boolean, setter]`
  - `updateServiceWorker`
- 元件內部有 state `dismissed`（預設 false）。
- 顯示條件：`needRefresh[0] && !dismissed`。顯示時用 `role="status"` 的 toast，內容為「有新版本」，加上兩個按鈕：
  - 「更新」：呼叫 `updateServiceWorker(true)`。
  - 「稍後」：`dismissed = true`。
- `onRegisteredSW(url, registration)`：存下 `registration`（可能是 `undefined`，此時不做任何事），並註冊 `document` 的 `visibilitychange`。每次 `document.visibilityState === 'visible'` 時：
  - 若 `registration.waiting` 存在，把 `dismissed` 設回 false，讓提示重新出現。
  - 否則呼叫 `registration.update()`。
- 不處理 `offlineReady`，因為目前只支援連線使用。

**`src/main.tsx`**
- 刪除手寫的 service worker 註冊。
- 在 `<App />` 旁邊渲染 `<UpdatePrompt />`。
- 啟動時，如果 `'caches' in window`，就呼叫 `caches.delete('ivan-account-shell-v1')` 刪掉舊的手寫快取。這段不寫單元測試，由第 8 節的實機更新驗證涵蓋。

**`index.html`**
- 刪除 `<link rel="manifest" href="/manifest.webmanifest">`，改由外掛注入。
- `theme-color` 改為 `#23272D`。
- `apple-touch-icon` 改指向 `/icons/apple-touch-icon-180.png`。
- 新增 `<meta name="apple-mobile-web-app-capable" content="yes">`，以及 `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`。
- favicon 維持 `/icon.svg`（內容更新，見 D7）。

**`src/vite-env.d.ts`**
- 新增 `/// <reference types="vite-plugin-pwa/react" />`。

**其他**
- 首次部署時，舊的 `sw.js` 會被新版取代，使用者會看到一次「有新版本」，這是預期行為。

### D7. 圖示
- `public/icon.svg` 重畫：
  - 512×512 畫布，`#23272D` 底。
  - 中央兩條水平圓端色帶，左緣對齊：
    - 上方 `#0070BD`（`--personal`），寬 60%。
    - 下方 `#E8A317`（`--family`），寬 40%。
    - 兩條各高 8%。
  - 所有內容都在 maskable 安全區內：以畫布中心為圓心、直徑為畫布寬 80% 的圓。
- PNG 以 headless Chromium 對這個 SVG 截圖一次性產生，產生方式寫在 commit message，不放產生腳本：
  - `public/icons/icon-192.png`
  - `public/icons/icon-512.png`
  - `public/icons/icon-maskable-512.png`
  - `public/icons/apple-touch-icon-180.png`

### D8. 測試基礎設施

**devDependencies**

| 套件 | 版本範圍 |
|---|---|
| `vitest` | `^3.2.0` |
| `jsdom` | `^25.0.0` |
| `@testing-library/react` | `^16.1.0` |
| `@testing-library/dom` | `^10.4.0` |
| `@testing-library/user-event` | `^14.5.0` |
| `@testing-library/jest-dom` | `^6.6.0` |
| `vite-plugin-pwa` | `^1.0.0`（peer 支援 Vite 6） |

**`vitest.config.ts`**（獨立檔案，不併入 `vite.config.ts`）
- `plugins: [react()]`
- `define: { __APP_VERSION__: JSON.stringify('0.0.0-test') }`
- `test.environment: 'jsdom'`：所有測試都在 jsdom 執行，包括 S5
- `test.setupFiles: ['src/test/setup.ts']`
- `test.globals: false`：一律從 `vitest` import
- `test.include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts']`
- `resolve.alias`：`virtual:pwa-register/react` 指向 `src/test/stubs/pwa-register-react.ts`

**`src/test/stubs/pwa-register-react.ts`**

```ts
export function useRegisterSW() {
  return {
    needRefresh: [false, () => {}] as [boolean, (v: boolean) => void],
    offlineReady: [false, () => {}] as [boolean, (v: boolean) => void],
    updateServiceWorker: async () => {},
  };
}
```

**`src/test/setup.ts`**
- 第一行：`import '@testing-library/jest-dom/vitest'`。
- 全域 mock `src/lib/supabase`：

```ts
vi.mock('../lib/supabase', () => {
  const fail = () => { throw new Error('測試不得連線 Supabase'); };
  return {
    supabase: {
      from: vi.fn(fail),
      rpc: vi.fn(fail),
      auth: {
        getSession: vi.fn(fail),
        onAuthStateChange: vi.fn(fail),
        signInWithOAuth: vi.fn(fail),
        signOut: vi.fn(fail),
      },
    },
  };
});
```

  `.env` 在版控中，這個 mock 確保任何測試都不會打到 Supabase Cloud。個別測試需要時，以 `vi.mocked(supabase.from).mockImplementation(...)` 覆寫。
- `afterEach`：
  - `cleanup()`
  - `vi.clearAllMocks()`
  - `localStorage.clear()`、`sessionStorage.clear()`
  - `delete document.documentElement.dataset.ledger`
  - `window.history.replaceState({}, '', '/')`

**`src/test/fixtures.tsx`**
- `makeAuth(overrides?)`：回傳完整的 `AuthContextType`。
  - 預設為已登入：`session` 是含 `user: { id: 'u-self', email: 'self@example.com' }` 的假 session。
  - `user` 由 `session.user` 推導。
  - `loading: false`、`isUnauthorized: false`、`signOut: vi.fn()`。
  - `makeAuth({ session: null })` 會得到 `user: null`。
- `renderWithProviders(ui, { route = '/', auth = makeAuth() })`：
  - 每次呼叫都新建 `QueryClient({ defaultOptions: { queries: { retry: false } } })`。
  - 依序包上 `QueryClientProvider`、`AuthContext.Provider`、`MemoryRouter initialEntries={[route]}`。
- `LocationProbe`：`<p data-testid="pathname">{useLocation().pathname}</p>`。
- `mockQuery(result)`：回傳一個 thenable 的查詢鏈替身，`select`、`eq`、`order` 都回傳自己，await 後得到 `result`（`{ data, error }`）。S6 依表名分派使用。
- 所有互動測試一律用 `const user = userEvent.setup()`。

**型別與 script**
- `tsconfig.app.json` 已包含 `src`，測試檔由它檢查；jest-dom 型別由 setup 檔的 import 帶入。
- `tsconfig.node.json` 的 include 改為 `["vite.config.ts", "vitest.config.ts", "tests"]`。
- `package.json` scripts 新增 `"test": "vitest run"`。
- CI：job 名稱改為 `Lint, Test & Build`，在 lint 之後執行 `npm test`。

### D9. Icon
- `src/components/Icon.tsx` 匯出 `Icon({ name, size = 20 })`，輸出：

```html
<svg class="i" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
```

  線寬 1.8，圓端圓角，不填色。
- `name` 的型別是原型 `ICON` 物件的鍵，也就是 UI-SPEC 2.5 節列出的圖示：
  `pen` `list` `month` `gear` `down` `left` `right` `back` `cal` `note` `search` `check` `book` `tag` `target` `repeat` `users` `file` `sun` `out` `key` `x`。
- 路徑資料逐字取自原型。

### D10. `App` 與 `AppRoutes` 分工
- `src/AppRoutes.tsx` 匯出 `AppRoutes`，包含頂層 `<Suspense fallback={...}>` 與 `<Routes>`。
- 頁面匯入方式：
  - `Home` 維持具名同步匯入：`import { Home } from './pages/Home'`。
  - 其他 11 個頁面以 lazy 載入 default 匯出：`Transactions`、`Categories`、`Budgets`、`Charts`、`Month`、`Settings`、`LedgersSettings`、`WhitelistSettings`、`RecurringSettings`、`Login`、`NotFound`。
- `src/App.tsx` 保留現行的 `QueryClient` 設定、`AuthProvider` 與 `BrowserRouter`，內容只渲染 `<AppRoutes />`。
- 切片 4 到切片 5 之間，導覽已經有「本月」（`/month`），但路由要到切片 5 才存在，會落到 NotFound。這是兩個切片之間的過渡狀態，不需要處理。

## 5. 檔案清單

新增：
- `src/AppRoutes.tsx`
- `src/components/Icon.tsx`
- `src/components/UpdatePrompt.tsx`
- `src/pages/Month.tsx`
- `src/styles/shell.css`
- `src/test/setup.ts`、`src/test/fixtures.tsx`、`src/test/stubs/pwa-register-react.ts`
- `vitest.config.ts`
- `public/icons/icon-192.png`、`public/icons/icon-512.png`、`public/icons/icon-maskable-512.png`、`public/icons/apple-touch-icon-180.png`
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
- `docs/UI-SPEC.md`：2.1 群組色票鍵順序、2.2、12.1b、12.1d、第 10 節後端相容規則

刪除：
- `public/sw.js`
- `public/manifest.webmanifest`

## 6. 切片順序

每個切片結束時，`npm run lint && npm run typecheck && npm test` 都要通過。有測試的切片照紅 → 綠進行。

| # | 切片 | 測試 |
|---|---|---|
| 0 | 測試基礎設施（D8）、CI | 煙霧測試：S1-12 版本號在現行 `Layout` 下就應通過，用來證明基礎設施可用。此時 fixture 的帳本資料不帶 `member_count` |
| 1 | `tokens.css` 重寫與舊變數對照表（D0、D1） | D1 的 grep |
| 2 | `Icon.tsx`（D9） | 無獨立測試；由第 8 節截圖涵蓋 |
| 3 | `fetchLedgers` 成員數（D5） | S6 |
| 4 | `Layout` 重寫、`shell.css`、刪除舊外殼 CSS（D2、D3、D4） | S1 |
| 5 | `AppRoutes`、`Month`、`/settings/budgets`（D10） | S2 |
| 6 | `Login` 重寫 | S3 |
| 7 | PWA：外掛設定、刪除 `sw.js` 與 manifest、`index.html`、圖示、`UpdatePrompt`、`main.tsx`（D6、D7） | S4、S5 |
| 8 | 文件：修正 UI-SPEC（第 3 節列出的差異、D1 的群組色鍵順序、第 10 節的規則）；P1 完成報告 | — |

## 7. 測試 seam 與測試案例

原則：
- 透過公開介面測試行為。
- 只在系統邊界 mock：`src/lib/supabase`（全域）、`src/lib/api`、`virtual:pwa-register/react`。
- 路由測試把頁面元件換成替身，因為頁面行為不在路由測試的範圍內。
- 不斷言 CSS class。
- 期望值來自 UI-SPEC 的文字或本計畫的決策。

### S1. `Layout`（`src/components/Layout.test.tsx`）

測試方式：
- 路由結構：

```tsx
<Routes>
  <Route element={<Layout />}>
    <Route path="*" element={<OutletProbe />} />
  </Route>
</Routes>
```

  以 `renderWithProviders(..., { route })` 渲染。
- `OutletProbe` 輸出：

```tsx
<p data-testid="outlet">{currentLedger?.name ?? ''}|{String(isOffline)}</p>
```

- `vi.mock('../lib/api')`：
  - `fetchLedgers` 回傳兩本帳：「個人帳本」（personal，`member_count: 1`）、「家庭」（shared，`member_count: 4`）。
  - `runLedgerRecurringRules` 回傳 0。
- 頂欄相關查詢一律用 `within(screen.getByRole('banner'))`，側欄用 `within(screen.getByRole('complementary', { name: '側欄' }))`。

測試案例：
1. `getByRole('navigation', { name: '側欄導覽' })` 與 `getByRole('navigation', { name: '底部導覽' })` 各有 4 個連結，依序名稱與 href 為：「記帳」`/`、「明細」`/transactions`、「本月」`/month`、「設定」`/settings`。
2. route 為 `/transactions` 時，兩個導覽區的「明細」都有 `aria-current="page"`，其他 3 個連結都沒有。
3. route 為 `/settings/categories` 時，兩個導覽區的「設定」都有 `aria-current="page"`。
4. 載入完成後：
   - 頂欄的 `button { name: '個人帳本' }` 存在，且有 `aria-haspopup="menu"`。
   - `document.documentElement.dataset.ledger === 'personal'`。
   - `outlet` 的文字為 `個人帳本|false`。
5. 點頂欄帳本按鈕後：
   - 按鈕 `aria-expanded="true"`。
   - `getByRole('menu', { name: '切換帳本' })` 內有 2 個 `menuitemradio`。
   - 「個人帳本」那一項：`aria-checked="true"`，文字包含「只有你看得到」。
   - 「家庭」那一項：`aria-checked="false"`，文字包含「共用 · 4 位成員」。
6. 在選單中點「家庭」後：
   - `queryByRole('menu')` 為 null。
   - 頂欄出現 `button { name: '家庭' }`。
   - `dataset.ledger === 'shared'`。
   - `localStorage.getItem('active-ledger-id')` 等於家庭帳本的 id。
   - `document.activeElement` 是頂欄帳本按鈕。
   - `outlet` 的文字為 `家庭|false`。
7. 開啟選單後按 `{Escape}`：選單消失，`document.activeElement` 是頂欄帳本按鈕。
8. 開啟選單後點 `outlet` 元素（選單外）：選單消失，`document.activeElement` 是頂欄帳本按鈕。
9. 開啟選單時，`document.activeElement` 是「個人帳本」項目；按 `{ArrowDown}` 後是「家庭」；再按一次回到「個人帳本」。
10. 預先在 localStorage 存入家庭帳本的 id，載入後頂欄按鈕名稱為「家庭」，`dataset.ledger === 'shared'`。
11. 預先存入 `'not-a-ledger'`，載入後頂欄按鈕名稱為「個人帳本」，`localStorage.getItem('active-ledger-id')` 等於個人帳本的 id。
12. 回歸測試：側欄內有文字「v0.0.0-test」。
13. 本案例覆寫 `fetchLedgers`，讓「家庭」的 `member_count` 為 `null`。開啟選單後，「家庭」項目的說明文字完全等於「共用」，且不包含「位成員」。
14. 觸發 `window.dispatchEvent(new Event('offline'))` 後：
    - 出現 `role="alert"`，文字為「目前處於離線狀態，請連線後再新增或更新資料」。
    - `outlet` 的文字結尾為 `|true`。

### S2. `AppRoutes`（`src/AppRoutes.test.tsx`）

測試方式：

```tsx
renderWithProviders(<><AppRoutes /><LocationProbe /></>, { route, auth })
```

- `auth` 預設為已登入（`makeAuth()`）。
- `vi.mock('./lib/api')`：`fetchLedgers` 回傳一本個人帳本，`runLedgerRecurringRules` 回傳 0。
- 12 個頁面模組全部 mock。每個替身都同時提供具名匯出與 default 匯出：

```ts
vi.mock('./pages/Home', () => {
  const Stub = () => <h1>Home</h1>;
  return { Home: Stub, default: Stub };
});
```

  涵蓋的模組：`Home`、`Transactions`、`Categories`、`Budgets`、`Charts`、`Month`、`Settings`、`LedgersSettings`、`WhitelistSettings`、`RecurringSettings`、`Login`、`NotFound`。

測試案例：
1. route 為 `/charts`：`pathname` 為 `/month`，畫面上有 heading「Month」。
2. route 為 `/budgets`：`pathname` 為 `/month`。
3. route 為 `/settings/budgets`：畫面上有 heading「Budgets」，`pathname` 仍為 `/settings/budgets`。
4. 回歸測試：route 為 `/categories`，`pathname` 為 `/settings/categories`。
5. 回歸測試：`makeAuth({ session: null })`，route 為 `/month`，`pathname` 為 `/login`。

### S3. `Login`（`src/pages/Login.test.tsx`）

測試方式：
- `Login` 直接讀取 `window.location`，所以先以 `window.history.pushState({}, '', url)` 設定網址；setup 會在每個測試後重設。
- `renderWithProviders(<><Login /><LocationProbe /></>, { route: '/login', auth })`，`auth.loading` 為 false。
- 以 `vi.mocked(supabase.auth.signInWithOAuth).mockResolvedValue({ data: {}, error: null } as never)` 覆寫登入呼叫。

測試案例：
1. 在 `makeAuth({ session: null })` 下，畫面顯示：
   - `heading { level: 1, name: '個人記帳' }`
   - 文字「家裡的收支，一人一本，也能一起記。」
   - `button { name: '使用 Google 帳號登入' }`
   - 文字「只有白名單內的帳號可以登入。需要加入請找管理員。」
2. 點登入按鈕後：

```ts
expect(signInWithOAuth).toHaveBeenCalledWith({
  provider: 'google',
  options: { redirectTo: window.location.origin + '/login' },
});
```

3. `makeAuth({ session: null, isUnauthorized: true })`：`role="alert"` 的文字為「此 Google 帳號未被授權使用，請聯絡管理員」。
4. 先 `pushState` 到 `/login?error=access_denied&error_description=access_denied`，在 `session: null` 下渲染：畫面顯示「已取消 Google 登入程序」。
5. 已登入，且 `sessionStorage` 的 `post_login_redirect` 為 `/transactions`：`pathname` 變成 `/transactions`。
6. 開放導向防護的回歸測試：已登入，且 `post_login_redirect` 為 `//evil.example`：`pathname` 變成 `/`。

### S4. `UpdatePrompt`（`src/components/UpdatePrompt.test.tsx`）

測試方式：
- `vi.mock('virtual:pwa-register/react')`，讓 `useRegisterSW` 回傳：
  - `needRefresh: [flag, vi.fn()]`
  - `updateServiceWorker`：spy
- 從 mock 的呼叫參數取出 `onRegisteredSW`。
- `registration` 替身為 `{ waiting: null | {}, update: vi.fn() }`。
- 以 `Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })` 設定前景狀態，再觸發 `document.dispatchEvent(new Event('visibilitychange'))`。

測試案例：
1. `flag` 為 false 時，`queryByText('有新版本')` 為 null。
2. `flag` 為 true 時，`role="status"` 內有文字「有新版本」，以及 `button { name: '更新' }` 和 `button { name: '稍後' }`。
3. 點「更新」：`updateServiceWorker` 以 `true` 被呼叫一次。
4. 點「稍後」：
   - 「有新版本」消失，且 `updateServiceWorker` 沒有被呼叫。
   - 接著以 `registration.waiting = {}` 呼叫 `onRegisteredSW('/sw.js', registration)`，再觸發 visible 的 `visibilitychange`：「有新版本」重新出現。
5. `flag` 為 false，以 `registration.waiting = null` 呼叫 `onRegisteredSW`，再觸發 visible 的 `visibilitychange`：`registration.update` 被呼叫一次。
6. 以 `undefined` 呼叫 `onRegisteredSW('/sw.js', undefined)` 後，觸發 `visibilitychange`：不丟錯。

### S5. PWA 設定（`tests/pwa-config.test.ts`）

測試方式：
- 從 `../vite.config` 匯入具名匯出 `pwaOptions`，在 jsdom 環境執行，以 `node:fs` 與 `node:path` 檢查檔案。
- 可以抓到：誤加 runtime 快取、圖示檔遺失。
- 抓不到：瀏覽器實際的安裝與更新行為（由第 8 節實機驗證負責）。

測試案例：
1. `pwaOptions.workbox.runtimeCaching` 為 undefined。
2. 對 `pwaOptions.manifest.icons` 的每一項：
   - `fs.existsSync(path.join(process.cwd(), 'public', icon.src))` 為 true。
   - 至少有一項同時滿足 `sizes === '512x512'`、`type === 'image/png'`、`purpose === 'maskable'`。

### S6. `fetchLedgers`（`src/lib/api.test.ts`）

測試方式：
- `vi.mocked(supabase.rpc).mockResolvedValue({ data: null, error: null } as never)`。
- `vi.mocked(supabase.from).mockImplementation((table) => ...)` 依表名分派：
  - `ledgers`：`mockQuery({ data: [個人帳本列, 家庭列], error: null })`，資料列只含 `ledgers` 表的欄位：`id`、`name`、`kind`、`created_by`、`created_at`。
  - `ledger_members`：`mockQuery({ data: 成員列, error: null })`。
    - 個人帳本 1 列：`u-self`，role `owner`。
    - 家庭 4 列：`u-self` 為 member，另外 3 位他人。

測試案例：
1. `fetchLedgers('u-self')` 的結果：
   - 家庭：`member_count === 4`，`my_role === 'member'`。
   - 個人帳本：`member_count === 1`，`my_role === 'owner'`。
2. 本案例讓 `ledger_members` 的成員列不含家庭帳本：家庭的 `member_count` 為 `null`，`my_role` 為 `member`。
3. 每個回傳物件的 `Object.keys(...).sort()` 等於：

```
['created_at', 'created_by', 'id', 'kind', 'member_count', 'my_role', 'name']
```

## 8. 非單元測試的驗證

| 項目 | 方式 | 負責人 | 判定 |
|---|---|---|---|
| 登入頁外觀 | 以 headless Chromium 擷取 `npm run preview` 的 `/login`，以及原型的 `#login`，各在 390×844、1280×800 截圖，存到 `.impeccable/review/p1/` | Claude | 完成報告逐項列出與原型的差異（字標、色帶、按鈕、文字、配色）；沒有差異，或每項差異都附理由並經擁有者接受 |
| 已登入的外殼外觀 | 開發環境沒辦法自動完成 Google 登入，由擁有者比對 | 擁有者 | 在 360、390、1280px 下，於淺／深 × 個人／共用 4 種組合，比對頂欄、色帶、分頁列、側欄、選單與原型；逐項列出差異，由擁有者接受 |
| 實機登入 | iOS Safari、iOS 主畫面 PWA、Android Chrome、Android PWA，各做一次：登入，再重新整理 | 擁有者 | 四種情況都維持登入 |
| PWA 更新提示 | 部署 A 版後安裝 PWA；`package.json` 的 version 加 1 再部署 B 版；把 PWA 切到背景再回到前景 | 擁有者 | 出現「有新版本」；按「更新」後，側欄或設定頁顯示 B 版的版本號 |
| 靜態檢查 | `npm run lint && npm run typecheck && npm test && npm run build` | Claude | 全部 exit 0 |
| 初始 JS 大小 | build 後，加總 `dist/index.html` 以 `<script>` 與 `modulepreload` 引用的 JS 檔的 gzip 大小 | Claude | 小於 200 KB（出處：`docs/SPEC.md:206`） |
| 變數定義完整 | D1 的 grep | Claude | 沒有未定義的變數 |

## 9. 完成條件

- **P1 程式完成**：
  - 第 7 節的測試全部存在並通過，CI 執行 `npm test`。
  - 第 8 節由 Claude 負責的項目都達到判定標準，截圖路徑與量測數字寫在 P1 完成報告。
- **P1 關閉**：程式完成，加上第 8 節由擁有者負責的項目全部通過。
  - 擁有者項目未通過前，可以先開始 P2。
  - iOS PWA 登入失敗時，依 UI-SPEC 12.1e 另開切片處理，處理完才能關閉 P1。

## 10. 規則與風險

### 後端相容規則（擁有者裁決，適用 P2–P6）
- Migration 與 RPC 採 expand → contract：
  - 先新增欄位或函式，保留舊的。
  - 等確認所有前端都已更新到新版，才在之後的 migration 移除舊的。
- 一律先部署 migration，再部署前端。
- P6 從 Cloud 切換到自架時，先停用 Cloud 的寫入，再切換前端的 `VITE_SUPABASE_URL`。
- 這條規則會在切片 8 寫進 UI-SPEC 12.1d。

### 風險

| 風險 | 處理 |
|---|---|
| 舊頁面套用新 token 後配色不協調 | 過渡狀態，可以接受；D1 確保每個變數都有定義，`--accent` 固定藍色以維持對比 |
| 首次換版時，使用者看到一次「有新版本」 | 預期行為；上線當天告知家人按「更新」 |
| 使用者一直按「稍後」，停留在舊版 | 每次回到前景都會重新提示；後端相容規則確保舊版仍能運作 |
| iOS 主畫面 PWA 的 OAuth 跳轉 | 由擁有者實機驗證；失敗時依 UI-SPEC 12.1e 另開切片處理 |
| RLS 測試仍然不存在 | 已排入 R1 切片，在 P6 之前完成 |

## 11. 主 session 自我審查修正（2026-12-02）

EGM 第三次審查在 Stage 7 中斷，擁有者決定改由主 session 自我審查。以下修正依 `docs/designs/reviews/v3/` 中斷前的發現，並對照程式碼確認，優先於前文。

| # | 問題 | 修正 |
|---|---|---|
| R1 | `satisfies` 保留窄型別，S5-1 存取 `pwaOptions.workbox.runtimeCaching` 會在 typecheck 得到 TS2339 | S5-1 改為 `expect('runtimeCaching' in pwaOptions.workbox).toBe(false)` |
| R2 | D0 第 2 層「只重新定義原始色與中性色」寫窄了；也沒交代 `color-scheme`、`accent-color` | 深色分支重新定義所有有深色值的變數（中性色、狀態色、群組色、原始色、`--income-ink`、`--warn`），`--line*` 除外。`:root` 保留 `color-scheme: light dark` 與 `accent-color: var(--accent)`；深色分支加 `color-scheme: dark`；淺色 meta 分支只設 `color-scheme: light` |
| R3 | 刪除舊外殼的 focus 規則後，藍框畫在炭灰外殼上對比不足；forced-colors 的目前分頁標示消失 | `shell.css` 加 `.topbar :focus-visible, .rail :focus-visible { outline-color: var(--shell-ink) }`、`.menu :focus-visible { outline-color: var(--accent) }`；forced-colors 下 `[aria-current="page"]` 加 `outline: 2px solid CanvasText`。§3 補充：P1 的 focus 外框維持 `--accent`，UI-SPEC 2.4 的 `--line` 於 P2 起套用 |
| R4 | 會換色的是帳本按鈕內的色條，不是選單色條；選單色條若用 `var(--${kind})` 會組出不存在的 `--shared` | 帳本按鈕內容依序為：18×6px 色條（`var(--line)`，`aria-hidden`）、名稱、箭頭。選單色條：個人帳本 `var(--personal)`、共用帳本 `var(--family)`，以條件判斷，不組變數名。P1 換色驗收改為「頂欄色帶、側欄色帶、帳本按鈕色條」 |
| R5 | 兩份切換器的開關 state 若共用，jsdom 會同時出現兩個 menu | 每份切換器各自持有開關 state，並以 `useId` 產生自己的 menu id；同一時間 DOM 中最多一個 `role="menu"` |
| R6 | 「點選單外」的事件沒有規定；`mousedown` 會讓 user-event 的預設聚焦把焦點移到 body | 在 `document` 監聽 `click`（沿用現行做法），處理時先關閉再 `button.focus()` |
| R7 | 切片 0 的煙霧測試用 `complementary { name: '側欄' }`，現行 `Layout` 沒有這個 landmark | S1-12 改為 `screen.getByText('v0.0.0-test')`；新舊外殼都只渲染一次版本號 |
| R8 | 帳本測試資料放哪裡沒定義；切片 3 讓 `member_count` 變必填後，切片 0 的資料會 typecheck 失敗 | `src/test/fixtures.tsx` 匯出 `makeLedger(overrides)`；切片 3 同步加上 `member_count` 預設值 1 |
| R9 | 直接 `dispatchEvent` 觸發 state 更新會產生 act 警告 | S1-14、S4-4、S4-5、S4-6 的事件觸發以 `act(() => ...)` 包住 |
| R10 | 加入或移除成員後，只 invalidate `['ledger_members', id]`，選單的「N 位成員」要重新整理才更新 | `LedgersSettings.tsx` 的新增、移除成員 mutation 的 `onSuccess` 一併 invalidate `['ledgers']`；檔案列入修改清單 |
| R11 | 第 5 節寫「第 10 節後端相容規則」，容易讀成 UI-SPEC 第 10 節 | 改讀為「UI-SPEC 12.1d：後端相容規則（本計畫第 10 節）」 |
