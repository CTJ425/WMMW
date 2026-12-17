# P1 設計整合審查報告

- 審查對象：`docs/designs/p1-shell.md`（281 行；審查期間未修改）
- 切分：FeatureRange = 第 1–103 行（§1–§2）；DetailedRange = 第 104–281 行（§3–§8）
- GoldfishContext：`docs/UI-SPEC.md`、repo 現行程式碼
- 模式：Consolidated（Stage 5 → 9 不中斷），未執行 resolve，未改動任何原始碼或計畫
- 日期：2026-12-02

## 總結

**P1 計畫目前不能開工。** 方向對準 UI-SPEC 12.1d 的 P1，但有三類問題：

1. **會弄壞既有功能**：主題切換（`data-theme` 對 meta 機制）、刪除舊首頁仍在用的 `.ledger-*` 規則、別名表不完整導致配色或對比失效、點選單外搶走焦點。
2. **計畫寫的做不到**：成員數「查詢失敗退回共用」、S2 會打真的 Supabase、S7 缺 `config.toml` 與 JWT 模擬、依 §3 做完 `tsc -b` 會失敗、截圖驗收與自動登入互相矛盾。
3. **範圍外溢**：S7 的 RLS/pgTAP 基礎設施、`src/pwa/manifest.ts` 抽檔、`scripts/gen-icons.mjs`。

Stage 8 的建議是先篩選再修：採納下面的 🔴 與 🟡 項，明確延後或不採納第「不採納／延後」節列出的建議。照此修改後，P1 檔案清單會少掉 `src/pwa/manifest.ts`、`scripts/gen-icons.mjs`、`supabase/tests/*` 與一個 CI job。

### 各階段報告
| Stage | 報告 | 結論 |
|---|---|---|
| 5 初步 Zoom Out | `zoom_out_report.md` | 需修訂；5 Major、4 Nit（zoom-out），3 Major、1 Nit（inventive catalyst） |
| 6 理解度測試 | `comprehension_report.md` | 可摘要；8 Major、17 Nit |
| 7 Critic Review | `critic_report.md` | 需修訂；2 Blocker、9 Major |
| 8 中期 Zoom Out | `intermediate_zoom_out_report.md` | 需修訂；篩選後的最小變更集合 |
| 9 實作就緒度 | `implementation_readiness_report.md` | 不能開工；5 Blocker、12 Major |

---

## 整合行動項

### 🔴 Blocker

**A1. 決定主題機制，避免手動深淺色切換失效**
- `src/lib/theme.ts:20-35` 與 `index.html:11-18` 只改 `meta[name="color-scheme"]`；新 `tokens.css` 若照原型用 `[data-theme]`，`Settings.tsx:93-105` 的固定選項失效。UI-SPEC 2.2（`UI-SPEC.md:89`）本身矛盾。
- 建議（Stage 8 C3）：`tokens.css` 沿用 meta `:has` 選擇器，§1.1 第 1 項刪除 `data-theme`，修正 UI-SPEC 2.2。若改選 `data-theme`，需把 `theme.ts` 與 `index.html` 列入 §3 並補測試。

**A2. 寫出 slice 0：測試基礎設施的完整設定**
- L113 二擇一未定案；併入 `vite.config.ts` 會讓 `__APP_VERSION__` 變 `0.1.0`，S1-12 失敗。
- 需定案：`vitest.config.ts` 的 `environment`、`setupFiles`、`globals`；`setup.ts` 內容（jest-dom、`cleanup`、清 storage 與 `dataset.ledger`）；`__APP_VERSION__` 測試值；`virtual:pwa-register/react` 的解析方式（alias 或載入外掛）；`test` script 用 `vitest run`；共用 `AuthContext` fixture（五欄）與 `QueryClient({ retry: false })`。

**A3. 修正 §3 使 `tsc -b` 通過**
- `tsconfig.node.json` composite 且只 include `vite.config.ts`，匯入 `src/pwa/manifest.ts` 會 TS6307；`src/vite-env.d.ts` 缺 `vite-plugin-pwa/react` 型別；測試檔被 `tsconfig.app.json:25` 納入。
- 建議：manifest 設定留在 `vite.config.ts`（同時解決 A3 的一半與 S5 縮小）；`src/vite-env.d.ts`、`package-lock.json` 列入 §3；寫明測試型別來源。

