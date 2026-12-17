# Stage 5：初始 Zoom Out 審查報告

- 審查對象：`docs/designs/p1-shell.md`（第 2 版，全文）
- Goldfish context：`docs/UI-SPEC.md`、`docs/SPEC.md`、`artifacts/app.html`、現行程式碼（`src/`、`public/`、`index.html`、`vite.config.ts`、`package.json`）
- 審查者：`egm-zoom-out`（標準 `zoom-out-standard`）、`egm-inventive-catalyst`（Mode: REVIEW），各自獨立執行
- 固定前提（擁有者裁決，不列為問題）：RLS 測試移至 R1；點選單外時焦點回到按鈕；深淺色維持 meta color-scheme 機制

---

## A. egm-zoom-out

**結論：有條件通過，需修訂。** 1 項 Major、4 項 Nit，沒有 Blocker。

### 整體評估

- 背景資訊足夠：第 1 節目標、第 2.2 節排除項、第 3 節差異表都清楚。
- 重用：D3 保留 Layout 對外契約，與 `src/components/ledgerContext.ts` 六個欄位一致；D5 修改既有第二個查詢（`src/lib/api.ts:43-46`），不新增 RPC、不改 policy，`is_ledger_member(ledger_id)` 的說法經 m2 migration 第 357–360 行確認；側欄移除外觀切換與登出，`src/pages/Settings.tsx:40,68,93,154` 仍保有這兩項；兩份帳本切換器並存、`data-ledger` 掛根元素，與 `Layout.tsx` 及 `artifacts/app.html:653` 一致。
- 主要問題集中在 D6：P1 自行改掉上層規格的 PWA 導覽策略。

### F1. D6 把導覽策略從 network-first 改成預快取，理由不成立，還會讓舊版用戶端停留更久【Major】

- 位置：第 3 節第 77 行（「導覽請求」列）；D6 第 170–172、184–186 行；S5 案例 1（第 394 行）；第 10 節第 434 行。
- 問題：
  1. 「避免記帳到一半畫面被重新載入」不是改策略的理由。UI-SPEC 12.1b（`docs/UI-SPEC.md:464-465`）同時要求 network-first 與「有新版本」提示；network-first 只在冷啟動或重新導覽時生效，本來就不會在使用中強制重載。
  2. 唯一實際好處是「外殼立即開啟」，屬過早最佳化。App 明定只支援連線使用（`docs/UI-SPEC.md:437`；D6 第 195 行），沒有 Supabase 回應也記不了帳。
  3. 加重 UI-SPEC 12.1e 的風險「舊 service worker 讓家人停在舊版」（`docs/UI-SPEC.md:502`）。預快取後導覽一律吃快取 `index.html`，一直按「稍後」就可能無限期停在舊版；現行 `public/sw.js:33-37` 是 network-first，這個問題目前不存在。
  4. P6 把後端換到 `api.<domain>`、P7 停用 Cloud（`docs/UI-SPEC.md:439,491-492`）。`VITE_SUPABASE_URL` 在 build 時寫死，停在舊快取的裝置會繼續連已停用的 Cloud。
  5. S5 案例 1 斷言 `runtimeCaching === undefined`，等於禁止回到規格做法（Workbox generateSW 的 network-first 導覽需要 `runtimeCaching`／`NavigationRoute`）。
- 建議：首選照 UI-SPEC 12.1b 做 network-first 導覽（失敗退回快取 `index.html`）加提示，刪除第 3 節「導覽請求」列；S5 案例 1 改為斷言 Supabase 網域不經 SW 快取。若擁有者堅持預快取，須給「稍後」設停留上限（例如下次冷啟動自動套用），並在第 10 節加風險「P6 換 API 網址時舊用戶端仍連 Cloud」及處理方式。

### F2. S5 為兩個斷言改動三處結構，成本與效益不成比例【Nit】

