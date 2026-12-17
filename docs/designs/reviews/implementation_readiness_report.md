# Stage 9：實作就緒度報告（DetailedRange）

- 審查對象：`docs/designs/p1-shell.md` 第 104–281 行（§3–§8）
- GoldfishContext：`docs/UI-SPEC.md`、repo 現行程式碼
- 審查者：`egm-implementation-readiness`（標準 `implementation-readiness-standard`）、`egm-codebase-details`（標準 `implementation-readiness-standard`）、`egm-style`
- 模式：uninterrupted，單輪審查，未執行 resolve
- 日期：2026-12-02

## 結論

**還不能開工。** §5 的切片本身清楚，但共用的測試基礎設施（Vitest 設定、型別、模組邊界）有多個決定沒寫，S2 與 S7 照字面執行會失敗，依 §3 檔案清單做完 `tsc -b` 也會失敗。去重後：**5 Blocker、12 Major、多項 Nit**。

| 審查者 | Blocker | Major | Nit |
|---|---|---|---|
| egm-implementation-readiness | 4 | 9 | 11 |
| egm-codebase-details | 3 | 13 | 8 |
| egm-style | 0 | 10 | 10 |

編號說明：IR = implementation-readiness、CD = codebase-details、SY = style；IRR-xx 為主控台去重後的編號。

### 主控台查證
- `.gitignore:8-9` 為 `.env.*` 加 `!.env`，`git ls-files .env` 有輸出，`.env` 確實在版控中（內容為 publishable key，keepalive workflow 也 `source .env`）。因此 IR-B1「CI 沒有 env，匯入時 throw」不成立；實際情況是 CD-M2 所說：測試會建立真的 client 並打到 Supabase Cloud。兩者的結論相同：S2 必須 mock 資料層。
- `tsconfig.node.json` 為 `composite: true`，`include: ["vite.config.ts"]`，與 IR-B2、CD-B1 的描述一致（TS6307 本身未實際執行 `tsc -b` 驗證）。
- `src/lib/supabase.ts:6-12` 在缺 env 時於匯入當下 throw，屬實。
- `supabase/` 下沒有 `config.toml` 與 `tests/`，屬實。

---

## Blocker

### IRR-B1. S2 的 `AppRoutes` 測試會載入真的 `Layout`、`api` 與 Supabase client（IR-B1、CD-M2）
- 位置：L188–200。
- 證據：`App.tsx:4-7` 在模組頂層匯入 `AuthProvider`、`Layout`、`Home`，都會連到 `src/lib/supabase.ts`。S2 只用 `vi.mock` 換頁面（L191）。`Layout`（`App.tsx:44`）會呼叫真的 `fetchLedgers`（`Layout.tsx:317-321`），進而 `supabase.rpc('ensure_personal_ledger')` 與兩次 `from()`（`api.ts:34-46`）。因 `.env` 在版控中，會對 Supabase Cloud 發出真請求；若沒有 env，則在匯入時 throw。兩種結果都不是單元測試該有的。
- 另外：`RequireAuth` 讀的是 `session` 與 `loading`（`RequireAuth.tsx:6,20,28`），L190 的「已登入的使用者」應寫成「`session` 非 null、`loading: false`，`user.id` 有值」；`Layout` 不是頁面，會被真的渲染，需要 `QueryClientProvider`。
- 需寫明：`AppRoutes` 的位置、匯出方式、介面（無 props、回傳 `<Routes>`、是否內含 `Suspense`）；S2 要 mock 的模組（`src/lib/api`，或把 `Layout` 換成只渲染 `<Outlet/>` 的替身）；lazy 頁面的 mock 工廠必須提供 `default` 匯出（`App.tsx:9-18`），測試用 `findBy`。

### IRR-B2. 依 §3 檔案清單實作後 `tsc -b` 會失敗（IR-B2、CD-B1、CD-M8）
- 位置：L104–135、L265、L271。
- 證據：
  - D6 要 `vite.config.ts` 匯入 `src/pwa/manifest.ts`；`tsconfig.node.json` 為 composite 且 include 只有 `vite.config.ts`，會報 TS6307，`npm run build`（`package.json:11`）失敗。該檔同時落在 `tsconfig.app.json:25` 的 `src` 範圍。
  - `virtual:pwa-register/react` 需要 `/// <reference types="vite-plugin-pwa/react" />`；`src/vite-env.d.ts:1-12` 只有 `vite/client`，不在修改清單。
  - 測試檔在 `src/` 下，會被 `tsconfig.app.json:25` 納入 `tsc -b`，測試型別如何提供沒寫。
