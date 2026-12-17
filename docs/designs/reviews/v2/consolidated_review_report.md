# P1 設計整合審查報告（第 2 版複審）

- 審查對象：`docs/designs/p1-shell.md`（第 2 版，438 行；審查期間未修改）
- 切分：FeatureRange = 第 1–240 行（§1–§4）；DetailedRange = 第 241–438 行（§5–§10）
- Goldfish context：`docs/UI-SPEC.md`、`docs/SPEC.md`、`artifacts/app.html`、現行程式碼
- 模式：Consolidated（Stage 5 → 9 不中斷），未執行 resolve，未改動原始碼或計畫
- 前次審查：`docs/designs/reviews/consolidated_review_report.md`
- 擁有者裁決（不列為問題）：RLS 測試移到 R1；點選單外焦點回到按鈕；深淺色沿用 meta color-scheme 機制
- 日期：2026-12-02

## 總結

**第 2 版還不能開工，但離可開工只差一次局部修訂。** 第 1 版的 6 項 Blocker 中，A1、A3、A5、A6 已解決，A2、A4 大部分解決，但留下的空缺在本次形成 2 項新 Blocker。方向與架構沒有需要重來的地方。

剩下的問題分三類：

1. **照字面實作必定失敗（Blocker）**：S5 在 Node 環境下撞上 setup 的 DOM 清理；S2 的 `Home` 替身匯出方式錯誤。兩者都是改一兩行規格即可。
2. **P1 新造成的錯誤（Major）**：深色模式按鈕對比降到 2.73:1；「帳本 × 深淺色」選擇器權重會讓深色共用帳本拿錯顏色；PWA「稍後」沒有範圍也沒有上限。
3. **仍交給實作者自己決定（Major）**：supabase 替身形狀、`makeAuth` 預設值、查詢範圍與 accessible name、`useRegisterSW` tuple、`pwaOptions` 型別、`App`／`AppRoutes` 分工、devDependencies、數個無法判定通過與否的斷言。

Stage 8 已裁定 **不改回 network-first**；PWA 風險改由「稍後」範圍與後端向後相容規則處理。

### 各階段報告
| Stage | 報告 | 結論 |
|---|---|---|
| 5 初始 Zoom Out | `zoom_out_report.md` | 有條件通過；去重後 2 Major、5 Nit |
| 6 理解度測試 | `comprehension_report.md` | 可完整轉述；7 Major、14 Nit |
| 7 Critic Review | `critic_report.md` | 需修訂；6 Major、13 Nit（structural 的 Blocker 依第 1 版裁決降級） |
| 8 中期 Zoom Out | `intermediate_zoom_out_report.md` | 有條件通過；7 項必改的最小變更集，不改 network-first |
| 9 實作就緒度 | `implementation_readiness_report.md` | 不能開工；2 Blocker、8 Major、9 Nit |

---

## 第 1 版行動項追蹤

