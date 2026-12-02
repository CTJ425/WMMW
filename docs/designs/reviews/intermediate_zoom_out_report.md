# Stage 8：中期 Zoom Out 審查報告

- 審查對象：`docs/designs/p1-shell.md`（全文；Stage 5 之後未修改）
- 已稽核：`zoom_out_report.md`（Stage 5）、`comprehension_report.md`（Stage 6）、`critic_report.md`（Stage 7）
- 審查者：`egm-zoom-out`（標準 `zoom-out-standard`）
- GoldfishContext：`docs/UI-SPEC.md`、repo 現行程式碼
- 日期：2026-12-02

## 結論：需修訂；三個階段的建議若全部採納，P1 會明顯膨脹，必須先篩選

三個階段合計約 1 個實質 Blocker、十餘個 Major、三十多個 Nit。全部採納會讓 P1 從「外殼、token、登入頁、PWA 換版」擴大到再包含 RLS/pgTAP 基礎設施、替代方案文件化、無障礙細節、深色模式微調、冷啟動優化與 CI 治理規則。真正會讓 P1 壞掉或偏離目標的問題只有 6 類，見第 4 節。

---

## 1. 會造成範圍膨脹、應延後或不採納的建議

| 建議 | 來源 | 判斷 | 理由 |
|---|---|---|---|
| S7 建立 pgTAP 與 `supabase start` CI job；CO-M5 要求補進檔案清單與完成條件 | p1-shell.md:79, 250-254；ZO-M4；CO-M5 | **移出 P1** | P1 不改任何 policy；`ledgers` 與 `ledger_members` 的 SELECT 都是 `is_ledger_member(...)`（`20261122000001_m2_...sql:354, 358-360`）。`supabase/tests/` 不存在，`ci.yml:13-34` 只有 lint 與 build。為一個不變量建 Docker、Supabase CLI、新 CI job，偏離 UI-SPEC 12.1d 的 P1（`UI-SPEC.md:486`）。若照第 4 節第 3 項改用既有第二查詢，P1 沒有新的資料存取形態，S7 理由消失。UI-SPEC 12.1c 寫「維持」（`UI-SPEC.md:480`），前提是測試已存在，但事實上不存在，屬另一個獨立缺口，應另開切片。CO-M5 因此不需處理。 |
| CR-B2：D1–D7 每節補替代方案 | critic_report.md CR-B2 | **降為 Major 並縮小** | 只有偏離 UI-SPEC 的決策需要一行理由：D2 拆 `shell.css`（UI-SPEC 12.3 在 `style.css` 重寫，`UI-SPEC.md:530`）；D6 precache 加 prompt（UI-SPEC network-first，`UI-SPEC.md:464`）；D4 CSS 定位如何滿足「不超出視窗、左側至少 8px」（`UI-SPEC.md:156`）。與 CR-M8 合併為一張「與上層規格差異」表。D1、D3、D5、D7 不需補。 |
| CR-M9 後半：每個 D 節加「風險／限制」 | critic_report.md CR-M9 | **不採納** | §8 已有風險表，重複。 |
| CR-M2 後半：CI grep 強制別名禁令、機械檢查 `var(--x)` | critic_report.md CR-M2 | **不進 CI** | 別名 P5 結束即刪除；實作時跑一次性 grep 即可，p1-shell.md:54 的禁令留作 code review 規則。對照表本身要採納。 |
| IC-1：每 30–60 分鐘輪詢 `registration.update()`，fake timers 測試 | zoom_out_report.md IC-1 | **只採 `visibilitychange`，不加計時器** | 舊 SW 讓家人停在舊版是 UI-SPEC 12.1e 的 P1 風險（`UI-SPEC.md:502`），補一個監聽器即可。 |
| IC-4、CR-N1：`active-ledger-kind` 存 localStorage、inline script 預設帳本色 | zoom_out_report.md IC-4；critic_report.md CR-N1 | **延後** | 只是 200ms 色彩過渡；多一個要同步的鍵並改 inline script，成本高於收益。 |
| CR-M4 後半、CO-N5：`Home`/`End`、`Tab` 關閉選單 | critic_report.md CR-M4 | **延後到 P7** | UI-SPEC 12.1d 把無障礙收尾排在 P7（`UI-SPEC.md:492`）。P1 只修退化項（點選單外不還焦點）與 `aria-haspopup="menu"`。 |
| CR-N5：深色外殼雙 `theme-color` meta | critic_report.md CR-N5 | **延後到 P7** | 深色模式屬於 P7（`UI-SPEC.md:492`）。 |
| CO-N9、CO-N10：S5 加 `lang` 斷言、揭露 `workboxOptions` | comprehension_report.md | **不採納，S5 反而縮小** | 見衝突 C4。 |
| IC-3 Dynamics：`matchMedia` 只渲染一份 | zoom_out_report.md IC-3 | **不採納** | 現行 `Layout.tsx:385-390, 446-451` 已是兩份實例；改 `matchMedia` 帶來跨斷點重掛與 stub 成本。寫明「兩份實例、同時只有一份可見」，測試用 `within(...)` 即可。 |
| CO-N1、N2、N15：定義 EGM、階段總覽、角色 | comprehension_report.md | **不採納或一行帶過** | 上層文件已有，用連結引用。 |

