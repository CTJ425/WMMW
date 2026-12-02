# Stage 7：Critic Review 報告（FeatureRange）

- 審查對象：`docs/designs/p1-shell.md` 第 1–103 行（§1 範圍、§2 設計決策）
- GoldfishContext：`docs/UI-SPEC.md`、repo 現行程式碼
- 審查者：`egm-design`（標準 `feature-spec-standard`）、`egm-structural`（標準 `feature-spec-standard`）、`egm-style`
- 模式：uninterrupted，單輪審查，未執行 resolve
- 日期：2026-12-02

## 結論

需修訂後再審。去重後：**2 Blocker、9 Major、多項 Nit**。

| 審查者 | Blocker | Major | Nit |
|---|---|---|---|
| egm-design | 1 | 6 | 6 |
| egm-structural | 1 | 6 | 8 |
| egm-style | 0 | 4 | 11 |

下表 CR-xx 為主控台去重後的編號，括號內為原審查者編號（DC = design、ST = structural、SY = style）。

---

## Blocker

### CR-B1. 新 token 改用 `data-theme`，現有主題機制不寫這個屬性，手動切換深淺色會失效（DC-B1）
- 位置：L12；L40–41（以 `Settings.tsx` 已有外觀切換為由移除側欄外觀切換）；§3 未列 `src/lib/theme.ts`。
- 證據：
  - `src/lib/theme.ts:20-35` 的 `applyTheme` 只改 `<meta name="color-scheme">` 並寫 localStorage。
  - `index.html:11-18` 的防閃爍 inline script 只改 meta。
  - 舊 `tokens.css:63-140` 用 `:root:has(> head > meta[name="color-scheme"][content=...])` 切換。
  - 原型 `artifacts/app.html:26,41` 用 `[data-theme]`；UI-SPEC 2.2 同時寫「寫入根元素的 `data-theme`」與「沿用現有的 `src/lib/theme.ts`」，自相矛盾。
- 後果：新 `tokens.css` 若照原型用 `[data-theme]`，設定頁選「深色」「淺色」都不生效，只會跟隨系統；§1.2 的移除理由不成立。S1–S6 與 §6 截圖都不會發現。
- 建議（二選一寫成 D 決策並列入 §3）：
  - (a) `tokens.css` 沿用 meta 機制，不採用 `data-theme`，修正 UI-SPEC 2.2；
  - (b) `applyTheme` 改寫 `document.documentElement.dataset.theme`（說明 meta 與 CSS `color-scheme` 是否保留），同步更新 `index.html` inline script，並補 `theme.ts` 單元測試。
- 與 Stage 5 ZO-M1 一致。

### CR-B2. 未符合 Alternatives Rule：D1–D7 只有結論，沒有被否決的方案與理由（ST-B1、DC-M7）
- 位置：§2 全節（L44–102）。標準要求單一路徑的規格必須證明考慮過其他可行設計並給出具體否決理由。
- 缺口：
  - D1：別名過渡 vs. 一次替換舊頁面變數名。
  - D2：另開 `shell.css` vs. UI-SPEC 12.3（L530）寫的在 `style.css` 重寫。
  - D3：根元素 `data-ledger` vs. `.app` 上的 class 或 context。
  - D4：只說不用 `getBoundingClientRect`，沒有理由。原型這樣做是為了 UI-SPEC 4.3「不可超出視窗，左側至少留 8px」，且選單掛在 root 層（`artifacts/app.html:431,656-661`）；改成容器內 CSS 定位後如何保證不超出視窗、不被 overflow 或堆疊層裁切，沒有論證。
  - D5：嵌入計數 vs. 獨立查詢 vs. RPC/view。
  - D6：generateSW vs. injectManifest vs. 保留手寫 SW；`prompt` vs. `autoUpdate`。
  - D7：headless Chromium vs. `sharp`/`resvg`/`@vite-pwa/assets-generator`；commit PNG vs. build 時產生。
- 建議：每個 D 節加「考慮過／不採用理由」一行，或在 §2 末加替代方案表。
- 主控台備註：design 審查者評為 Major、structural 評為 Blocker；依 `feature-spec-standard` 的明文規則採 Blocker。

---

## Major