| 項目 | 狀態 | 依據（第 2 版位置） | 殘留問題 |
|---|---|---|---|
| A1 主題機制 | ✅ 已解決 | D0、§3 第 74 行、§5 第 276 行 | — |
| A2 slice 0 測試設定 | 🟠 部分解決 | D8 已寫出 config、setup、fixtures、alias、test script | 替身形狀、`makeAuth` 預設值未定（M4、M8）；setup 與 S5 node 環境衝突（新 B1） |
| A3 `tsc -b` | ✅ 大致解決 | manifest 留在 `vite.config.ts`、`vite-env.d.ts` 與 `package-lock.json` 已列、`tsconfig.node.json` include 已寫 | `pwaOptions` 的型別宣告方式（M7） |
| A4 S2 隔離資料層 | 🟠 部分解決 | 全域 mock supabase、mock `src/lib/api`、頁面替身、session 非 null | `Home` 具名匯入使替身失效（新 B2）；替身清單不封閉 |
| A5 S7 移出 P1 | ✅ 已解決 | §2.2 第 66 行、§10 第 437 行（擁有者裁決） | — |
| A6 成員數 | ✅ 已解決 | D5、S6 | S6-3 測不到東西（M9） |
| A7 D1 對照表 | 🟠 涵蓋完整，但數值有誤 | D1 已涵蓋現行 `tokens.css` 全部舊變數（主控台比對無遺漏） | 深色 `--on-accent`、`--on-income` 白字對比 2.73:1，是新退步（M1） |
| A8 D2 選擇器清單 | ✅ 大致解決 | D2 第 116–122 行，行號查證正確 | 漏 `.side-nav-link*`（N3） |
| A9 Layout 契約 | ✅ 已解決 | D3、S1-14 | 按鈕載入中狀態與 email 去留未交代（N7） |
| A10 PWA 換版 | 🟠 決定已記錄，行為未完整 | D6、§3 第 77 行 | 「稍後」無範圍、無上限；理由寫錯；`needRefresh` 是 tuple（M3、M6） |
| A11 帳本選單 | ✅ 大致解決 | D4（兩份實例、aria-label、haspopup、220px、定位） | landmark 與 accessible name（M5）；長名稱超出 360px（N4） |
| A12 S3 對齊 Login | ✅ 已解決 | S3；Stage 9 逐項確認照計畫寫會通過 | S3-2 條件式斷言（M9） |
| A13 驗收可執行 | 🟠 部分解決 | 登入頁截圖自動化、JS 大小定義與出處、三處換色範圍入 §3 | 第 413、416 行判定不可判斷，版本號不會遞增（M9） |
| A14 切片順序 | ✅ 已解決 | §6 | 切片 0 用語矛盾（N1）；切片 4→5 `/month` 過渡（N9） |
| A15 文件層面 | ✅ 大致解決 | §1 目的、§3 差異表、上層引用、原型定義、測試檔路徑、`^1` | 差異表缺「稍後」（併入 M3） |
| A16 D7 簡化 | ✅ 已解決 | D7 無腳本、hex 與名稱、maskable | 安全區應為圓形（N9） |
| N1 `data-ledger` 值 | ✅ 已解決 | D3 第 133 行 | 選擇器結構見 M2 |
| N2 載入前用語、卸載 | ✅ 已解決 | D3 第 132、134 行 | — |
| N3 `/settings/budgets` 入口 | ✅ 已解決 | §2.2 第 64–65 行 | — |
| N4 版本號回歸 | ✅ 已解決 | S1-12 | 「紅燈」用語（N1） |
| N5 `Month` lazy | ✅ 已解決 | §2.1 第 39 行 | — |
| N6 `offlineReady`、可關閉 | ✅ 已解決 | D6 第 192、195 行 | 「v1」用語（N9）；「稍後」範圍（M3） |
| N7 用語統一 | 🟠 部分解決 | L65 說法已移除 | 「外框／外殼」「選單色條／路線色條」「選單／切換器」仍混用（N9） |
| N8 用字格式 | 🟠 部分解決 | 多數已改 | 列點標點不一致等（N9） |
| N9 purpose、R1 時程、完成定義 | ✅ 已解決 | D7、§2.2、§9 | — |

**統計**：25 項中，17 項已解決或大致解決，8 項部分解決，沒有完全未處理的項目。

---

## 整合行動項（第 2 版）

### 🔴 Blocker

**B1. S5 不得在 Node 環境執行，或讓 setup 在非 jsdom 環境跳過清理**
- `afterEach` 存取 `localStorage`、`document`、`window`；`.nvmrc` 為 22，Node 環境沒有這些全域，S5 必定失敗（計畫第 228、389 行）。
- 建議：刪除 S5 的 `// @vitest-environment node`，jsdom 下照樣能用 `node:fs`。

**B2. S2 的頁面替身同時提供具名與 default 匯出，並列出完整清單**
- `src/App.tsx:7` 以具名方式 eager 匯入 `Home`；只給 `default` 會讓 S2 全部失敗（計畫第 347 行）。
- 建議：列出 12 個頁面模組；替身為 `{ Home: Stub, default: Stub }` 形式；寫明 `AppRoutes` 對 `Home` 維持具名同步匯入；`<AppRoutes /><LocationProbe />` 改為 Fragment（第 344、360 行）。

### 🟡 Major

**M1. D1：深色模式的 `--on-accent`、`--on-income` 改用深色字**
- 深色 `--personal` `#4AA3E8` 配白字 2.73:1，現行深色值是 `#091322`（`tokens.css:88`）。對比分深淺色列出；淺色是 5.18:1，不是 5.0:1；第 433 行前提一起修正。

**M2. D0：寫明「帳本 × 深淺色」的選擇器分層**
- meta 分支權重 (0,3,2) 高於 `:root[data-ledger="shared"]` (0,2,0)。深淺色分支只定義 `--personal-*`、`--family-*` 的 ink 與 tint；帳本維度只用一條 `[data-ledger="shared"]` 規則；列出衍生變數清單；截圖涵蓋四種組合。

**M3. D6：定義「稍後」範圍並加上後端相容規則（Stage 8 裁決）**
- 不改回 network-first。「稍後」只隱藏到下次 `visibilitychange` 變成 visible；回前景時若 `registration.waiting` 存在就重新顯示，否則呼叫 `update()`；`registration` 為 undefined 時防禦。
- 第 10 節加規則：P2–P6 的 migration 與 RPC 採 expand → contract，相容前一個前端版本，先部署 migration；P6 切換時先停用 Cloud 寫入。
- 改寫第 170–172 行理由；第 14 行改為可驗收寫法；§3 第 77 行補「稍後」；`caches.delete` 移到 `main.tsx`，刪 S4-6。