- 需寫明：`tsconfig.node.json`、`src/vite-env.d.ts`（可能還有 `tsconfig.app.json`）的具體改法並列入 §3；若另建 `vitest.config.ts`，它屬哪個 tsconfig。若依 Stage 8 C4 把 manifest 設定留在 `vite.config.ts`，TS6307 問題消失。

### IRR-B3. Vitest 設定留給實作者決定，且選擇會改變測試結果（IR-B3、CD-M7、SY-N1）
- 位置：L113、L130、L186、S4。
- 證據：L113「`vitest.config.ts`（或併入 `vite.config.ts`）」未定案。若併入，`define.__APP_VERSION__` 沿用 `vite.config.ts:12-14` 的 `pkg.version`（`0.1.0`），S1-12 期望的 `0.0.0-test` 不成立。
- 這是所有切片共用的前置工作（slice 0），需寫明：
  - `environment: 'jsdom'`、`setupFiles: ['src/test/setup.ts']`、是否 `globals: true`。
  - `setup.ts` 內容：`import '@testing-library/jest-dom/vitest'`、`afterEach(cleanup)`；每個測試前清除 `localStorage`、`sessionStorage`，重設 `document.documentElement.dataset.ledger`（S1-6 寫入 `active-ledger-id`，S1-10 依賴它）。
  - `__APP_VERSION__` 在測試中的定義位置。
  - `virtual:pwa-register/react` 在測試中如何解析：載入 `VitePWA` 外掛或設 `alias` 指到 stub；只靠 `vi.mock` 不保證能解析虛擬模組 id。
  - `test` script 用 `vitest run`（`vitest` 預設 watch，會卡住 L265 的串接命令）。

### IRR-B4. 主題機制改用 `data-theme`，但 `theme.ts` 與 `index.html` inline script 不在修改清單（CD-B2、IR-M4）
- 位置：L118–131；對照 L12、`UI-SPEC.md:89`。
- 證據：`src/lib/theme.ts:5,20-35,49-55` 只改 `<meta name="color-scheme">` 並用 localStorage 鍵 `color-scheme`；`index.html:11-18` 只改 meta；`tokens.css:63-68,104-105` 用 `:has(meta…)` 切換。新 `tokens.css` 若用 `[data-theme]`（原型 `app.html:26,41`），`Settings.tsx:93-105` 的淺色／深色固定選項會失效。
- 需二選一並寫進計畫：沿用 meta `:has` 機制（Stage 8 C3 建議此項）；或修改 `theme.ts` 的 `applyTheme` 與 `syncPreference` 及 inline script，並列入 §3。
- 與 Stage 7 CR-B1 為同一問題。

### IRR-B5. S7 照文件做跑不起來（IR-B4、CD-B3、SY-M7、SY-M8）
- 位置：L250–254、§3、L269。
- 證據：
  - `supabase/` 下沒有 `config.toml`，`supabase start` 與 `supabase test db` 無法執行。`config.toml` 與 `supabase/tests/ledger_member_count.test.sql` 都不在 §3。
  - `auth.users` 有 BEFORE INSERT 白名單觸發器（`20261110000001_auth_whitelist.sql:95-118`），建立測試使用者前須先在 `public.allowed_emails` 種入 email。
  - `is_ledger_member` 先呼叫 `is_allowed_user()`（m2 `:123`），後者讀 `auth.jwt()->>'email'`（auth_whitelist `:66-70`）。測試須 `set local role authenticated` 並把 `request.jwt.claims` 設為含 `sub` 與 `email`；少了 email，連成員都查到 0 筆。
  - L253 用 PostgREST 嵌入語法描述，pgTAP 是直接下 SQL，需給等價 SQL 斷言；「正確的成員數」沒有 fixture 數值。
  - CI job 的 CLI 安裝方式與版本、Docker 前提、與現有 `ci` job 的關係都沒寫；§7 L269 與 L265 都不含 `supabase test db`。
- 主控台備註：Stage 8 C1 已建議把 S7 移出 P1。若採納，本項整體消失；若保留，以上每點都需補齊。

---

## Major

