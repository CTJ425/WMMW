# Stage 5 初始 Zoom Out 審查報告：`docs/designs/p1-shell.md`（第 3 版）

- 審查對象：`docs/designs/p1-shell.md` 全文（第 1–721 行）
- Goldfish context：`docs/UI-SPEC.md`、`docs/SPEC.md`、`artifacts/app.html`、現行程式碼、第 2 版整合報告
- 審查者：egm-zoom-out（標準 `zoom-out-standard`）、egm-inventive-catalyst（Mode: REVIEW），兩者平行執行
- 日期：2026-12-02

## 結論

**有條件通過：1 項 Major、9 項 Nit，沒有 Blocker。** Inventive Catalyst 沒有找到 Blocker 或 Major 等級的假妥協（No false compromise detected at Blocker/Major level）。

---

## A. egm-zoom-out

### 整體判斷
- **前置檢查**：通過。第 1 節（第 20–30 行）把目的寫成三個可驗證的結果，§2.2 與 §3 劃清範圍與差異。
- **根本問題**：直接處理外殼、帳本識別與 PWA 換版；頁面內容延到 P2–P5，與 UI-SPEC 12.1d 分期一致。
- **簡化程度**：沒有預先優化或為未來需求而做的抽象。過渡用的部分（D1 別名、`Month.tsx`、`/settings/budgets`）都寫明何時移除。
- **重用**：延用 `LedgerOutletContext`、meta 機制、`.visually-hidden`／`.skip-link`、`fetchLedgers` 結構、`Login` 錯誤解析與導向防護、`Settings.tsx` 已有的外觀／email／登出。
- **細節程度**：D8 與 §7 有大量程式碼層級細節。這是第 2 版 M4、M8、M9 要求的，不列為問題。

### Major

**Z1. 切片 0 的煙霧測試 S1-12，照計畫寫在現行 `Layout` 下必定失敗**
- 位置：第 498 行（「S1-12 版本號在現行 `Layout` 下就應通過」）、第 540 行（「側欄用 `within(screen.getByRole('complementary', { name: '側欄' }))`」）、第 567 行。
- 理由：現行 `src/components/Layout.tsx:380` 是 `<aside className="side-rail">`，沒有 `aria-label`，所以 `getByRole('complementary', { name: '側欄' })` 找不到元素。實作者只能猜要改測試寫法，還是提前修改舊 `Layout`，而後者違反紅 → 綠順序。
- 最小修正：S1-12 改為 `screen.getByText('v0.0.0-test')`。D4 第 216 行規定版本號只放在側欄，新舊外殼都只出現一次。或者註明切片 0 先用 `screen.getByText`，到切片 4 再收緊為 `within(complementary)`。

### Nit

**Z2. 後端相容規則寫進 UI-SPEC 的位置，兩處說法不同**
- 第 486 行寫「第 10 節後端相容規則」，可讀成 UI-SPEC 第 10 節（那一節是「編輯交易面板」）。第 711 行寫 12.1d。
- 建議：第 486 行改為「12.1d：後端相容規則（本計畫第 10 節）」。

**Z3. 切片 3 把 `member_count` 改為必填後，切片 0 的 S1 fixture 要同步補上**
- 第 254 行、第 498 行、第 494 行（每個切片結束都要通過 typecheck）。
- 建議：在切片 3 那一列加上「同步在 S1 fixture 補 `member_count`」。

**Z4. 直接呼叫 `dispatchEvent` 觸發 state 更新，應寫明用 `act` 包住，或改用 `findBy*`**
- S1-14（第 569 行）、S4 測試方式（第 636 行）、S4-4 到 S4-6。
- 原生 dispatch 不經過 `act`，緊接著的同步 `getBy*` 可能還看不到更新。

**Z5. D1 的 grep 會把 inline 定義的變數誤判為未定義**
- 第 166–172 行、第 692 行。`--cat-color` 由 TSX inline style 定義（`TransactionDialog.tsx:234`、`Home.tsx:409`）。`getGroupCssVar`（`format.ts:51`）動態組出 `--g1`–`--g8`、`--income`，grep 看不到，但它們都在 D1 表內。
- 建議：判定欄加註這兩個例外。

**Z6. 頂欄選單撐到最大寬度時，左側留白可能少於 8px**
- D4 第 236–238 行。原型 `.topbar` 右 padding 是 12px，`max-width: calc(100vw - 16px)` 會讓選單左緣只剩 4px，低於 UI-SPEC 4.3 要求的 8px。只在帳本名稱接近 40 字時發生。
- 建議：改為 `calc(100vw - 20px)`，或註明這是可接受的邊界情況。

