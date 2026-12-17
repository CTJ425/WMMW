# Stage 6：理解度測試報告

- 審查對象：`docs/designs/p1-shell.md`（第 2 版）
- FeatureRange：第 1–240 行（第 1–4 節）；DetailedRange：第 241–437 行（第 5–10 節）
- 審查者：`egm-comprehension`，只讀本文件，不提供 Goldfish context，不套用文件標準
- 以下兩段轉述為審查者原文。

## FeatureRange 轉述

**這份文件提出什麼（第 1–4 節）**
P1 是改版的第一個階段，只換掉 App 的「外殼」，各頁內容不動。外殼包含導覽、帳本識別、登入頁和 PWA 更新機制。完成後要達到三件事：
- 在每一頁都能從 6px 色帶和選單裡的色條看出目前在哪本帳。
- 導覽縮成 4 個目的地：記帳 `/`、明細 `/transactions`、本月 `/month`、設定 `/settings`。
- 新版本能確實推送到已安裝的 PWA。

具體工作如下：
- **設計 token**：依 UI-SPEC 第 2 節整份重寫 `tokens.css`。深淺色沿用現行做法，也就是改寫 `meta[name="color-scheme"]` 的值，並用 `:has()` 選擇器切換。帳本色依根元素的 `data-ledger` 切換。舊變數全部保留過渡別名，P5 結束時刪除（D1）。
- **外殼**：新增 `Icon` 元件。重寫 `Layout`，新樣式放在 `shell.css`：
  - 手機版：頂欄、色帶、4 分頁底部列。
  - 桌機版：232px 側欄，含直式色帶與版本號。
  - 外觀切換與登出移出側欄，改由 `Settings.tsx` 提供。
  - `Layout` 的對外契約維持不變（D3），包括 Outlet context 的六個欄位、離線橫幅、`active-ledger-id` 的讀寫與校正，以及 `data-ledger` 的取值規則。
- **帳本切換選單（D4）**：DOM 裡有兩份，依斷點隱藏其中一份。採用 menu/menuitemradio 的 ARIA 模式，焦點規則明確，點選單外也會把焦點還給按鈕。選項的第二行顯示成員數。
- **成員數（D5）**：把 `fetchLedgers` 第二個查詢的 user 篩選拿掉，在前端計算 `my_role` 與 `member_count`。理由是 RLS 已經保證只會讀到自己所屬帳本的成員。
- **路由**：路由表抽成 `AppRoutes.tsx`。`/charts` 和 `/budgets` 導向 `/month`。新增暫時的 `Month` 頁（lazy 載入，依序渲染舊的 Budgets 與 Charts）和 `/settings/budgets`。
- **登入頁**：重寫外觀，保留現有的錯誤解析、登入後導向與開放導向防護。
- **PWA（D6、D7）**：
  - 改用 `vite-plugin-pwa`，模式為預快取加「有新版本」提示，取代 UI-SPEC 原本寫的 network-first。
  - 檔名沿用 `sw.js`，不做 runtime 快取。
  - 回到前景時呼叫 `registration.update()`，並刪除舊的手寫快取。
  - 圖示重畫，PNG 一次性產生。
- **測試基礎設施（D8）**：加入 Vitest、jsdom、Testing Library。全域把 supabase mock 成一呼叫就丟錯，CI 也會跑 `npm test`。

**現有系統的運作方式（依本文件描述）**
- 現有外殼使用 `.app-shell`、`.side-rail`、`.bottom-nav` 等 class，`/charts` 和 `/budgets` 是獨立頁面。
- 深淺色由 `theme.ts` 和 `index.html` 的 inline script 改寫 meta。
- PWA 用的是手寫的 `public/sw.js` 與 manifest，快取名稱是 `ivan-account-shell-v1`。
- `fetchLedgers` 先呼叫 `ensure_personal_ledger`，查 `ledgers`，再以 `.eq('user_id')` 查 `ledger_members` 取得自己的角色。
- 目前沒有前端測試，也沒有 RLS 測試。
- 第 3 節列出 P1 與上層規格的五處差異，其中 2.2、12.1b、12.1d 三處要回頭修正 UI-SPEC。

## DetailedRange 轉述