### CR-M1. D2「`.ledger-*` 整段刪除」會刪掉舊首頁仍在用的規則（DC-M1、SY-M3）
- 位置：L58–59。
- 證據：`src/pages/Home.tsx:337` 用 `ledger-mark ledger-mark-${ledgerKind} ledger-mark-surface`，規則在 `src/style.css:166-188`。`.entry-ledger-strip`（`style.css:803-810`）依賴 `--ledger-personal`/`--ledger-shared`。另有跨區塊引用舊外殼 class 的規則：`style.css:90-91, 112, 2338-2350`。
- 「`.nav-item` 等」「整段」無法逐項驗證，L59「舊頁面內容的規則保留」沒有邊界。
- 建議：列出明確選擇器清單（`.app-shell`、`.side-rail*`、`.top-bar*`、`.bottom-nav`、`.nav-item*`、`.side-nav-link*`、`.rail-*`、`.ledger-switcher-container`、`.ledger-btn*`、`.ledger-chevron`、`.ledger-popover*`、`.ledger-option*`、`.brand-*`），明訂保留 `.ledger-mark*`、`.skip-link`、`.offline-banner`。

### CR-M2. D1 別名「指向最接近的新 token」不完整也無法驗證，且有對比風險（DC-M2、ST-M6、SY-M2）
- 位置：L47–54。
- 證據：
  - `tokens.css:5-58` 另有 `--accent-hover`、`--on-accent`、`--warn`、`--on-income`、`--shell-hover`、`--shell-border`、`--shell-ink-2`、`--ledger-*`（4 個）、`--radius-*`、`--selection-bg`、`--scrollbar-*`。L47 列了 `--shell-active` 卻沒給對應。
  - `--warn` 在 UI-SPEC 第 2 節無對應 token，`Slip.tsx:164`、`style.css:1621,1626` 在用。
  - `--accent: var(--line)` 後，`--accent` 底加 `--on-accent` 字（`style.css:873-874, 1151-1152, 1168-1169, 1428-1430, 1751-1752, 1834-1835`）在共用帳本會是 `#E8A317` 底；白字對比約 2:1，不符 UI-SPEC 2.2 的 AA。原型配對是 `--line` 配 `--line-ink`。
  - 同名但數值改變的 token（`--shell`、`--ink`、`--rule`、`--surface`、`--income`、`--over`、`g1`–`g8`）不需別名，卻會直接改變舊頁面外觀，D1 沒有區分。
  - inline style 也用舊名：`Budgets.tsx:104`、`Home.tsx:200`（`var(--accent)`）、`Slip.tsx:164`（`var(--warn)`）。
- 建議：完整的「舊名 → 新 token／沿用／刪除」對照表（例如 `--on-accent: var(--line-ink)`、`--warn` 的去向）；加機械檢查確認 `src/` 每個 `var(--x)` 都有定義；「新程式碼不得使用別名」需要執行手段（例如 CI grep）。

### CR-M3. Layout 重寫沒有定義必須保留的行為契約（DC-M3）
- 位置：L14–19、L39。
- 證據：現有 `Layout.tsx` 另負責：Outlet context（`ledgers`、`currentLedger`、`setLedgerId`、`isLoadingLedgers`、`ledgerError`、`isOffline`，`Layout.tsx:463-472`，型別 `ledgerContext.ts:4-11`）；`navigator.onLine` 離線橫幅（`:457-461`）；離線時停止週期性補跑（`:327-340`）；校正無效的 localStorage 帳本 id（`:351-355`）。`Home.tsx:84,242`、`Settings.tsx:35,140` 依賴 `isOffline`。
- §1.2 把「伺服器連線中斷提示」排到 P2，但沒說瀏覽器離線橫幅在 P1 保留或移除（兩者不同）。
- 建議：明列「Layout 對外契約不變」與離線橫幅的去留與位置。與 Stage 5 ZO-M2、Stage 6 CO-M8 一致。

### CR-M4. D4「點選單外關閉後焦點回到按鈕」會搶走使用者剛點到的焦點（DC-M4）
- 位置：L75。
- 後果：選單開著時點首頁金額欄，`mousedown` 已把焦點交給輸入框，接著關閉選單並 `focus()` 按鈕，焦點被拉回，使用者無法輸入。WAI-ARIA APG menu button 模式只在 Esc 與選擇項目時還焦點。現有 `Layout.tsx:154-161` 點外面只關閉、不移焦點，D4 是行為退化。
- 建議：「Esc、選擇項目：關閉並還焦點；點外面：只關閉」。補 `aria-haspopup="menu"`、`Home`/`End`、`Tab` 關閉選單。