**A4. S2 必須隔離資料層**
- `AppRoutes` 會渲染真的 `Layout` → `fetchLedgers` → Supabase；`.env` 在版控中（`.gitignore:8-9`，`git ls-files .env` 有輸出），測試會打到 Supabase Cloud。
- 需寫明：mock `src/lib/api`（或把 `Layout` 換成 `<Outlet/>` 替身）；`AppRoutes` 位置與介面；lazy 頁面 mock 提供 `default`；`RequireAuth` 需要 `session` 非 null 且 `loading: false`。

**A5. S7 移出 P1（或補齊所有前提）**
- 建議（Stage 8 C1）：移出 P1，另開「補齊 SPEC §7 RLS 測試」切片。P1 不改任何 policy；`ledgers`、`ledger_members` 的 SELECT 已受 `is_ledger_member` 保護（m2 migration `:352-360`）；改用 A6 做法後沒有新的查詢形態。
- 若保留：需 `supabase/config.toml`、測試 SQL 路徑、`allowed_emails` 種資料（白名單觸發器 `auth_whitelist.sql:95-118`）、`set local role authenticated` 與含 `email` 的 `request.jwt.claims`、fixture 成員數、CLI 安裝與版本、§7 納入此 job。

**A6. 成員數改用既有第二查詢，刪除做不到的「失敗退回」**
- 嵌入 `ledger_members(count)` 失敗時 `assertOk` throw（`api.ts:22-25, 41`），整份清單失敗，不會只顯示「共用」。
- 建議（Stage 8 C2）：`api.ts:43-46` 拿掉 `.eq('user_id', userId)`，select `ledger_id, user_id, role`，前端算 `roleMap` 與 `member_count`；刪除 L72 與 L279 的「查詢失敗」說法；S6 改寫 mock 鏈（`rpc` → `from('ledgers')…order().order()` → `from('ledger_members')…`）並補 `my_role` 映射案例；映射時不把原始欄位展開進 `Ledger`。

### 🟡 Major

**A7. D1 改成完整的舊變數對照表**
- `tokens.css` 有大量舊名未涵蓋（`--accent-hover`、`--on-accent`、`--warn`、`--ledger-*`、`--shell-*`、`--radius-*`、`--selection-bg`、`--scrollbar-*`）；`--warn` 無對應新 token。`--on-accent` 必須對應 `--line-ink`，否則共用帳本儲存按鈕對比約 2:1。區分「同名改值」與「需別名」。驗證改為一次性 grep（`src/` 每個 `var(--*)` 都有定義），不進 CI。

**A8. D2 改成明確的刪除與保留選擇器清單**
- `Home.tsx:337` 用 `.ledger-mark*`（`style.css:166-188`）；`.entry-ledger-strip`（`:803-810`）依賴 `--ledger-*`；跨區塊引用 `style.css:90-91, 112, 2338-2350`。保留 `.ledger-mark*`、`.skip-link`、`.offline-banner`。寫明 `shell.css` 的 import 位置。

**A9. 新增一條 D 決策：Layout 對外契約不變**
- Outlet context 六欄（`Layout.tsx:463-472`、`ledgerContext.ts`）、離線橫幅、週期性補跑、無效帳本 id 校正原樣保留；`Home.tsx:84,242`、`Settings.tsx:35,140` 依賴 `isOffline`。S1 補一個案例。§1.1 第 3 項補「側欄不再提供外觀切換與登出」，改寫 L40。

**A10. D6 補 PWA 換版的明確決定**
- 記錄刻意採 precache 加 prompt、修正 UI-SPEC 12.1b（`UI-SPEC.md:464`）；SW 檔名維持 `/sw.js`；`visibilitychange` 時 `registration.update()`（S4 加案例）；刪除舊快取 `ivan-account-shell-v1`；接受首次部署跳一次提示；刪除 `index.html:8` 手寫 manifest link；`index.html:10` 的 apple-touch-icon 為修改；刪除 `navigateFallbackDenylist: /auth/`。S5 縮小為「圖示存在、無 `runtimeCaching`」。

