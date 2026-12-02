# Stage 5：初步 Zoom Out 審查報告

- 審查對象：`docs/designs/p1-shell.md`（全文）
- GoldfishContext：`docs/UI-SPEC.md`、repo 現行程式碼（另可參照 `docs/SPEC.md`）
- 審查者：`egm-zoom-out`（標準 `zoom-out-standard`）、`egm-inventive-catalyst`（Mode: REVIEW）
- 日期：2026-12-02

---

## A. Zoom Out 審查（egm-zoom-out）

### 結論：需修訂（0 Blocker、5 Major、4 Nit）

**上下文是否足夠：通過。** 文件交代了 P1 的目標、範圍與「不做」，並對應 UI-SPEC 12.1d 的 P1 列。多數做法已是最小版本（`Month.tsx` 暫時串接現有頁面、`/settings/budgets` 沿用 `Budgets`、帳本選單改用 CSS 定位）。問題集中在兩類：**既有機制被忽略**（主題切換、Outlet context、`.ledger-mark`）與**範圍外溢**（RLS 基礎設施、manifest 抽檔）。

### Major

#### ZO-M1. `data-theme` 與現有主題機制不符，`theme.ts` 不在修改清單
- 影響範圍：§1.1 第 1 項、§3。
- 現況：
  - `src/lib/theme.ts:20-35` 不寫 `data-theme`，改的是 `<meta name="color-scheme">` 的 `content`，並存入 localStorage 的 `color-scheme`。
  - `src/styles/tokens.css:63-140` 用 `:root:has(> head > meta[name="color-scheme"][content=...])` 加 `prefers-color-scheme` 切換深淺色。
  - `index.html:11-18` 用 inline script 在首屏前同步 meta。
- 問題：新 `tokens.css` 若改用 `[data-theme]`，而 `theme.ts` 不改，`Settings.tsx:40,100` 的外觀切換就會失效，§1.2「功能不會消失」的前提不成立。UI-SPEC 2.2 本身也矛盾：要求「寫入 `data-theme`」又說「沿用現有的 `theme.ts`」。
- 建議（擇一寫進 D 決策）：沿用 meta `color-scheme` 選擇器、P1 不引入 `data-theme` 並修正 UI-SPEC 2.2；或把 `src/lib/theme.ts` 與 `index.html` inline script 列入修改清單，並補主題切換測試。

#### ZO-M2. Layout 重寫沒寫明要保留的既有責任
- 影響範圍：§1.1 第 3 項、D3、S1。
- 現有 `Layout.tsx` 另外負責：
  - 離線偵測與 `offline-banner`（`Layout.tsx:291-311, 457-461`）
  - 週期性規則補跑（`Layout.tsx:327-340`）
  - Outlet context 契約：`ledgers, currentLedger, setLedgerId, isLoadingLedgers, ledgerError, isOffline`（`Layout.tsx:463-472`，型別在 `src/components/ledgerContext.ts:10`）；`Home.tsx:84,242`、`Settings.tsx:35,140` 依賴 `isOffline`。
- 問題：文件只在 S1 間接提到 mock `runLedgerRecurringRules`；§1.2 把連線中斷提示排到 P2，卻沒說 P1 期間現有離線列保留或移除。
- 建議：新增 D 決策「Outlet context 契約不變；離線列與週期性補跑原樣保留，P2 再由連線中斷提示取代」，S1 補一個案例驗證 Outlet context 仍提供 `isOffline` 與 `setLedgerId`。

#### ZO-M3. D2 刪除 `.ledger-*` 規則會讓保留中的舊頁面失去樣式
- 影響範圍：D2、D1。
- 現況：`src/pages/Home.tsx:337` 仍使用 `ledger-mark ledger-mark-${ledgerKind} ledger-mark-surface`。`style.css:175-187, 803-810` 直接用 `--ledger-personal`、`--ledger-shared`、`--ledger-*-shell`。
- 建議：D2 的刪除範圍改為「只有 `Layout.tsx` 用到的 class」，實作前 grep `src/pages/` 確認無其他引用；D1 明訂別名涵蓋現有 `tokens.css` 的每一個變數名，而不只舉例。