**M4. D8：寫死 supabase 替身 factory 與 `mockQuery` helper**
- 每個方法為 `vi.fn(fail)`（含 `auth.getSession`、`onAuthStateChange`、`signOut`）；覆寫一律 `vi.mocked(...)`；S6 依表名分派。

**M5. D4／S1：寫死 landmark、accessible name 與 S1 路由結構**
- 頂欄 `<header>`（banner）、側欄 `<aside aria-label="側欄">`；按鈕不設 `aria-label`；S1 路由 `<Route element={<Layout/>}><Route path="*" element={<OutletProbe/>}/></Route>`；載入中狀態去留；用語統一為「側欄導覽／底部導覽」。

**M6. `UpdatePrompt`：`needRefresh` 是 tuple，「稍後」用元件內 state**
- `needRefresh[0] && !dismissed`；寫出 stub 檔內容；S4 mock 回傳 tuple；S4-4 改為「稍後 → 消失；visible 且有 waiting → 重新出現」；S4-5 明確設定 `visibilityState`。

**M7. `pwaOptions` 以 `satisfies` 宣告，並寫出完整 icons 陣列**
- 避免 strict 下 S5 編譯失敗；icons 三項含 `src`、`sizes`、`type`、`purpose`；S5-2 寫明檔案路徑組法與比對欄位。

**M8. 寫明 `App.tsx`／`AppRoutes.tsx` 分工與 devDependencies 清單**
- `AppRoutes` 含頂層 `Suspense` 與 `Routes`；`App` 保留 `QueryClientProvider`（現行設定）、`AuthProvider`、`BrowserRouter`。
- `makeAuth` 預設已登入、`user` 由 session 推導；每次 render 新建 `QueryClient`。
- 列出測試套件名稱與版本範圍（含 `@testing-library/dom`、`user-event`），互動測試一律 `userEvent.setup()`。

**M9. 讓斷言與驗收可判定**
- `OutletProbe` 輸出格式；S3-2 改 `toHaveBeenCalledWith`；S1-13 指定帳本與元素；S6-3 改比對 `Object.keys` 或刪除；第 413 行改為逐項列差異並由擁有者接受；第 416 行要求兩次部署之間遞增 `package.json` version，到設定頁確認；切片 1 只寫 grep。

### 🟢 Nit

- **N1**：切片 0 改稱煙霧測試；切片 0 的 fixture 不帶 `member_count`（第 288 行）。
- **N2**：`Icon` 的 props 與鍵名來源寫明（原型 `ICON` 物件對應 UI-SPEC 2.5）；第 290 行改為由截圖涵蓋。
- **N3**：D2 刪除清單補 `.side-nav-link*`，註明只限 `style.css`；行號加註以 `8fd286b` 為準。
- **N4**：選單 `max-width: calc(100vw - 16px)`、按鈕名稱截斷與 `min-width: 0`，刪除「一定放得下」（帳本名稱上限 40 字）。
- **N5**：safe-area 依原型 grid 寫法，刪「內容區往下推 inset」，分頁列補 bottom inset（第 121 行）。
- **N6**：`::selection { color: var(--line-ink) }`；g5／g7／g8 改色寫進第 10 節與上線通知。
- **N7**：D3 交代按鈕載入中狀態與側欄 email 的去留；`member_count` 必填或 optional。
- **N8**：manifest `lang` 與 `index.html` 統一；Outlet context `satisfies LedgerOutletContext`；CI job 改名。
- **N9**：用語與措辭：「v1」「保證」「外框／外殼」「選單色條／路線色條」；刪第 166 行；D6 補 `role="status"`；maskable 安全區為直徑 80% 圓形；`recurring_catchup` 補「query key」；圖示完整路徑；切片 4→5 `/month` 過渡註明；Stage 9 style 審查 SY9-10 至 SY9-21 的逐項改寫。

---

## 不採納／延後（本次裁決）

| 建議 | 來源 | 處理 |
|---|---|---|
| 導覽改回 network-first | Stage 5 F1 | 不採納；network-first 無法處理背景 PWA，冷啟動還會跳假提示（Stage 8） |
| 背景自動套用、最低相容版本、kill switch | IC 發現 1 | 不採納；背景重載會丟掉記帳輸入，kill switch 有重載迴圈風險 |
| 開發用外殼預覽入口 | IC 發現 2 | 不採納；為一次性比對而過度工程 |
| 別名自動掃描 | IC 發現 3 | 不採納；第 1 版已裁定 |
| 每個 D 節補替代方案（structural Blocker） | ST-1、DC-5 | 不採納；第 1 版已改用單一差異表 |
| S5 搬進 `src/` | Stage 5 F2 | 不採納；`tsconfig.app` 無法解析含 `node:fs` 的 `vite.config.ts` |
| 定義 EGM、階段一覽、角色 | C9–C12 | 不採納；第 1 版已裁定 |
| 載入前色帶閃一下 | DC-10 | 延後；第 1 版 IC-4 已延後 |
| D7 寬度 60%／40% 對 UI-SPEC 72%／48% | style 附註 | 不是偏離：UI-SPEC 第 398 行指登入頁色帶，D7 指 App 圖示 |
| 「18 處」改「6 處」 | DC-6 | 不採納；計數口徑有爭議 |