**A11. 帳本選單與導覽結構寫清楚**
- 寫明 DOM 中有兩份切換器（`Layout.tsx:385-390, 446-451`），S1 用 `within(...)` 限定；兩個 nav 給不同 `aria-label`。
- 點選單外只關閉、不還焦點（現行 `Layout.tsx:154-161` 行為；APG）；Esc 與選擇項目才還焦點；加 `aria-haspopup="menu"`。S1-8 依此改寫。
- D4 補 220px 寬度、勾號、CSS 定位如何滿足左側 8px 邊界；「切換帳本清除篩選」移到 §1.2 由 P2/P3 負責。

**A12. S3 測試方式對齊 `Login` 實作**
- 用 `window.history.pushState` 設網址（`Login.tsx:37-48` 讀 `window.location`），每測重設；包 Router 與 pathname 探針；`loading: false`；S3-2 斷言完整 `origin + '/login'`。

**A13. §6／§7 驗收可執行、可驗證**
- 解決 L260（Claude 截外殼）與 L262（無法自動登入）的矛盾；定義截圖比對清單或簽核準則；定義「初始 JS」包含的 chunk 與量測方式，註明 200 KB 出處 `docs/SPEC.md:206`；§7 加入 UI-SPEC 12.1d（`UI-SPEC.md:486`）「三處換色」的 P1 驗收範圍（色帶與舊儲存按鈕；明細路線 P3）。L278 改為可驗證寫法。

**A14. 加入非測試工作的切片順序**
- tokens／`shell.css`、刪舊 CSS、`Icon.tsx`、`index.html`、`main.tsx`、刪 `public/sw.js` 與 `manifest.webmanifest` 排入切片；刪舊 CSS 與 `Layout` 重寫同一步，刪 manifest 與外掛設定同一步。

**A15. 文件層面合併修正**
- §1 加兩三句目的，對應 `UI-SPEC.md:486`。
- 一張「與上層規格差異」表，只列主題、D2（`shell.css` 對 UI-SPEC 12.3）、D4（CSS 定位）、D6（precache 對 network-first），取代逐節替代方案（Stage 7 CR-B2 降級後的處理）。
- 上層引用補 12.1e、12.2、12.3；註明「原型」是 `artifacts/app.html`；L156 期望值來源改寫；§3 逐一列測試檔路徑；§4 寫 semver range。

**A16. D7 簡化**
- 不放 `scripts/gen-icons.mjs`，只 commit PNG 並註明來源（或 `@vite-pwa/assets-generator` 一次性產生）；補 maskable 中心安全區；SVG 用 hex 值與 `--personal`、`--family` 名稱。

### 🟢 Nit
- N1：`data-ledger` 值用 `shared`，原型用 `family`，不可照抄選擇器（`app.html:24,38,53`）。
- N2：「還沒有帳本時」改為「帳本資料尚未載入時」；卸載時是否還原 `dataset.ledger`。
- N3：`/settings/budgets` 在 P1 無入口、`Home.tsx:574` 仍連 `/budgets`，註明刻意不改。
- N4：側欄版本號已存在（`Layout.tsx:438`），S1-12 標為回歸測試。
- N5：新 `Month` 是否 lazy，避免改變 chunk 切法。
- N6：`UpdatePrompt` 是否處理 `offlineReady`、能否關閉。
- N7：L65「唯一指定的帳本色機制」縮小說法；統一「路線色／帳本色／衍生色」用語。
- N8：用字與格式（L15 重複「分頁」、L38「改吃」、L54「只是」、標點與條列格式、D 節模板、L98 頂欄高度移到 D2、L4 改 Markdown 連結）。
- N9：L237 192×192 補 purpose；L254「另行排入」補階段；L272 定義「完成」與「關閉」。

---

## 不採納／延後（Stage 8 裁決）
| 建議 | 來源 | 處理 |
|---|---|---|
| 每個 D 節補替代方案與風險段 | CR-B2、CR-M9 | 改為 A15 的單一差異表；§8 已有風險表 |
| CI grep 強制別名禁令 | CR-M2 | 一次性 grep，禁令留作 code review 規則 |
| 30–60 分鐘輪詢更新 | IC-1 | 只採 `visibilitychange` |
| `active-ledger-kind` 與 inline script 預設帳本色 | IC-4、CR-N1 | 延後 |
| `Home`/`End`/`Tab` 鍵盤、深色雙 `theme-color` | CR-M4、CO-N5、CR-N5、IRR-N3 | 延後到 P7（`UI-SPEC.md:492`） |
| `matchMedia` 只渲染一份切換器 | IC-3 | 不採納，改寫明兩份實例 |
| 擴大 S5 斷言（`lang`、denylist） | CO-N9、CO-N10、IRR-N7 | 不採納，S5 縮小 |
| 定義 EGM、階段總覽、角色 | CO-N1、N2、N15 | 以連結引用上層文件 |