- 位置：D6 第 173 行（`vite.config.ts` 具名匯出 `pwaOptions`）；D8 第 224、236 行（新增 `tests/`、修改 `tsconfig.node.json` include）；S5 第 388–395 行。
- 問題：為驗證設定常數與圖示存在，多開測試目錄、改 node tsconfig、改 build 設定匯出形式；圖示遺失可由 `npm run build` 與實機安裝驗證發現。
- 建議：刪除 S5，或將圖示存在性檢查併入 `src/` 下的 Vitest 範圍（如 `src/pwa-config.test.ts`），省掉 `tests/` 與 `tsconfig.node.json` 修改。

### F3. 舊快取清除放在 `UpdatePrompt` 元件裡【Nit】

- 位置：D6 第 194 行；S4 案例 6（第 386 行）。
- 問題：`caches.delete('ivan-account-shell-v1')` 是一次性遷移清理，與更新提示 UI 職責無關；每次掛載都執行、需要元件測試、沒有移除時程。
- 建議：移到 `src/main.tsx`，與刪除手寫 SW 註冊（D6 第 203 行）放一起，加註「P7 移除」；刪除 S4 案例 6。

### F4. 計畫引用大量會漂移的行號與實作細節【Nit】

- 位置：D2 第 119 行（`style.css` 第 90–91、112、2338–2350 行）、第 120 行（`Home.tsx:337`）；第 2.2 節第 65 行（`Home.tsx:574`）；D3 第 126 行；D5 第 158 行；D8 第 226–233 行逐條列出 `setup.ts` 語句。
- 問題：行號在切片 1–4 修改中會位移，反而誤導實作者；D8 寫到語句層級，超出計畫應有高度。
- 建議：改用選擇器或符號名稱；D8 只保留三條原則（每測試後重設全域狀態、全域阻斷 Supabase、fixture 提供 Provider 包裝）。

### F5. 切片 0 的「第一個紅燈」預期會通過，與 TDD 說法矛盾【Nit】

- 位置：第 6 節第 284、288 行。
- 建議：改稱「以 S1-12 作為基礎設施煙霧測試（預期綠燈）；第一個真正的紅燈從切片 3 的 S6 開始」。

### 檢查過、未列為問題

- `vitest.config.ts` 獨立成檔（D8 第 218 行）：讓測試不依賴 PWA 外掛，合理。
- 抽出 `AppRoutes.tsx`（第 35 行）：現行 `src/App.tsx` 把 `BrowserRouter` 包在內，不抽出無法做路由測試。
- `Icon.tsx` 一次涵蓋 UI-SPEC 2.5 全部圖示：路徑取自原型 `ICON` 物件，成本低。
- D1 舊變數對照表：過渡期讓舊頁面不壞的最小做法，寫明 P5 移除。
- `registration.update()` 掛 `visibilitychange`：PWA 回前景不觸發導覽，需要此機制。

---

## B. egm-inventive-catalyst（REVIEW 模式）

**結論：找到 2 項 Major、2 項 Nit 的假性妥協或矛盾，整體架構沒有 Blocker。**

### 發現 1：「使用者決定換版時機」與「可靠推送新版本」互相拉扯【Major】

- 範圍：D6（第 170–172、192、196 行）；第 1 節目標（第 14 行）。
- 假性妥協：文件把問題簡化成二選一（network-first 可能在記帳中重載 vs. 預快取加提示由使用者決定），選了後者。第 192 行「稍後：關閉 toast，本次不再提示」讓舊版可無限期留著；主畫面 PWA 很少真正關閉所有 client，waiting 的 SW 可能一直不啟用；第 193 行 `registration.update()` 只下載不啟用。這正是 UI-SPEC 第 502 行的風險。P2–P5 改 schema/RPC、P6 刪 Cloud 網址（UI-SPEC 第 459 行）後，「稍後」會從外觀不同變成功能壞掉。衝突的只是「何時重載」，不是「要不要重載」。
- 解法：
  1. Dynamics（安全時機自動套用）：保留預快取與 toast，另在安全點自動呼叫 `updateServiceWorker(true)`，例如 `visibilitychange` 變 hidden 時，或 `needRefresh` 為 true 且無未儲存輸入時（P2 記帳頁可經 context 回報 dirty）。
  2. Blessing in Disguise（不相容訊號轉為強制換版）：在 `index.html` 或 `version.json` 放最低相容版本；或在 Supabase 回應 schema/RPC 不存在（PGRST202、42883）時改顯示不可略過的 toast。