### IRR-M1. 帳本按鈕與導覽區在 DOM 有兩份，S1-1、S1-4～11 的查詢有歧義（IR-M1、CD-M1、SY-M2、CD-N7）
- 位置：L164–186。
- 證據：現行 `Layout.tsx:385-390, 446-451` 渲染兩個 `LedgerSwitcher`；原型 `app.html:442,447` 也各有一顆 `.ledger-btn`。jsdom 不套用 media query，`getByRole('button', {name:'個人帳本'})` 會找到兩個。原型把「主要導覽」標籤掛在 `<aside>` 上，內層 `<nav>` 沒有標籤（`app.html:440,443`），照原型做 `getAllByRole('navigation', {name:'主要導覽'})` 只會找到 tabbar。現行 nav 名稱為「桌面主選單」「底部主選單」（`Layout.tsx:393,477`）。
- 需寫明：rail 與 tabbar 的元素與 landmark 結構、兩個 `aria-label` 的確切值、測試用 `within(...)` 限定的容器、「焦點回到帳本按鈕」指哪一顆。

### IRR-M2. 「查詢失敗時退回顯示『共用』」與程式碼不符（IR-M2、CD-M5、SY-M9）
- 位置：L279；對照 D4 L72、D5 L79。
- 證據：嵌入計數在同一 `select`，錯誤經 `assertOk` throw（`api.ts:22-25, 41`），整份清單失敗，按鈕 disabled（`Layout.tsx:196`），不會顯示「共用」。S6 L248 只測欄位缺漏。
- 建議：採 IRR-M4 的做法，或把 L279 改為「欄位缺漏或為 null 時顯示『共用』；查詢失敗時整份清單載入失敗」，並同步 L72。

### IRR-M3. S6 的 mock 查詢鏈與 `fetchLedgers` 的實際呼叫不符（IR-M2、CD-M3）
- 位置：L242–248。
- 證據：`fetchLedgers` 依序呼叫 `supabase.rpc('ensure_personal_ledger')`（`api.ts:34`）、`from('ledgers').select(...).order().order()`（`:36-40`）、`from('ledger_members').select('ledger_id, role').eq('user_id', …)`（`:43-46`）。L243 只描述回傳資料列，照做會在 `.order` 或 `.eq` 拿到 undefined。`api.ts:54-57` 以 `...l` 展開資料列，原始 `ledger_members` 欄位會被帶進 `Ledger` 物件。
- 需寫明：mock 要支援的方法鏈、映射時移除 `ledger_members` 原始欄位、`my_role` 是否保留。

### IRR-M4. 漏掉既有程式碼的重用：`fetchLedgers` 已查詢 `ledger_members`（CD-M4）
- 位置：D5、L124、S6、S7、L279。
- 證據：`api.ts:43-46` 已查 `ledger_members`，只多了 `.eq('user_id', userId)`。RLS（m2 `:358-360`）允許成員讀取所屬帳本所有成員列；拿掉 user 篩選後在 JS 依 `ledger_id` 計數，即可同時得到 `my_role` 與 `member_count`，不需嵌入語法，也沒有新的 PostgREST 查詢形態，S7 的動機隨之消失。
- 與 Stage 8 C2 的裁決一致。

### IRR-M5. S3 的測試方式與 `Login` 讀網址、導向的方式不符（CD-M6、IR-N4、SY-N8）
- 位置：L202–217。
- 證據：`Login` 直接讀 `window.location.search` 與 `hash`（`Login.tsx:37-48`），`MemoryRouter initialEntries` 不會影響它；S3-4 需在 render 前 `window.history.pushState`。`Login` 會呼叫 `history.replaceState`（`:69`），每個測試要重設網址。`Login` 用 `useNavigate`（`:8`），L203 沒提 Router；S3-5、6 驗證導向需要 pathname 探針。`AuthContext` 須給 `loading: false`，否則導向 effect 不觸發（`:13`）。

### IRR-M6. §3 檔案清單缺檔，不能當寫入白名單（IR-M7、CD-M8、CD-M13、SY-N2、SY-N3）
- 缺：`package-lock.json`、`src/vite-env.d.ts`、`tsconfig.node.json`、`src/lib/theme.ts`（視 IRR-B4 選項）、`supabase/config.toml` 與 `supabase/tests/ledger_member_count.test.sql`（若保留 S7）、可能的 `tsconfig.app.json` 與共用 render helper（如 `src/test/renderWithProviders.tsx`）。
- L116「測試檔：見第 5 節」應改為逐一列出路徑；L115 後三個 PNG 省略了 `public/icons/` 目錄。

### IRR-M7. `index.html` 的現有內容處理沒寫清楚（CD-M9、IR-N7）
- `index.html:8` 已有 `<link rel="manifest" href="/manifest.webmanifest">`，外掛自動注入後會重複，需寫明刪除。
- `index.html:10` 已有 `apple-touch-icon` 指向 `/icon.svg`，是「修改」不是 D6 說的「加入」。
- `index.html:11-18` 的 inline script 與主題機制有關（IRR-B4）。

