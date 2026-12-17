# Stage 6：理解度測試報告

- 審查對象：`docs/designs/p1-shell.md`
- FeatureRange：第 1–103 行（第 1–2 節）；DetailedRange：第 104–281 行（第 3–8 節）
- 審查者：`egm-comprehension`（只讀目標文件，不讀 UI-SPEC、SPEC 或原始碼；不套用文件標準）
- 日期：2026-12-02

兩段範圍都能寫出摘要，因此沒有「無法摘要」的 Blocker。

## 摘要一：FeatureRange（第 1–103 行，第 1–2 節）

**這份文件要做什麼**

P1 是「metro」改版的第一階段，處理外殼、設計 token、登入頁和 PWA 更新。

- **token 與圖示**：依 UI-SPEC 第 2 節重寫 `tokens.css`，涵蓋淺色、深色、`data-theme`，以及依 `data-ledger` 切換的帳本色 `--line`、`--line-ink`、`--line-tint`。新增集中管理圖示的 `Icon` 元件。
- **外殼**：重寫 `Layout`。手機版有頂欄、6px 帳本色帶和 4 分頁底部列；桌機版是 232px 側欄加直式色帶。帳本切換選單採 ARIA `menu`/`menuitemradio`，用 CSS 定位，並定義了鍵盤與焦點規則。側欄底部顯示版本號。
- **路由**：新增 `/month`，舊的 `/charts`、`/budgets` 導向那裡；新增 `/settings/budgets`；路由表抽成 `AppRoutes`。`Month` 頁目前只是暫時把舊的 Budgets 與 Charts 疊在一起。
- **登入頁**：依新版面重寫，保留現有的錯誤解析與導向邏輯。
- **成員數**：`fetchLedgers` 用 `ledger_members(count)` 嵌入查詢，多回傳 `member_count`。
- **PWA**：改用 `vite-plugin-pwa`，模式是 generateSW 加 prompt；不快取 Supabase；補 iOS meta 與 PNG 圖示；有新版時顯示「有新版本」toast。
- **測試**：引入 Vitest 與 Testing Library。

**依本文件，現有系統的樣子**
- 現有外殼使用舊 class（`.app-shell`、`.side-rail` 等）和舊 CSS 變數（`--accent`、`--surface-sub` 等）。D1 用別名讓舊頁面在 P2–P5 前繼續有顏色。
- 現有 PWA 是手寫的 `public/sw.js`，加上靜態 `manifest.webmanifest`。
- 現有 `Settings.tsx` 已有外觀切換與登出，所以從側欄移除這兩項後功能不會消失。
- RLS 規定成員能讀自己所屬帳本的 `ledger_members`。

## 摘要二：DetailedRange（第 104–281 行，第 3–8 節）

**這份文件要做什麼**
- **檔案與依賴**：第 3 節列出新增、修改、刪除的檔案。第 4 節列出六個 dev 依賴，並說明 `workbox-window` 進入 bundle 後仍低於 200 KB。
- **測試案例**：第 5 節以「只在邊界 mock」為原則，定義七組測試。
  - S1 `Layout`：導覽、`aria-current`、選單互動、`data-ledger`、localStorage `active-ledger-id`、版本字串。
  - S2 `AppRoutes`：導向與渲染。
  - S3 `Login`：文案、OAuth 參數、錯誤訊息、開放導向防護。
  - S4 `UpdatePrompt`。
  - S5 manifest 與 workbox 設定。
  - S6 `fetchLedgers` 映射。
  - S7 新建 pgTAP 測試和 CI 上的 RLS 測試基礎設施，只放一個案例。
- **其他驗證**：第 6 節把截圖比對、lint、build 交給 Claude，實機與 PWA 更新驗證交給「擁有者」。
- **完成條件與風險**：第 7 節定義完成條件（測試、截圖、bundle < 200 KB、實機項目通過才關閉 P1）。第 8 節列出四項風險和對應處理。

**依本文件，現有系統的樣子**
- 已有 `AuthContext`（提供 session、`isUnauthorized`）、`RequireAuth`/`useAuth`、`/categories` 導向 `/settings/categories`。
- 已有 sessionStorage `post_login_redirect` 和開放導向防護。
- `Layout` 會呼叫 `runLedgerRecurringRules`。
- repo 目前完全沒有 RLS 測試，SPEC 第 7 節描述的 CI RLS 測試其實還沒實作。

---

## 發現

### Major

**CO-M1. 1.1 與 1.2 對「移除側欄的外觀切換與登出」說法不一致（第 14–19、40–41 行）**
第 40 行說「外觀切換與登出移到設定頁：P5 才做」，第 41 行又說 P1 會「從側欄移除這兩項」。移除是 P1 的工作，卻沒列在 1.1 第 3 項，S1 也沒有對應測試。

**CO-M2. 「原型」沒有定義（第 57、68、260 行）**
D2、D4 引用「原型」，但沒說原型是什麼、在哪裡。第 260 行才出現 `artifacts/app.html`，也沒明說它就是原型。