#### ZO-M4. S7 在外殼階段建立 RLS/pgTAP 與 `supabase start` CI，屬於範圍外溢
- 影響範圍：D5、S7、§8 第 2 列。
- 依據：`ledgers` 的 select policy 是 `is_ledger_member(id)`（`supabase/migrations/20261122000001_m2_ledgers_categories_transactions.sql:352-354`），`ledger_members` 的是 `is_ledger_member(ledger_id)`（同檔 `:358-360`）。P1 不改任何 policy 或 migration，S7 驗證的是 P1 沒動到的不變量。
- 問題：為一個案例在外殼階段建立整套 pgTAP、新 CI job、Docker 啟動，偏離 P1 目標。D5 寫「在 CI 的 RLS 測試中**補**一個案例」，S7 卻寫「repo 目前沒有任何 RLS 測試」，文件內部不一致。
- 建議：S7 移出 P1，獨立成「補齊 SPEC §7 承諾的 RLS 測試」切片（`SPEC.md:273, 283, 294`），P1 的 D5 只引用上述兩條 policy 作為依據。

#### ZO-M5. D6 的 `navigateFallback` 與 UI-SPEC 12.1b 的 network-first 不一致，S5 把差異寫進測試
- 影響範圍：D6、S5 第 3 項。
- 現況：UI-SPEC 12.1b 規定「導覽請求使用 network-first，失敗時回傳快取的 `index.html`」；現有 `public/sw.js:32-37` 是 network-first；generateSW 的 `navigateFallback` 由 precache 直接回應導覽請求，實為 cache-first。
- 判斷：在 `registerType: 'prompt'` 下，cache-first 加更新提示是外掛的標準做法，不建議另寫 NetworkFirst runtimeCaching。
- 建議：D6 明確記錄「刻意採用預快取 shell，以更新提示取代 network-first」，並修正 UI-SPEC 12.1b。

### Nit

#### ZO-N1. 抽出 `src/pwa/manifest.ts` 可能造成 tsconfig 專案邊界問題；S5 大半是常數對常數
- `vite.config.ts` 屬於 `tsconfig.node.json`（`composite: true`，`include` 只有 `vite.config.ts`，`tsconfig.node.json:3,23`）。從它匯入 `src/pwa/manifest.ts` 可能觸發 TS6307，讓 `tsc -b` 失敗；同一檔也同時屬於 `tsconfig.app.json`。（審查者未實際執行 `tsc -b` 驗證。）
- S5 第 1 項逐欄斷言字面值，屬改動偵測型測試；真正有價值的是第 2 項（圖示檔存在）與「無 runtimeCaching」。
- 建議：設定留在 `vite.config.ts` 或放根目錄並加入 `tsconfig.node.json` include；S5 只保留圖示存在檢查，或在 CI build 後檢查 `dist/manifest.webmanifest`。

#### ZO-N2. D7 自寫 headless Chromium 腳本，所需依賴未列在 §4
- `package.json:23-36` 沒有 Playwright 或 Puppeteer，§4 也未列，`scripts/gen-icons.mjs` 的執行環境不明。
- 建議：改用 `@vite-pwa/assets-generator` 一次產生後 commit；或不留腳本，只 commit PNG 並註明來源。

#### ZO-N3. `navigateFallbackDenylist` 排除 `/auth/` 沒有實際對象
- app 網域上沒有 `/auth/` 路由；OAuth 回呼在 Supabase 網域；回到前端的位置是 `window.location.origin + '/login'`（`src/pages/Login.tsx:83`），必須由 SPA 處理。
- 建議：刪除，或寫明要防的具體路徑。

#### ZO-N4. UI-SPEC 4.3「切換帳本時清除目前選取的分類與明細篩選」沒有歸屬
- 建議：在 §1.2 加一行「由 P2/P3 頁面在 `currentLedger` 改變時自行重設」。

