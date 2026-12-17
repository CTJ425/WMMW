# Stage 8：中期 Zoom Out 報告（第 2 版）

- 審查對象：`docs/designs/p1-shell.md`（全文）
- 輸入：Stage 5 `zoom_out_report.md`、Stage 6 `comprehension_report.md`、Stage 7 `critic_report.md`、第 1 版 `../consolidated_review_report.md`（含「不採納／延後」表）
- Goldfish context：`docs/UI-SPEC.md`、`docs/SPEC.md`、`artifacts/app.html`、現行程式碼
- 審查者：`egm-zoom-out`（標準 `zoom-out-standard`），單次執行
- 固定前提（擁有者裁決）：RLS 測試移到 R1；點選單外焦點回到按鈕；深淺色沿用 meta 機制

## 結論

**有條件通過。** 開工前必改的只有 3 個主題：深色模式按鈕對比（CR2-M1）、「帳本 × 深淺色」選擇器結構（CR2-M2）、PWA「稍後」的定義與後端相容規則。**不需要改回 network-first**，維持預快取加更新提示。前面幾個 stage 的多數 Nit 屬文字潤飾，或第 1 版已裁決過，降級或不採納。

## PWA 更新策略裁決

不改回 network-first，理由：

1. **network-first 解決不了這個風險。** 主畫面 PWA 從背景回到前景時不會發出導覽請求，畫面仍是記憶體中的舊 JS。「從不關 App、一直按稍後」在兩種策略下結果相同。
2. **預快取在冷啟動時本來就會換版。** `registerType: 'prompt'` 只是不呼叫 `skipWaiting`；舊 SW 的 client 全部關閉後，瀏覽器就會啟用等待中的新版，下次開啟即是新版。
3. **network-first 加提示有副作用。** 冷啟動拿到新 `index.html`，但舊 SW 仍是 active，`useRegisterSW` 會偵測到 waiting 而跳出假提示。Workbox 的 network-first 導覽還要另寫 `runtimeCaching`／`NavigationRoute`，弱網路下拖慢啟動。
4. **「舊版之後和後端對不上」的根源是後端相容性。** 任何前端快取策略都無法讓正在執行的舊 JS 立刻換掉。

最小修改：

- **(a) 定義「稍後」**：只隱藏到下一次 `visibilitychange` 變成 visible。回到前景時，若 `registration.waiting` 存在就重新顯示 toast；不存在才呼叫 `registration.update()`。`useRegisterSW` 對同一個 waiting SW 不會再次觸發 `needRefresh`，因此元件必須自己依 `registration.waiting` 把狀態設回 true，這點要寫進 D6。`registration` 為 `undefined` 時要防禦。
- **(b) 不做「切到背景自動套用」。** P1 期間舊記帳頁仍有輸入框，記帳時切去相簿看收據很常見，背景重載會丟掉輸入。
- **(c) 第 10 節加一條零程式碼規則**：P2–P6 的 migration 與 RPC 一律 expand → contract，至少相容前一個前端版本，先部署 migration 再部署前端。P6 切換後端時先停用 Cloud 寫入，讓舊用戶端明確報錯，而不是把資料靜默寫進 Cloud（對應 `UI-SPEC.md:510`）。
- **(d) 改寫 D6 第 170–172 行的理由**：「避免記帳到一半被重新載入」不成立；改為 HTML 與資源版本一致、沒有假提示、冷啟動自然換版。
- **(e) 測試與驗收**：S4 案例 4 改為「按稍後 → toast 消失；觸發 visible 且 `registration.waiting` 存在 → toast 重新出現」。第 8 節 PWA 驗證加兩步：按稍後 → 切背景再回來 → 提示再出現；完全關閉 App 再開 → 版本號為新版。第 14 行「可靠地推送」改為可驗收的寫法。

第 3 節第 77 行的差異列與第 1 版 A10 裁決維持，只更新理由並補「多了『稍後』」。

## 先前發現逐項裁決