### 已查證、不列為問題
- D5：沿用現有的第二個查詢、只拿掉 `.eq`，避免 `fetchLedgerMembers` 的 N+1。RLS policy 行號（m2 第 357–360 行）正確。
- D2：第 90–91、112、2338–2350 行的行號正確。新 class 與 `style.css` 沒有同名衝突。`.ledger-mark*` 仍在 `Home.tsx:337` 使用。
- D3：`Settings.tsx` 已有外觀、email、登出。
- D0 分層可以避開 v2 M2 指出的權重問題。
- D10 拆出 `AppRoutes` 是讓 S2 能套 `MemoryRouter` 的最小拆分。
- `virtual:pwa-register/react` 的 alias 是必要的：vitest 不載入 PWA 外掛時無法解析這個虛擬模組。
- S2、S3、S6 的斷言對照 `RequireAuth`、`Login`、`fetchLedgers` 的現行查詢鏈，照寫會通過。

---

## B. egm-inventive-catalyst（Mode: REVIEW）

### 整體判斷
第 3 版消除了第 2 版的主要矛盾，沒有新的假妥協：
- **D0**：每層只定義自己的變數，`var()` 在 `:root` 解析，兩個維度互不覆蓋。
- **D6**：「不強制重載」與「新版要推得出去」的衝突，由「稍後只隱藏到回前景」、「回前景重新提示」、後端 expand → contract 三件事化解。
- **D5**：沿用現有 RLS 與查詢形態，在前端計數；以家庭規模而言沒有代價。
- **D4 兩份切換器**：一個 DOM 節點不能同時放在 `<header>` 與 `<aside>` 兩個 landmark 內，所以兩份是平衡的取捨，不是假妥協。

### Nit

**N-IC1. 「確認所有前端都已更新」沒有寫判定方式**（第 708、719 行）
- 使用者可以一直按「稍後」，contract 這一步因此永遠不敢做，或者憑感覺做。
- 建議：寫明「確認方式：擁有者逐台查看設定頁的版本號」（使用者最多 5 人，`SPEC.md:8`）。

**N-IC2. 深色值要寫兩份，沒有防止兩份漂移的手段**（D0 第 107–114 行、§8 第 687 行）
- 第 2 層的兩個選擇器有一個必須放在 `@media` 內，所以深色值實際寫兩份（現行 `tokens.css:67-102` 與 `104-140`）。D1 的 grep 不比對數值；深色截圖只會走到其中一條路徑。
- D0 沒交代 `color-scheme` 屬性放在哪一層。現行在各層設定（`tokens.css:63-68`）；原型在 `:root` 寫死 `color-scheme: light`（`app.html:22`），照抄會讓深色的原生控制項變成淺色。
- 建議：深色截圖「手動深色」與「自動 + 系統深色」各拍一次；D0 寫明 `color-scheme` 屬性的位置。`light-dark()` 因 iOS 17.5 以前不支援，延到 P7。

**N-IC3. 首次換版的「有新版本」提示其實無害**（第 331、718 行）
- 舊 `public/sw.js` 對導覽採 network-first（`sw.js:33-37`），提示出現時畫面上已經是新版，兩個按鈕都安全。
- 建議：只改說法，取消「上線當天告知家人按『更新』」這個動作。不建議自動 `updateServiceWorker`。

**N-IC4. `visibilitychange` 監聽沒有解除，S4 測試之間會互相干擾**（第 310–312、635、642–646 行）
- 監聽器在 `onRegisteredSW` 裡註冊，沒有移除。S4-4 留下的監聽器在 S4-5 仍會觸發。如果 `registration` 替身在模組層共用，S4-5 的「`update` 被呼叫一次」會失敗。
- 建議：`onRegisteredSW` 只把 `registration` 存進 ref；訂閱改由 `useEffect` 負責並在 cleanup 中移除；第 635 行寫明每個測試新建替身。

### 摘要
| # | 範圍 | 嚴重度 | 樣式 |
|---|---|---|---|
| N-IC1 | §10 第 708、719 行 | Nit | Self-Service |
| N-IC2 | D0、§8 第 687 行 | Nit | Self-Service 檢查 |
| N-IC3 | D6 第 331 行、§10 第 718 行 | Nit | Blessing in Disguise |
| N-IC4 | D6 第 310 行、S4 | Nit | Inversion |

## 不重提
第 2 版「不採納／延後」表列的項目，以及五項擁有者裁決，兩位審查者都沒有重提。