- **第 5 節**：列出要新增、修改、刪除的檔案，包含 6 個測試檔，以及要修正的 UI-SPEC 三節。
- **第 6 節**：工作切成 9 個切片（0–8），依序以 TDD 進行，每個切片結束時 lint、typecheck、test 都要通過。順序是：
  1. 測試基礎設施
  2. token
  3. Icon
  4. 成員數
  5. Layout 與 CSS
  6. 路由
  7. 登入頁
  8. PWA
  9. 文件
- **第 7 節**：規定測試原則與 S1–S6 的案例。原則是只在系統邊界 mock、不斷言 CSS class、期望值要有出處。
  - S1：Layout 的導覽、`aria-current`、選單、焦點、`data-ledger`、localStorage、版本號、離線契約。
  - S2：路由的導向。
  - S3：登入頁的文字、OAuth 參數、錯誤訊息、導向防護。
  - S4：更新提示。
  - S5：PWA 設定，檢查沒有 runtime 快取、圖示檔都存在。
  - S6：成員數計算。
- **第 8 節**：單元測試以外的驗證分兩類。Claude 負責截圖比對、靜態檢查、初始 JS 小於 200 KB、grep 變數完整性；擁有者負責已登入外殼的比對、四種實機登入、PWA 更新。
- **第 9 節**：「程式完成」與「P1 關閉」是兩道門檻。擁有者的項目還沒通過前可以先開始 P2，但 iOS PWA 登入失敗的話，必須另開切片修好才能關閉 P1。
- **第 10 節**：列出風險與對應的處理方式。

## 發現

結論：沒有 Blocker，兩個範圍都能完整轉述。7 項 Major 會讓只讀本文件的實作者無法寫出正確的測試或 CSS。

### C1. Major — 第 288 行：「第一個紅燈」卻「應該通過」，彼此矛盾

S1-12 被指定為「第一個紅燈」，同一句又說它「在現行 `Layout` 下就應該通過」。讀者無法判斷切片 0 的預期結果。另外 S1-12 斷言「v0.0.0-test」，文件沒說現行 Layout 是否已顯示帶「v」前綴的版本號，也沒說 `__APP_VERSION__` 在哪裡定義（第 220 行只有測試設定）。
建議：改寫成「切片 0 的驗收是 S1-12 在現行 Layout 下通過（回歸測試，不是紅燈）」，並註明現行 Layout 已顯示 `v{__APP_VERSION__}` 及 `__APP_VERSION__` 在 `vite.config.ts` 的來源。

### C2. Major — 第 229、361、399–402 行：supabase 替身的形狀與覆寫方式沒有定義

文件只說「替身的每個方法一被呼叫就丟錯」，但 supabase client 是巢狀、可鏈式呼叫的物件（`auth.signInWithOAuth`、`from().select().order().order()`）。S3、S6 要求「覆寫替身」，卻沒說替身結構（`from` 回傳什麼？每層都是 `vi.fn`？）或覆寫 API（`vi.mocked(...).mockImplementation`？測試檔另寫 `vi.mock`？）。只讀本文件寫不出 S6 的 mock。
建議：在 D8 列出替身匯出形狀，例如 `supabase = { auth: {...}, from: vi.fn(), rpc: vi.fn() }`，並附 S6 覆寫鏈式查詢的範例。

### C3. Major — 第 312 行：「頂欄」與「側欄」如何定位沒有說明

選單斷言要用 `within(側欄)` 或 `within(頂欄)`，第 304 行又禁止斷言 CSS class。D4 只定義兩個 nav 的 `aria-label`（「側欄導覽」「底部導覽」），沒說頂欄的 landmark（如 `role="banner"`），也沒說切換器是否在「側欄導覽」nav 內。
建議：在 D3 或 D4 定義頂欄、側欄容器的 role 與 accessible name，並說明切換器放在哪個容器。

### C4. Major — 第 24、133、209 行：`data-ledger` 值與 token 名稱的對應沒寫明

D3 規定 `data-ledger` 只會是 `personal` 或 `shared`，要求「不要照抄原型的 `family`」，但 token 名稱是 `--family`，`tokens.css` 又「依 UI-SPEC 第 2 節整份重寫」。文件沒說 `tokens.css` 必須寫成 `[data-ledger="shared"]` 並對應 `--family`，也沒列出「帳本衍生色」是哪些變數。照抄上層規格可能做出共用帳本不換色的錯誤。
建議：在 D0 或 D1 明寫 `[data-ledger="shared"]` 選擇器與它設定的衍生變數（如 `--ledger: var(--family)`）。