### IRR-M8. 沒有分階段，非測試工作沒有排進切片（IR-M6、CD-N4）
- 只有 S1–S7 測試切片，沒有 slice 0（安裝依賴、Vitest 設定、`setup.ts`、`test` script、CI）。
- tokens／`shell.css`、刪除 `style.css` 舊規則、`Icon.tsx`、`index.html`、`main.tsx` 移除 SW 註冊、刪除 `public/sw.js` 與 `public/manifest.webmanifest`，都沒有切片與順序。刪舊外殼 CSS 或 manifest 必須和 `Layout` 重寫、外掛設定在同一步，否則中間狀態會壞掉。
- `shell.css` 從哪裡 import（`style.css:1` 的 `@import` 或 `main.tsx:4`）沒寫。

### IRR-M9. 導覽快取策略與 UI-SPEC 12.1b 及現行 SW 不一致，S5-3 把差異寫成測試（IR-M8、CD-M11、SY-M6）
- 證據：`UI-SPEC.md:464` 要 network-first；`public/sw.js:33-37` 是 network-first；generateSW 的 `navigateFallback` 從 precache 回應。L229「期望值來自 UI-SPEC 12.1b」與 L240 的斷言不符；L230「可以抓到設定被誤改」講得太廣，`navigateFallbackDenylist`、`registerType`、`injectRegister` 都沒有案例。
- 建議：明文記錄偏離並修 UI-SPEC（Stage 8 建議），或改 NetworkFirst 並改 S5-3；L230 縮小到實際驗證的欄位。

### IRR-M10. 完成條件與非單元驗證不可驗證或互相矛盾（IR-M9、SY-M4、SY-M5、SY-M10、CD-N8、SY-N4）
- L260 要 Claude 截圖比對外殼，L262 又說已登入外殼無法自動截圖；L162 把版面配色交給 L260。實際上只有登入頁做得到，L270 的完成條件因此無法執行。需寫明截圖對象與取得 session 的方式（注入假 session、mock auth 預覽路由），或併入 L262 並修改 L162。
- L260「一致」沒有判定方式；L270 只要求附截圖路徑。需列比對清單（色帶 6px、側欄 232px、選中樣式等）或簽核者與準則。
- L271「初始 JS 小於 200 KB gzip」沒定義包含哪些 chunk（`vite.config.ts:18-21` 有 `vendor`、`supabase` 切分），也沒定義量測工具；上限出處是 `docs/SPEC.md:206`，未註明。L148「約 2–3 KB gzip」無來源。
- L278「可以接受」是主觀判斷；「D1 的別名確保不會出現沒有顏色的元素」是無驗證方法的絕對保證。建議改為一次性 grep：`src/` 每個 `var(--*)` 都在 `tokens.css` 有定義，並加入 §6。
- UI-SPEC 12.1d（`UI-SPEC.md:486`）的 P1 完成條件「切換帳本時三處一起換色」不在 §7（Stage 8 ZO8-M1）。

### IRR-M11. headless Chromium 依賴未列，產生順序未寫（IR-M5、CD-M10）
- `scripts/gen-icons.mjs` 與 §6 截圖都需要 headless Chromium，`package-lock.json` 沒有 playwright 或 puppeteer，§4 也沒列。
- S5-2 用 `fs.existsSync` 檢查 PNG，產生 PNG 必須排在 S5 之前，未寫。
- Stage 8 ZO8-N2 建議不放腳本，只 commit PNG 並註明來源。

### IRR-M12. 依賴版本未定，期望值來源說法過度（CD-M12、IR-N9、SY-M1、SY-M3、SY-M7）
- 已安裝 `vite` 6.4.6（`package-lock.json:3401-3402`）；L281 只寫「鎖定支援 Vite 6 的版本」，§4 的 `vitest`、`vite-plugin-pwa`、`jsdom` 都沒有 semver range。
- L156「期望值一律來自 UI-SPEC 的文字」不成立：L214–215 錯誤訊息來自 `Login.tsx:32,61`；L179 `active-ledger-id` 來自 `Layout.tsx:9`；L186 `0.0.0-test` 是測試自定；L229 自己也說來自「UI-SPEC 12.1b 與 D6」。建議改為「來自 UI-SPEC、本文件第 2 節或現有程式碼的既定字串」，並在各案例標出處。
- L182 S1-8 只驗證選單關閉，沒驗證焦點，與 D4 L75 不一致；「點選單外的元素」沒指明目標。注意 Stage 7 CR-M4 建議點外面時**不**還焦點，兩者需一起決定。