## 需擁有者裁決的事項

1. **後端向後相容規則（M3 第二點）**：這條規則約束 P2–P6 的部署順序與 migration 寫法，超出 P1 本身。本報告建議寫進第 10 節；擁有者若不接受，需另訂「舊版用戶端打到新後端」的處理方式。
2. **深色模式 `--on-accent` 的取值（M1）**：沿用現行 `#091322`，或採 UI-SPEC `--line-ink` 深色值 `#0B0D10`，兩者對比都及格，由擁有者擇一。

---

## 追溯矩陣

| 行動項 | Stage 5 | Stage 6 | Stage 7 | Stage 8 | Stage 9 |
|---|---|---|---|---|---|
| B1 S5 環境 | — | — | — | — | CD-1 |
| B2 S2 替身 | — | C16、C17 | — | — | CD-2、IR-5、SY9-5、SY9-6 |
| M1 深色對比 | — | — | DC-1、SY-1（CR2-M1） | 採納 | — |
| M2 選擇器分層 | — | C4 | DC-2（CR2-M2） | 採納 | — |
| M3 PWA 稍後與相容 | F1、IC 發現 1、F3 | C7 | DC-4、SY-4、ST-2（CR2-M4） | PWA 裁決、ZO8-2、ZO8-3、ZO8-4 | CD-13 |
| M4 supabase 替身 | — | C2 | — | C2 不採納（本次推翻，理由：S3、S6 寫不出） | IR-2、CD-5 |
| M5 landmark 與名稱 | — | C3 | DC-13、SY-10（CR2-N7） | C3 採納 | IR-4、CD-7、SY9-3、IR-11 |
| M6 `needRefresh` tuple | — | C14 | — | ZO8-4 | IR-6、CD-4、IR-15、SY9-12 |
| M7 `pwaOptions` 型別 | F2 | C15 | — | — | IR-7、IR-8、CD-8、SY9-16 |
| M8 分工、fixture、依賴 | — | — | — | — | CD-3、IR-1、CD-6、IR-3、CD-9 |
| M9 可判定的斷言 | IC 發現 2（第 414 行） | C10 | — | ZO8-1 | SY9-2、SY9-4、SY9-7、SY9-8、SY9-9、IR-12、CD-11 |
| N1 切片 0 | F5、IC 發現 4 | C1 | — | 採納 | IR-10、CD-10、SY9-1 |
| N2 Icon | — | C13 | — | 降級 | IR-9 |
| N3 D2 清單 | F4 | C8、C21 | DC-9、ST-10、SY-6（CR2-N3） | 採納 | — |
| N4 選單寬度 | — | — | DC-3（CR2-M3） | 降級 | — |
| N5 safe-area | — | C5 | DC-11、SY-7（CR2-M5） | 降級 | — |
| N6 selection、群組色 | — | — | DC-7、DC-8 | 降級／採納 | — |
| N7 契約細節 | — | C6 | — | 降級 | CD-12、CD-15 |
| N8 一致性 | — | — | — | — | CD-14、CD-16 |
| N9 用語措辭 | — | C9、C11、C12、C18、C19、C20 | SY-2、SY-3、SY-5、SY-8、SY-9、SY-11–SY-15、ST-6、ST-8、ST-9、ST-11 | 部分採納 | SY9-10–SY9-21、IR-13、IR-14 |

## 審查執行紀錄
- Stage 5、6 的報告寫於計畫最後修改之後（計畫 02:49，報告 02:52／02:54），計畫期間未變，直接沿用。
- Stage 7、8、9 共 7 位審查者皆成功執行，無 `Failed Reviewers`。
- 主控台查證：對比值（5.18:1、2.73:1）、選擇器權重、`Home` 具名匯入、`.nvmrc` 22、帳本名稱 40 字上限、`.side-nav-link` 使用處、D1 對照表涵蓋全部舊變數、SPEC 200 KB 出處（`docs/SPEC.md:206`，第 5 節）、UI-SPEC 登入頁文字皆已核對。
- 未查證：`updateServiceWorker(reloadPage)` 參數在 vite-plugin-pwa 新版的行為；Node 22 確切的 `localStorage` 行為以審查者說明與 Node 文件為準，未實際執行測試。