| ID | 裁決 | 理由 |
|---|---|---|
| S5-F1（改回 network-first） | 不採納 | 改用上述最小修改 |
| S5-F2（S5 結構成本） | 不採納 | 第 1 版 A10 已裁定保留縮小後的 S5；搬到 `src/` 要讓 `tsconfig.app` 解析含 `node:fs` 的 `vite.config.ts`，不會更省事 |
| S5-F3（`caches.delete` 移出 `UpdatePrompt`） | 採納 | 移到 `main.tsx`，與刪除手寫 SW 註冊放一起，刪掉 S4-6 |
| S5-F4（行號漂移、D8 過細） | 降級 | D8 細節是第 1 版 A2（Blocker）要求的；行號加註以 `8fd286b` 為準即可 |
| S5-F5／IC-4／C1（切片 0 紅燈矛盾） | 採納（Nit） | S1-12 改稱煙霧測試，預期綠燈；第一個紅燈是切片 3 的 S6。現行 `Layout.tsx:438` 已顯示 `v{__APP_VERSION__}`，來源 `vite.config.ts:13` |
| IC-1（自動套用、最低相容版本） | 降級 | 只採重新提示與後端相容規則；背景重載丟輸入，kill switch 屬 YAGNI 且有重載迴圈風險 |
| IC-2（開發用外殼預覽入口） | 不採納 | 為一次性人工比對加 dev 入口、共用 fixture、bundle 守門屬過度工程；第 1 版 A13 已定由擁有者比對 |
| IC-3（別名自動掃描） | 不採納 | 第 1 版已裁定，沒有新證據 |
| C2（supabase 替身形狀） | 不採納 | 屬實作細節（Stage 9 可另行判斷可實作性） |
| C3／CR2-N7（頂欄、側欄定位） | 採納 | D4 寫明頂欄切換器在 `<header>`（banner），側欄切換器在 `<aside aria-label="側欄">` |
| C4 | 採納 | 併入 CR2-M2 |
| C5／CR2-M5（safe-area） | 降級為文字修正 | 原型是 grid、頂欄在文件流中（`app.html:72`）；刪掉「內容區往下推 inset」，分頁列照 `app.html:97` 加 bottom inset |
| C6（`recurring_catchup`） | 降級 | 補「query key」（`Layout.tsx:328`） |
| C7／CR2-M4（稍後範圍） | 採納 | 見 PWA 裁決 |
| C8／CR2-N3（刪除清單） | 採納（Nit） | 補 `.side-nav-link*`，註明只限 `style.css` |
| C9–C12 | 不採納 | 第 1 版已裁定以連結引用上層文件；「路線」已由 UI-SPEC 定義 |
| C13（Icon 涵蓋） | 降級 | 第 290 行改為「由截圖涵蓋」 |
| C14（`role="status"`） | 採納（Nit） | D6 補一個詞 |
| C15、C17、C20 | 不採納 | 檔名已示尺寸；lazy 清單以 `AppRoutes` 為準；圖示由擁有者目視判定 |
| C16（JSX Fragment） | 不採納 | 示意寫法 |
| C18／CR2-N10（「v1」） | 採納（Nit） | 改為「目前只支援連線使用」 |
| C19（Tab 鍵） | 不採納 | 第 1 版延後到 P7 |
| C21 | 降級 | 同 F4 |
| CR2-M1（深色 `--on-accent`、`--on-income`） | 採納（Major） | 2.73:1 已確認，是 P1 新退步；深色分支沿用深色字，第 98 行改 5.18:1（只限淺色） |
| CR2-M2（帳本 × 深淺色） | 採納（Major） | D0 加一句分層規則，否則權重 (0,3,2) 會蓋掉共用帳本的值 |
| CR2-M3（長名稱超出 360px） | 降級為 Nit | 加 `max-width: calc(100vw - 16px)`、按鈕名稱截斷與 `min-width: 0`、刪掉「一定放得下」；jsdom 量不到，不加測試 |
| CR2-M6（差異表不完整） | 降級 | 只把「稍後」併入第 77 行。D7 的 60%／40% 是 App 圖示，`UI-SPEC.md:398` 的 72%／48% 是登入頁色帶，不是偏離；側欄移除外觀與登出符合 `UI-SPEC.md:371-372` |
| CR2-N1 | 不採納 | 第 1 版已裁定 |
| CR2-N2（`::selection`） | 降級 | 只加 `::selection { color: var(--line-ink) }`（UI-SPEC 2.4 已規定） |
| CR2-N4（g5／g7／g8 改色） | 採納（Nit） | 第 10 節加一行並寫進上線通知 |
| CR2-N5 | 不採納 | 第 1 版 IC-4 已延後 |
| CR2-N6 | 降級 | 改為「直徑 80% 的圓形安全區」 |
| CR2-N8 | 採納 | 併入 PWA (e) |
| CR2-N9（「保證」） | 採納（Nit） | 改為「防止經由 `src/lib/supabase` 連線」 |
| CR2-N11 | 不採納 | 潤飾；`family`／`--family` 已由 CR2-M2 處理 |
| CR2-N12（第 166 行） | 採納（Nit） | 改成正面規格 |
| CR2-N13 | 不採納 | 深色 `--warn` 可從 `tokens.css:91` 查到；其餘第 1 版已裁決 |