---

## Nit

| 編號 | 位置 | 內容 | 來源 |
|---|---|---|---|
| IRR-N1 | D3 | 原型 CSS 用 `data-ledger="family"`（`app.html:24,38,53`），計畫用 `shared`，需註明不能直接照抄原型選擇器。 | IR-N1 |
| IRR-N2 | D3、S1 | 「還沒有帳本時設為 `personal`」沒有測試；`Layout` 卸載時是否還原 `dataset.ledger` 沒寫。 | IR-N2 |
| IRR-N3 | S1-9 L183 | 只測向下鍵；向上鍵、頭尾循環或停住、Home/End、Tab 未定義。 | IR-N3、SY-N6 |
| IRR-N4 | S1、S2、S3 | `AuthContext` 需完整五欄（`context.ts:4-10`：`session`、`user`、`loading`、`isUnauthorized`、`signOut`），`User`/`Session` 需轉型；建議共用假使用者 fixture；`QueryClient` 設 `retry: false`。 | IR-N5 |
| IRR-N5 | L23 | `/settings/budgets` 在 P1 無入口（`Settings.tsx:114-134`）；`Home.tsx:574` 仍連 `/budgets`，會經導向到 `/month`。需註明刻意不改。 | IR-N6、CD-N2 |
| IRR-N6 | §8 | 舊快取 `ivan-account-shell-v1`（`public/sw.js:1`）不會被 `cleanupOutdatedCaches` 清掉；外掛預設檔名 `sw.js` 會取代舊註冊；首次部署舊用戶會看到一次「有新版本」。 | CD-N3、IR-N7 |
| IRR-N7 | S5 | 沒測 `navigateFallbackDenylist`（`/auth/`）與 `lang`；`/auth/` 在 app 內無對應路由，用途不明。 | IR-N8、CD-N8 |
| IRR-N8 | S4 | `UpdatePrompt` 是否處理 `offlineReady`、toast 能否關閉，未寫。 | IR-N10 |
| IRR-N9 | L19、S1-12 | 側欄版本號已存在（`Layout.tsx:438`），應標「保留」，S1-12 屬回歸測試。 | CD-N1 |
| IRR-N10 | S3-2 L213 | 可直接斷言 `redirectTo === window.location.origin + '/login'`（`Login.tsx:83`）。 | CD-N5、SY-N9 |
| IRR-N11 | S2 | 新 `Month` 是否 lazy 沒說；若靜態 import `Budgets`、`Charts` 會改變現有 chunk 切法。 | CD-N6 |
| IRR-N12 | L169、L191、L198–199 | 「載入完成後」無可觀察條件；mock 頁面與 L155 原則衝突，應寫成明文例外；替身輸出字串未寫。 | SY-N5、N7、N8 |
| IRR-N13 | 其他 | L237 192×192 未寫 purpose；L254「另行排入」無階段與負責人；L272「完成」與「關閉」未定義，待確認事項記錄位置未寫。 | SY-N10 |
| IRR-N14 | D4 | 「切換帳本時清除分類與明細篩選」是否屬 P1 未寫。 | IR-N11 |

---

## 已核對且正確的說法（CD）
- `AuthContext` 欄位 `session/user/loading/isUnauthorized/signOut`（`src/auth/context.ts:4-12`）。
- `supabase` 為 `src/lib/supabase.ts:14` 具名匯出；`Layout` 從 `../lib/api` 匯入 `fetchLedgers`、`runLedgerRecurringRules`（`Layout.tsx:5`），後者回傳 `Promise<number>`（`api.ts:505-511`）。
- `active-ledger-id`（`Layout.tsx:9`，讀 `:294-300`，寫 `:342-349`）。
- `post_login_redirect` 與 `//` 防護（`Login.tsx:16-21`，寫入端 `RequireAuth.tsx:13`）；S3-3、S3-4 文案成立（`Login.tsx:32, 60-61`）。
- `/categories` 導向（`App.tsx:54-57`）；`__APP_VERSION__`（`vite.config.ts:13`、`vite-env.d.ts:3`）；`lint`、`typecheck` script 存在、`test` 不存在（`package.json:13-14`）。
- D1 列出的四個舊變數都存在於 `tokens.css`。
- repo 沒有 RLS 測試：`supabase/tests/` 不存在，`ci.yml:13-34` 只有 lint 與 build。