### 已確認、不需修改
- §1.2 前提成立：`Settings.tsx:40,100`（外觀切換）、`Settings.tsx:34,68`（登出）存在。
- 版本號：`vite.config.ts:12-14` 已有 `__APP_VERSION__` define，`Layout.tsx:438` 已顯示版本號。
- 登入頁保留邏輯：S3 第 5、6 項對應 `Login.tsx:12-28` 的開放導向防護；第 4 項對應 `Login.tsx:36-74` 的錯誤解析。
- D5 替代做法（參考，非必改）：`fetchLedgers` 已對 `ledger_members` 發第二次查詢（`src/lib/api.ts:43-46`），可改為查回可見帳本的所有列後在前端計數。

---

## B. Inventive Catalyst 審查（egm-inventive-catalyst，REVIEW）

**整體判斷**：以下項目不算假性妥協：D1 別名過渡層、D2 樣式分檔、§1.2 取捨（`Settings.tsx:34,40,68,100` 已有登出與外觀切換）、S7 依 UI-SPEC 12.1c 補 RLS 基礎設施。另有 4 處把未檢查的取捨當成不可避免，或沒發現其中的矛盾。

### IC-1. 導覽要「network-first」又要「提示後才更新」，矛盾未處理（Major）
- 影響範圍：D6、S5 第 3 案、UI-SPEC 12.1b 與 12.1e。
- 假性妥協：
  - UI-SPEC 12.1b（`UI-SPEC.md:464`）要求 network-first；D6 用 `registerType: 'prompt'` 加 `navigateFallback: '/index.html'`，實為 cache-first。S5 把偏離固定成測試。
  - 真實矛盾是「HTML 一定最新」對「HTML 與 precache 的 JS 版本一致、由使用者決定何時換版」。現行 `public/sw.js:33-37` 是 network-first；改 prompt 後，已安裝的 PWA 會一直跑舊版直到按「更新」。prompt 模式預設只在導覽或註冊時檢查更新，iOS 主畫面 PWA 常駐背景，可能很久不檢查。
  - 文件靠 12.1e 的人工步驟「上線當天請家人重開 App 一次」兜底；P1–P5 期間後端 schema 與 RPC 持續變動，舊前端打新後端的時間會拉長。
- 建議：
  - 明確選擇「precache app shell 加 prompt」，並修正 UI-SPEC 12.1b。
  - Self-Service：在 `useRegisterSW` 的 `onRegisteredSW` 中，於 `visibilitychange` 與固定間隔（30–60 分鐘）呼叫 `registration.update()`。
  - S4 或 S5 補案例：`onRegisteredSW` 會排程更新檢查。
- 次生負擔：定期請求 `/sw.js` 的少量流量；提示較常出現；計時器與監聽器清理；測試需 fake timers。

### IC-2. 裝飾用的成員數綁進關鍵的帳本清單查詢，「失敗退回」實際不存在（Major）
- 影響範圍：D4、D5、§8 第 2 列、S6。
- 假性妥協：
  - 主查詢錯誤經 `assertOk` 直接丟出（`src/lib/api.ts:36-41`），嵌入一失敗整個帳本清單就失敗，所有頁面的 `currentLedger` 為 null（`Layout.tsx:313-324`）。
  - 風險表寫「查詢失敗時退回顯示「共用」」，D4 也寫「查詢失敗或為 null 時只寫「共用」」；在此設計下查詢失敗只會讓外殼失效。S6 第 2 案只測「沒有 `ledger_members` 欄位」，測不到這個情況。
- 建議：
  - Extraction（零額外往返）：`fetchLedgers` 已有第二個查詢（`src/lib/api.ts:43-46`），去掉 `.eq('user_id', userId)`、改成 `select('ledger_id, user_id, role')`。RLS（`m2...sql:357-360`）只回傳同帳本成員的列；前端用同一份結果算 `roleMap`（篩 `user_id === userId`）與 `member_count`。ledgers 主查詢不變。
  - Beforehand Cushioning：成員查詢失敗時只把 `member_count` 設為 null 並繼續，兌現「退回顯示共用」。
- 次生負擔：資料量隨成員數線性成長（家庭規模可忽略）；`my_role` 改在前端篩選，S6 需補角色映射案例；若失敗不丟錯，`my_role` 的降級值要定義（現行預設 `'member'` 可能誤判擁有者權限）。