**CO-M3. 帳本按鈕在 DOM 中有一個還是兩個，不清楚（第 14–15、166、169–184 行）**
S1-1 顯示 rail 與 tabbar 同時存在於 DOM；手機頂欄與桌機側欄是否各有一個 `.ledger-btn` 沒寫。S1-4 到 S1-10 一律稱「帳本按鈕」，若有兩個，查詢與焦點回歸的目標都不明確。

**CO-M4. 「查詢失敗時退回顯示『共用』」沒有說明機制（第 72、279 行）**
`member_count` 透過同一個 select 嵌入取得（D5）；嵌入失敗時整個 `fetchLedgers` 應會失敗，而不是只顯示「共用」。S6 只測「沒有 `ledger_members` 欄位」，沒測查詢錯誤。

**CO-M5. S7 的產物不在檔案清單，也不在完成條件（第 104–135、252、269 行）**
- 第 3 節沒有列 `supabase/tests/ledger_member_count.test.sql`；`ci.yml` 在修改清單，但沒說要新增 RLS job。
- 第 7 節只寫「CI 執行 `npm test`」，沒包含 `supabase test db` job。
- pgTAP 如何模擬「非成員」與「成員」身分（JWT claims、role、種子資料），以及 CI 所需的 Supabase CLI 與 Docker，都沒交代。

**CO-M6. headless Chromium 的來源沒有交代（第 102、260 行）**
D7 的圖示腳本與第 6 節的截圖比對都依賴 headless Chromium，第 4 節依賴表卻沒有 Playwright、Puppeteer 或其他工具。

**CO-M7. `__APP_VERSION__` 的來源沒有說明（第 19、186 行）**
正式環境的值從哪來、是否為現有機制、測試環境在哪個檔案定義（`vitest.config.ts` 或 `src/test/setup.ts`），都沒寫。

**CO-M8. `runLedgerRecurringRules` 突然出現（第 160 行）**
S1 要 mock 它回傳 0，但全文沒解釋 `Layout` 為什麼呼叫它，1.1 第 3 項也沒說重寫時是否保留。新讀者重寫 `Layout` 時很可能漏掉。

### Nit

- **CO-N1（第 3 行）**：「EGM 審查」沒有定義。
- **CO-N2（第 25、38、39、42 行）**：P2–P6 各階段內容只能從零散描述拼湊，沒有階段總覽。
- **CO-N3（第 12 行）**：`data-theme` 的用途與可能值沒有說明。
- **CO-N4（第 57、64、101 行）**：「路線色帶」「`--line`」的 metro 隱喻沒解釋；D7 的藍、橘兩條沒說各對應哪種帳本。
- **CO-N5（第 74、183 行）**：鍵盤只定義上下鍵；最後一項是否循環、Home/End、Tab 的行為沒說。
- **CO-N6（第 166 行）**：rail 與 tabbar 若都用 `aria-label="主要導覽"`，會出現兩個同名 navigation landmark。
- **CO-N7（第 79 行）**：「成員可以讀取自己所屬帳本的 `ledger_members`」可讀成「全部成員列」或「只有自己那一列」，計數結果不同。
- **CO-N8（第 86 行）**：沒說為何排除 `/auth/`，路由表也沒有 `/auth/*`；S5 沒測 `navigateFallbackDenylist`。
- **CO-N9（第 31、229 行）**：1.1 只說 manifest 抽檔，S5 才揭露也要匯出 `workboxOptions`。
- **CO-N10（第 235 行）**：S5-1 沒有驗 `lang: 'zh-Hant-TW'`。
- **CO-N11（第 98 行）**：`env(safe-area-inset-top)` 通常需要 viewport meta 設 `viewport-fit=cover`，D6 的 `index.html` 變更沒提。
- **CO-N12（第 148、271 行）**：「200 KB 上限」沒有註明出處。
- **CO-N13（第 4、280 行）**：上層清單列了 12.1d 但正文沒引用；正文引用 12.1e 卻不在上層清單。
- **CO-N14（第 113 行）**：`vitest.config.ts` 與「併入 `vite.config.ts`」二選一未定案。
- **CO-N15（第 258–265 行）**：「Claude」與「擁有者」角色未定義；`npm run typecheck` 是否已存在沒說。
- **CO-N16（第 179、184 行）**：localStorage `active-ledger-id` 是現有機制還是 P1 新增，沒寫。
- **CO-N17（第 166 行）**：4 個分頁的名稱與路徑只出現在測試案例，1.1 外殼範圍沒列出。

### 結論
兩段都能摘要，結構連貫。作者應優先處理：範圍矛盾（CO-M1）、帳本按鈕數量（CO-M3）、成員數失敗降級（CO-M4）、S7 未納入檔案清單與完成條件（CO-M5），以及外部依賴與未定義來源（CO-M2、M6、M7、M8）。