### CR-M5. D4 與 D5 對「查詢失敗」的描述矛盾，回退承諾做不到（DC-M5、ST-M5、SY-M4）
- 位置：L72、L79。
- 證據：計數嵌入同一個 `select('*, ledger_members(count)')`；主查詢錯誤經 `assertOk` 丟出（`src/lib/api.ts:22-25, 36-41`），整份帳本清單失敗，外殼沒有帳本，而不是只寫「共用」。嵌入計數語法依賴 PostgREST 版本，P6 自架後需重驗，文件未提。
- 建議：(a) 計數改獨立請求或沿用 `api.ts:43-46` 的第二查詢，失敗時回 `null`；或 (b) 刪除「查詢失敗」條件，只保留「為 null」，並在風險表註明嵌入失敗會讓外殼無法使用。與 Stage 5 IC-2、Stage 6 CO-M4 一致。
- RLS 不外洩論點經 M2 migration `:351-360` 確認成立。

### CR-M6. D6 的 `navigateFallback` 與 UI-SPEC 12.1b network-first 衝突，也沒交代舊 SW 遷移（DC-M6、ST-M3 部分）
- 位置：L81–88。
- 證據：UI-SPEC 12.1b 規定 network-first，現行 `public/sw.js:33-38` 是 network-first；generateSW 的 `navigateFallback` 從預快取回應，D6 又不設 `runtimeCaching`，沒有任何 network-first 路徑。UI-SPEC 12.1e 列為 P1 風險的舊 SW 遷移未處理：新 SW 檔名是否沿用 `/sw.js`；舊 SW `install` 時 `skipWaiting`（`sw.js:8`），新 SW 用 prompt，第一次開新版會立刻跳「有新版本」；舊快取 `ivan-account-shell-v1`（`sw.js:1`）不會被 `cleanupOutdatedCaches` 刪除。
- 建議：D6 明寫導覽策略並修 UI-SPEC 12.1b；新增「從 `public/sw.js` 遷移」小節；說明背景 PWA 何時檢查更新（如 `visibilitychange` 時 `registration.update()`）。與 Stage 5 ZO-M5、IC-1 一致。

### CR-M7. D4 沒有涵蓋 UI-SPEC 4.3 的全部要求（ST-M4）
- 位置：L67–76。
- 未涵蓋也未列為不做：寬度至少 220px；不超出視窗、左側至少 8px（純 CSS 定位如何保證）；目前帳本加勾號；切換帳本時清除選取的分類與明細篩選。
- 建議：逐條寫入 D4 或移到 §1.2 並註明階段。

### CR-M8. 上層文件引用不完整，與 UI-SPEC 的偏離未標示（ST-M3）
- 位置：L4、D2、D6。
- L4 只列 2、3、4、9、12.1b、12.1d；實際依賴或偏離 12.1a（OAuth callback）、12.1e（P1 風險）、12.2、12.3。
- 未標示的偏離：D2 拆 `shell.css` vs. UI-SPEC 12.3 在 `style.css` 重寫；D6 cache-first vs. 12.1b network-first。
- 建議：補齊引用，新增「與上層規格的差異」清單。

### CR-M9. §1.1 與 §1.2 對「移除側欄外觀切換與登出」說法矛盾；缺少問題陳述與風險錨點（SY-M1、ST-M1、ST-M2）
- L40 說「外觀切換與登出移到設定頁：P5 才做」，L41 又說 P1 從側欄移除。移除是 P1 的工作，卻不在 §1.1 第 3 項，也沒有測試。`Settings.tsx:82–154` 已有這兩項，P5 做的是設定頁新版面。建議 §1.1 第 3 項加「側欄不再提供外觀切換與登出」，L40 改寫或刪除。
- §1 只列交付物，沒有說明 P1 要解決的問題（如舊 SW 讓家人停在舊版、導覽從 5 項改 4 項）。建議加「1.0 目的」並對應 UI-SPEC 12.1d P1 完成條件（L486）。
- §2 各 D 節沒有失敗模式或限制，也沒交叉引用 §8。建議每節加「風險／限制」或引用。

---