- 次生負擔：dirty 狀態來源需定義（P1 可先只做 hidden 觸發）；iOS 回前景可能多一次白屏；錯誤碼判斷過寬會造成重載迴圈，需「每 session 最多一次」防護。
- IFR：使用者不需理解「更新」，新版在不打斷輸入時自行生效，不相容舊版不可能繼續打 API。

### 發現 2：「無法自動完成 Google 登入」被延伸成「已登入外殼外觀只能人工比對」【Major】

- 範圍：第 8 節（第 414 行）；第 9 節完成條件（第 426 行）。
- 假性妥協：P1 的主要交付（頂欄、色帶、分頁列、側欄、選單）視覺驗證全交給擁有者在 360、390、1280px 人工比對。但外殼外觀不依賴真實 OAuth：S1 已證明 `Layout` 可在假 auth、假 `fetchLedgers` 下完整渲染（第 307–311 行），登入頁截圖流程（第 413 行）已自動化。
- 解法（Extraction + Preliminary Action）：做只在開發時存在的外殼預覽入口（如 `import.meta.env.DEV` 守門的 `/__preview/shell?ledger=shared` 或獨立 Vite 入口 `preview.html`），重用 `src/test/fixtures.tsx` 的 `makeAuth` 與固定帳本資料渲染 `Layout`，由 headless Chromium 與原型並排截圖到 `.impeccable/review/p1/`。擁有者只看截圖簽核並驗證真實登入（第 415 行）。
- 次生負擔：須確保預覽入口不進 production bundle（在第 418 行大小檢查或 S5 類測試斷言 `dist/` 不含）；fixtures 被測試與預覽共用，輕度耦合。

### 發現 3：舊變數別名的使用禁令只靠人工 code review【Nit】

- 範圍：D1（第 91、113 行）；第 8 節（第 419 行）。
- 解法：別名移到獨立檔 `src/styles/legacy-aliases.css`（P5 刪除只拿掉一行 import）；加一個 Node 環境 Vitest 測試，掃描 `src/**/*.{css,tsx}` 確認所有 `var(--x)` 有定義，並確認 `shell.css` 與新檔不引用別名。
- 次生負擔：regex 對 `color-mix()`、動態組字串會誤判，需小型允許清單；cascade 順序需固定在 tokens 之後。

### 發現 4：切片 0 的「第一個紅燈」本身是矛盾的【Nit】

- 範圍：第 288 行；第 7 行 TDD 原則。
- 問題：S1-12 從一開始就是綠的，也無法證明測試能失敗；若 `__APP_VERSION__` define 或 jsdom 設定錯了，測試可能因別的原因通過。
- 解法：把紅燈定義成「基礎設施尚不存在」時執行得到紅燈，或暫時改期望值為 `v0.0.0-wrong` 確認失敗再改回；用語改為「煙霧測試／基礎設施驗證」。

### 檢查過、未列為發現

- D5 `fetchLedgers` 全有或全無：原第二個查詢已負責 `my_role`（`src/lib/api.ts:43-47`），失敗本來就致命。
- D4 DOM 中兩份切換器：隱藏的一份不在無障礙樹，各自 `open` 狀態不衝突。
- 舊 `sw.js` 接手：舊 SW 導覽為 network-first（`public/sw.js:33-36`），下次載入即拿到新 `index.html`；`caches.delete('ivan-account-shell-v1')` 對應舊快取名（`sw.js:1`）。

---

## 本階段去重摘要

| 主題 | zoom-out | inventive-catalyst | 合併嚴重度 |
| :--- | :--- | :--- | :--- |
| D6 預快取導致舊版停留、P6 換網址風險 | F1 | 發現 1 | Major |
| 已登入外殼視覺驗證只能人工 | — | 發現 2 | Major |
| 切片 0「第一個紅燈」用語矛盾 | F5 | 發現 4 | Nit |
| S5 結構成本 | F2 | — | Nit |
| 舊快取清除位置 | F3 | — | Nit |
| 行號漂移與 D8 過細 | F4 | — | Nit |
| 舊變數別名無自動守門 | — | 發現 3 | Nit |