## 2. 階段間衝突與裁決

**C1. S7 去留** — ZO-M4 主張移出；IC 認為符合 12.1c；CO-M5 要求補完整。**裁決：移出 P1（ZO-M4 勝）**，理由見第 1 節第一列。

**C2. D5 成員數取得方式** — ZO 認為嵌入可行；IC-2、CO-M4、CR-M5 指出「失敗退回顯示共用」做不到。**裁決：沿用 `fetchLedgers` 既有第二查詢（`src/lib/api.ts:43-46`）**：
- 拿掉 `.eq('user_id', userId)`，select 改為 `ledger_id, user_id, role`；前端算 `roleMap`（篩 `user_id === userId`）與 `member_count`。
- 此查詢失敗時本來就丟錯（`api.ts:47`），行為不變；刪除 p1-shell.md:72 與 :279 的「查詢失敗」說法。
- 理由：不新增請求；不依賴 PostgREST 嵌入語法，P6 自架不必重驗；不新增降級路徑，不必定義 `my_role` 降級值；與 C1 互相支持。
- 不採納 IC-2 的「失敗時不丟錯」，因為會引入 `my_role` 誤判風險。

**C3. 主題機制** — **裁決：採 CR-B1 選項 (a)**：`tokens.css` 沿用 `meta[name="color-scheme"]` 選擇器，P1 不引入 `data-theme`，修正 UI-SPEC 2.2（`UI-SPEC.md:89`）。`theme.ts:20-35, 49-56` 與 `index.html` inline script 都不用改，不需新測試；深色 token 照 UI-SPEC 第 2 節填值，視覺驗收留 P7，CR-N8 的範圍疑問一併解決。(b) 需改三處並補測試，屬額外範圍。

**C4. S5 縮小或擴大** — ZO-N1 主張縮小；CO-N9、N10 要求加斷言。**裁決：縮小**：保留「圖示檔存在」與「沒有 `runtimeCaching`」；刪除 S5-1 逐欄字面值斷言；manifest 設定留在 `vite.config.ts`，不抽 `src/pwa/manifest.ts`，同時避開 `tsconfig.node.json` 專案邊界風險（未實際執行 `tsc -b` 驗證）。若仍想測，改在 build 後檢查 `dist/manifest.webmanifest`。

**C5. D2 刪除邊界** — ZO-M3「只刪 `Layout.tsx` 用到的 class」與 CR-M1 明確清單不衝突。**採 CR-M1 清單**，明訂保留 `.ledger-mark*`、`.skip-link`、`.offline-banner`。

## 3. 前面各階段都沒提到的問題

**ZO8-M1. §7 漏掉 UI-SPEC P1 完成條件「切換帳本時三處一起換色」，其中兩處在 P1 還不存在（Major）**
- `UI-SPEC.md:486` 列為 P1 完成條件；三處定義在 `UI-SPEC.md:20`：頂欄或側欄色帶、明細路線、儲存按鈕。
- p1-shell.md §7（:267-272）與 §6 都沒提；S1-6 只斷言 `dataset.ledger`。
- P1 中明細路線屬 P3、尚不存在；儲存按鈕仍是舊首頁元件，只能靠 D1 的 `--accent: var(--line)` 換色。
- 因此 D1 對照表必須完整，且 `--on-accent` 必須對應 `--line-ink`，否則共用帳本儲存按鈕對比約 2:1。
- 建議 §7 明寫「P1 驗收色帶與舊儲存按鈕兩處；明細路線在 P3 驗收」，已登入的切換截圖放進 §6 擁有者那一列。