### IC-3. 響應式版面把同一互動元件做成兩份，測試 seam 卻當成只有一份（Major）
- 影響範圍：§1.1 第 3 項、D4、S1 第 1、4–9 案。
- 假性妥協：
  - 原型在 rail 與 topbar 各渲染一個 `.ledger-btn`，以 `offsetParent` 挑可見者（`artifacts/app.html:429,440,450,658`）；現行 `Layout.tsx:385-390,446-451` 也掛兩個 `LedgerSwitcher`，各有開關狀態與 document 監聽器。D4 只拿掉 `getBoundingClientRect`，默默接受兩份實例。
  - jsdom 不套用 CSS，兩個按鈕都存在；S1 第 4–9 案的「點帳本按鈕」「焦點回到帳本按鈕」有歧義（`getByRole` 會因多個結果失敗）。
  - S1 第 1 案把兩個同名 `aria-label="主要導覽"` landmark 寫成期望值。
- 建議（擇一寫進 D4）：
  - Dynamics：用 `matchMedia('(min-width:1024px)')` 只渲染目前斷點需要的一份，導覽區比照。
  - Segmentation：開關狀態提升到 `Layout`，兩個按鈕共用同一 state 與選單；測試一律用 `within(rail)` 或 `within(topbar)` 限定範圍。
- 次生負擔：Dynamics 需 stub `matchMedia`，跨斷點時重新掛載會關閉選單、遺失焦點；Segmentation 仍有重複 DOM，需靠 `display:none` 對螢幕閱讀器隱藏。

### IC-4. 冷啟動時帳本色要等網路查詢，共用帳本使用者每次開 App 看到藍轉橘（Nit）
- 影響範圍：D3、S1 第 10 案、UI-SPEC 4.2 的 200ms 色彩過渡。
- 假性妥協：localStorage 只存 `active-ledger-id`（`Layout.tsx:9,345`），冷啟動先畫個人藍、查詢回來後換共用橘。
- 建議（Preliminary Action）：選擇帳本時一併寫入 `active-ledger-kind`，在 `index.html:11-18` 既有 inline script 先設定 `document.documentElement.dataset.ledger`，`Layout` 取得帳本後校正。
- 次生負擔：多一個 localStorage 鍵要與 id 同步；帳本刪除或退出時首畫面可能短暫顯示舊色；inline script 需維持 CSP 相容。

### 附帶觀察（非假性妥協）
- **舊 service worker 的接手過程沒寫明。** 現有安裝註冊的是 `/sw.js`（`src/main.tsx:6-12`），自訂快取 `ivan-account-shell-v1`（`public/sw.js:1`）。
  - D6 沒把「產生的 SW 檔名必須維持 `/sw.js`」寫成約束（目前只是剛好符合外掛預設值）。
  - Workbox 的 `cleanupOutdatedCaches` 不會清除非 Workbox 快取，舊快取會永久殘留。
  - prompt 模式下，部署後第一次開啟時頁面本身已是新版，卻會因 waiting 中的 SW 馬上跳出「有新版本」。
  - 建議在 D6 與 S5 補上這些約束與驗證。
- **D5 的 RLS 敘述正確**：`ledgers` 與 `ledger_members` 的 SELECT 政策都是 `is_ledger_member(...)`（`m2...sql:351-360`），S7 的期望值（0 筆帳本）與此一致。

---

## C. 兩位審查者的分歧

| 議題 | Zoom Out | Inventive Catalyst | 主控台備註 |
|---|---|---|---|
| S7（RLS 基礎設施） | 範圍外溢，移出 P1 | 不算假性妥協，符合 UI-SPEC 12.1c | 需由擁有者裁決；兩方都同意不變量目前成立 |
| D5 成員數查詢 | 嵌入 count 可行，替代做法僅供參考 | 主查詢耦合會讓「失敗退回」落空，建議改用第二查詢 | IC-2 指出的是文件承諾與實際行為不符，屬事實問題，不只是偏好 |
| network-first vs prompt | 記錄偏離並修正 UI-SPEC | 同上，再加上定期 `registration.update()` | 兩方結論一致，IC-1 多一項新鮮度補強 |