## Nit

| 編號 | 位置 | 內容 | 來源 |
|---|---|---|---|
| CR-N1 | D3 L62–65 | 冷啟動先畫個人藍再轉共用橘（200ms 過渡）；登出後 `data-ledger` 不清除，登入頁沿用上一帳本色。建議 kind 存 localStorage 由 inline script 預設，Layout 卸載時重設。 | DC-N1、IC-4 |
| CR-N2 | D4 | 未說明頂欄版與側欄版兩組切換器（`Layout.tsx:385-390, 446-451`）是共用狀態還是各自實例。 | DC-N2、IC-3、CO-M3 |
| CR-N3 | D5 L79 | 「在 CI 的 RLS 測試中補一個案例」暗示已有 RLS 測試，但 S7 與 `ci.yml:13-34` 顯示沒有。D5 也把資料存取、RLS 論證、測試要求混在一段。 | DC-N3、ST-N1、SY-N10 |
| CR-N4 | D6 L86 | `navigateFallbackDenylist: /auth/` 無依據：App 無 `/auth/` 路由；PKCE（`src/lib/supabase.ts:16`）導回 `/login?code=…`（`Login.tsx:83`）。 | DC-N4、ZO-N3 |
| CR-N5 | D6 L91–98 | 深色外殼色 `#0B0D10` 但 `theme-color` 只給 `#23272D`，可用兩個帶 media 的 meta；`black-translucent` 讓所有頁面延伸到狀態列下，≥1024px 頂欄隱藏時側欄與主內容沒有上方 inset。L98 頂欄高度屬外殼版面，放錯在 D6。 | DC-N5、ST-N3、SY-N11 |
| CR-N6 | D7 L101–102 | maskable 圖示未規定中心 80% 安全區；headless Chromium 依賴未列 §4；靜態 SVG 不能用 `--shell`，應寫 `#23272D`；「藍、橘」應寫 `--personal #0070BD`、`--family #E8A317`（偏琥珀）並引用 UI-SPEC L398 的 72%／48% 寬度。 | DC-N6、ST-N8、SY-N11 |
| CR-N7 | §1.1 ↔ §2 | 交付項第 2、4、5、6、10 項沒有對應 D 節；Vitest 設定位置仍二擇一。 | ST-N2 |
| CR-N8 | L12、§1.2 | 深色 token 的範圍不清：UI-SPEC 12.1d（L492）把深色模式列在 P7。並列項「淺色、深色、`data-theme`、`data-ledger` 衍生色」類別不一致。 | ST-N5、SY-N1 |
| CR-N9 | L63 | 「還沒有帳本時」有兩種解讀；`fetchLedgers` 先呼叫 `ensure_personal_ledger`，實為「尚未載入」。 | SY-N7 |
| CR-N10 | L65 | 「UI-SPEC 唯一指定的帳本色機制」說得太滿：選單色條（UI-SPEC L158）與 L84 直接用 `--personal`、`--family`。「帳本色」「路線色」「目前帳本衍生色」三種說法需統一。 | SY-N8 |
| CR-N11 | 格式 | D 節寫法不一致（條列／段落混用）；§1.2 條列格式不一；交付項編號 1–10 易與節號混淆；L4 引用不是 Markdown 連結；子項句號不一致。 | ST-N1、N4、N6、N7、SY-N3 |
| CR-N12 | 用字 | L15「4 分頁的底部分頁列」重複；L38「改吃新 token」口語且不精確（實為透過別名）；L54「只是」贅字；L57「原型」未附路徑；L75–76 可合併。 | SY-N2、N4、N5、N6、N9 |
| CR-N13 | L23 | `/settings/budgets` 在 P1 沒有入口（`Settings.tsx:114-134` 無連結）；本月頁已渲染 `Budgets`，可接受，但建議註明。 | DC 補充 |

---

## 已核對、無問題
- 標題層級 H1 → H2 → H3 無跳級。
- D5 的 RLS 陳述與 migration 相符（`20261122000001_m2_...sql:351-360`）。
- L41：`Settings.tsx:82, 93, 154` 已有外觀切換與登出。
- L62：`kind` 值 `personal | shared` 與 `src/lib/types.ts:1` 的 `LedgerKind` 一致。
- L70–71、L90–92 文字與 UI-SPEC L160、L144、L466 一致。