**ZO8-N1. Layout 行為契約寫成一條 D 決策即可（Nit）**
- ZO-M2、CR-M3、CO-M8 指同一件事。D 決策寫一句：「`Layout` 對外的 Outlet context（`ledgerContext.ts`）與離線橫幅、週期性補跑、無效帳本 id 校正原樣保留。」
- 只補一個 S1 案例驗證 Outlet context 仍提供 `isOffline` 與 `setLedgerId`。

**ZO8-N2. D7 與 §6 都依賴 headless Chromium，但性質不同（Nit）**
- §6 截圖用執行者的工具環境，不必成為 repo 依賴；D7 是 repo 腳本，`package.json:23-36` 無對應依賴。
- 最小做法：不放 `scripts/gen-icons.mjs`，只 commit PNG 並註明來源，或用 `@vite-pwa/assets-generator` 一次性產生。補一行 maskable 中心安全區說明。

## 4. 建議的最小變更集合（依優先序）

1. **主題（CR-B1／C3）**：新增 D 決策，`tokens.css` 沿用 meta `color-scheme`；§1.1 第 1 項刪除 `data-theme`；修正 UI-SPEC 2.2。
2. **舊頁面相容（CR-M1、CR-M2 前半、ZO8-M1）**：D2 改明確刪除與保留清單；D1 改完整對照表，必含 `--on-accent: var(--line-ink)`，寫明 `--warn`、`--ledger-*`、`--shell-active` 去向。
3. **成員數（C2）**：D5 改用第二查詢前端計數；刪除「查詢失敗時退回」；S6 補 `my_role` 映射案例；§8 第 2 列改寫。
4. **移除 S7（C1）**：刪除 S7 與 D5 的 RLS 測試句，D5 改引用 migration `:354, 358-360`。
5. **Layout 契約（ZO8-N1）**：新增一條 D 決策與一個 S1 案例；§1.1 第 3 項補「側欄不再提供外觀切換與登出」，刪除或改寫 p1-shell.md:40。
6. **PWA 換版（ZO-M5、IC-1、CR-M6）**：D6 補 (a) 刻意採 precache 加 prompt、修正 UI-SPEC 12.1b；(b) 產生的 SW 檔名必須是 `/sw.js`；(c) `visibilitychange` 時 `registration.update()`；(d) 刪除舊快取 `ivan-account-shell-v1`，接受部署後第一次開啟跳一次提示。S4 加一個案例。刪除 `navigateFallbackDenylist: /auth/`。
7. **帳本選單（CR-M4、IC-3、CR-M7）**：點選單外只關閉不還焦點；加 `aria-haspopup`；寫明兩份實例，S1 用 `within(...)`；兩個 nav 用不同 `aria-label`；220px 寬度與勾號寫入 D4；一行說明 CSS 定位如何滿足 8px 邊界；「切換帳本清除篩選」移到 §1.2 由 P2/P3 負責。
8. **S5 縮小（C4）**：manifest 留在 `vite.config.ts`，S5 只保留圖示存在與無 runtimeCaching。
9. **文件層面（合併一處）**：§1 加目的段落（對應 `UI-SPEC.md:486`）；一張「與上層規格差異」表（D2、D4、D6、主題四列），取代 CR-B2 與 CR-M8；上層引用補 12.1e、12.2、12.3；§7 加 ZO8-M1 換色驗收範圍；註明「原型」是 `artifacts/app.html`。
10. **D7（ZO8-N2）**：不放產生腳本，只 commit PNG 並註明來源。

**明確不做（延後或不採納）**：S7 與 RLS 基礎設施（另開切片）；每個 D 節補替代方案與風險段；CI 強制別名禁令；定時輪詢更新；冷啟動帳本色 inline script；`Home`/`End`/`Tab`（P7）；深色 `theme-color`（P7）；`matchMedia` 單一切換器；擴大 S5 斷言；定義 EGM、階段總覽等背景說明。

**套用後**：檔案清單少掉 `src/pwa/manifest.ts`、`scripts/gen-icons.mjs`、`supabase/tests/*` 與一個 CI job，只多一條 D 決策與約 3 個測試案例，範圍回到 UI-SPEC 12.1d 定義的 P1。