## 本階段新發現

- **ZO8-1【Nit，接近 Major】第 416 行 PWA 驗收無法判定「已換成新版」。** `__APP_VERSION__` 取自 `package.json` version（`vite.config.ts:5-13`），目前 `0.1.0`，CI 與部署不會自動遞增；手機只能從 `Settings.tsx:179` 看版本號。建議：第 8 節寫明兩次部署之間遞增 version，到設定頁確認。
- **ZO8-2【Major】第 10 節缺少「舊前端 × 新後端」相容規則**，這才是 PWA 風險的根源（`UI-SPEC.md:502, 510`）。建議：PWA 裁決 (c)，只加文字規則。
- **ZO8-3【Nit】D6 第 170–172 行的取捨理由寫錯。** 理由錯了，日後就會有人據此主張改回 network-first（Stage 5 正是如此）。建議：依 (d) 改寫。
- **ZO8-4【Nit】`useRegisterSW` 對同一 waiting SW 不會再觸發 `needRefresh`。** 照現寫法，回前景呼叫 `update()` 不會重新顯示 toast。建議：依 (a) 處理，S4 案例 4 改寫。

## 開工前的最小變更集

必改：
1. D6、S4、第 14 行、第 8 節、第 10 節：PWA 裁決 (a)(c)(d)(e)；`caches.delete` 移到 `main.tsx`，刪 S4-6；第 77 行補「稍後」。
2. D1 第 98–99 行：深色分支 `--on-accent`、`--on-income` 用深色字，對比分深淺色列出（CR2-M1）。
3. D0：ink／tint 依帳本與深淺色分層，帳本維度只用一條 `[data-ledger="shared"]` 規則（CR2-M2）。
4. D4：寫明切換器所在 landmark；選單 `max-width`、按鈕名稱截斷，刪「一定放得下」。
5. D2 第 121 行：safe-area 依原型 grid 寫法；刪除清單補 `.side-nav-link*`，註明只限 `style.css`。
6. 第 288 行：切片 0 改稱煙霧測試。
7. 第 8 節：PWA 驗收要求遞增版本號。

順手修（不擋開工）：「v1」「保證」措辭；刪第 166 行；D6 補 `role="status"`；maskable 安全區描述；g5／g7／g8 改色上線通知；`::selection` 文字色；行號加註；`recurring_catchup` 補「query key」；第 290 行 Icon 涵蓋宣稱。

明確不做：network-first、背景自動套用、最低相容版本／kill switch、外殼預覽入口、別名自動掃描、逐節補替代方案、supabase 替身形狀規格。

## 審查執行紀錄
- 審查者成功執行，無 `Failed Reviewers`。