### C5. Major — 第 121 行：頂欄高度與內容區位移不一致

頂欄高度 `52px + safe-area-inset-top`，內容區只往下推 `safe-area-inset-top`。fixed 會蓋住 52px；sticky 或在文件流中則不需再推。
建議：寫明頂欄 `position` 與內容區位移的計算基準。

### C6. Major — 第 128 行：`recurring_catchup` 未定義

文件要求原樣保留「週期性項目補跑查詢：`recurring_catchup`」，沒說它是 query key、RPC 還是其他，也沒說觸發時機；S1 又 mock 了 `runLedgerRecurringRules`（第 311 行），兩者關係不明。
建議：一句話說明，例如「以 query key `recurring_catchup` 呼叫 `runLedgerRecurringRules(ledgerId)`，在切換帳本時觸發」。

### C7. Major — 第 192 行：「稍後：本次不再提示」的「本次」範圍不明

「本次」可能指這次頁面載入、這個 SW 版本或這個 session。第 193 行 `visibilitychange` 會再呼叫 `registration.update()`，之後偵測到更新（甚至更新的版本）要不要再提示，文件沒交代；S4-4 只測 toast 消失。
建議：定義「本次」，例如「直到下一次頁面載入」或「同一個 waiting SW 不再提示」。

### C8. Nit — 第 116 對照第 118 行：刪除規則與新 class 名稱重疊

`style.css` 刪除 `.rail-*`、`.ledger-btn*`，`shell.css` 新 class 就是 `.rail-band`、`.ledger-btn`。建議註明刪除範圍只限 `style.css`。

### C9. Nit — 第 3、166 行：引用外部審查但沒有摘要

「EGM」「A1–A16、N1–N9」「擁有者三項裁決」沒有說明；第 166 行「『失敗時只顯示共用』這條說法刪除」引用第 1 版內容。建議附一句說明，第 166 行改寫成正面規格。

### C10. Nit — 第 413–419 行：「擁有者」與「Claude」角色未定義，`.impeccable/review/p1/` 未說明

建議在文件開頭加一行角色說明。

### C11. Nit — 第 16、59–68 行：P2–P7 與 R1 沒有一覽

建議加一行階段一覽。

### C12. Nit — 第 61、142 行：「路線」「路線色條」「明細路線」沒有解釋

建議附一句術語說明。

### C13. Nit — 第 290 行：Icon 測試涵蓋宣稱缺乏依據

S1、S3 都沒有與圖示有關的斷言。建議在 S1-5 加勾號圖示斷言，或刪除涵蓋宣稱。

### C14. Nit — 第 382 行：toast 的 `role="status"` 只出現在測試

第 49 行與 D6 沒提到。建議補進 D6。

### C15. Nit — 第 395 行：無法判斷圖示是否為 512×512

D6、D7 沒寫 manifest icons 的 `sizes`、`type`。建議在 D6 列出每個 icon 的 `src`、`sizes`、`type`、`purpose`。

### C16. Nit — 第 344、360 行：`renderWithProviders` 範例不是合法 JSX

`<AppRoutes /><LocationProbe />` 缺少 Fragment。建議改成 `<><AppRoutes /><LocationProbe /></>`。

### C17. Nit — 第 347 行：lazy 頁面清單以「等」結尾

建議列出完整清單。

### C18. Nit — 第 195 行：「v1」意思不明

可能與文件版本混淆。建議改成「目前的 App 不支援離線使用」。

### C19. Nit — 第 152 對照第 67 行：P1 期間選單開啟時 Tab 鍵行為未定義

建議註明「P1 中維持瀏覽器預設」。

### C20. Nit — 第 209 行：icon 色帶位置描述不足

缺左緣 x 座標、間距、垂直位置，寬度百分比基準不明。建議補座標或註明以原型某元素為準。

### C21. Nit — 第 119、164 行：以行號指涉其他檔案

建議補完整路徑，改用選擇器或 policy 名稱。