## 需擁有者裁決的分歧
1. **S7 去留**：zoom-out 與 Stage 8 主張移出；inventive catalyst 認為符合 UI-SPEC 12.1c。本報告依 Stage 8 建議移出，但 UI-SPEC 12.1c 寫的是「維持」RLS 測試，而這些測試實際不存在，這個缺口需要另開切片排入。
2. **點選單外是否還焦點**：D4 寫「回到按鈕」，Stage 7 建議不還（避免搶焦點）。本報告採 Stage 7。
3. **主題機制**：本報告建議沿用 meta 機制並修 UI-SPEC 2.2；若擁有者要 `data-theme`，A1 改為修改 `theme.ts` 與 `index.html`。

---

## 追溯矩陣

| 行動項 | Stage 5 | Stage 6 | Stage 7 | Stage 8 | Stage 9 |
|---|---|---|---|---|---|
| A1 主題機制 | ZO-M1 | CO-N3 | CR-B1、CR-N8 | C3 | IRR-B4（CD-B2、IR-M4） |
| A2 slice 0 測試設定 | — | CO-M7、CO-N14 | CR-N7 | — | IRR-B3（IR-B3、CD-M7、SY-N1）、IRR-N4 |
| A3 `tsc -b` | ZO-N1 | CO-N9 | — | C4 | IRR-B2（IR-B2、CD-B1、CD-M8） |
| A4 S2 隔離 | — | — | — | — | IRR-B1（IR-B1、CD-M2）、IRR-N11 |
| A5 S7 | ZO-M4、IC 整體判斷 | CO-M5 | CR-N3 | C1 | IRR-B5（IR-B4、CD-B3、SY-M7、SY-M8） |
| A6 成員數 | IC-2、ZO 參考 | CO-M4、CO-N7 | CR-M5 | C2 | IRR-M2、IRR-M3、IRR-M4 |
| A7 D1 別名表 | ZO-M3 後半 | — | CR-M2 | ZO8-M1 | IRR-M10（L278） |
| A8 D2 選擇器 | ZO-M3 | — | CR-M1 | C5 | IRR-M8（import 位置） |
| A9 Layout 契約 | ZO-M2 | CO-M1、CO-M8 | CR-M3、CR-M9 | ZO8-N1 | — |
| A10 PWA 換版 | ZO-M5、ZO-N3、IC-1、IC 附帶 | CO-N8 | CR-M6、CR-N4、CR-N5 | 第 4 節 #6 | IRR-M7、IRR-M9、IRR-N6、IRR-N7 |
| A11 帳本選單 | IC-3、ZO-N4 | CO-M3、CO-N5、CO-N6 | CR-M4、CR-M7、CR-N2 | 第 4 節 #7 | IRR-M1、IRR-M12（S1-8）、IRR-N3、IRR-N14 |
| A12 S3 | — | — | — | — | IRR-M5、IRR-N10 |
| A13 驗收 | — | CO-N12 | — | ZO8-M1 | IRR-M10 |
| A14 切片順序 | — | — | — | — | IRR-M8 |
| A15 文件層面 | — | CO-M2、CO-N13、CO-N17 | CR-B2、CR-M8、CR-M9、CR-N11 | 第 4 節 #9 | IRR-M6、IRR-M12 |
| A16 D7 | ZO-N2 | CO-M6、CO-N4 | CR-N6 | ZO8-N2 | IRR-M11 |
| N1–N9 | IC-4 | CO-N10、CO-N16 | CR-N1、N9、N10、N12、N13 | — | IRR-N1、N2、N5、N8、N9、N11、N12、N13 |

## 審查執行紀錄
- 所有審查者皆成功執行，無 `Failed Reviewers`。
- 主控台查證：`.env` 確實在版控中（修正 IR-B1 的前提，結論不變）；`tsconfig.node.json` include 與 `supabase/` 目錄內容與審查者描述一致。TS6307 未實際執行 `tsc -b` 驗證。
