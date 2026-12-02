# Stage 7 Critic Review 報告：`docs/designs/p1-shell.md`（第 3 版）

- 審查範圍：FeatureRange，第 1–450 行（§1–§4）。第 451–721 行只用於交叉引用。
- Goldfish context：`docs/UI-SPEC.md`、`docs/SPEC.md`、`artifacts/app.html`、現行程式碼（HEAD = `8fd286b`）、第 2 版整合報告
- 審查者（模式：uninterrupted，直接平行派送）：
  - egm-design（標準 `feature-spec-standard`）
  - egm-structural（標準 `feature-spec-standard`）
  - egm-style
- 三位審查者都完成了審查，沒有 `Failed Reviewers`。
- 日期：2026-12-02

## 結論

**需修訂：1 項 Blocker、3 項 Major、29 項 Nit。** 第 2 版中實質內容在 §1–§4 的行動項，大多已經解決（見下方追蹤表）。剩下的問題集中在四處：
1. `pwaOptions` 的 `satisfies` 型別（Blocker）。
2. D0 第 2 層的範圍寫窄了，也沒有交代 `color-scheme`。
3. 殼層 focus 外框寫成二選一，沒有定案。
4. 選單色條沒有寫顏色。

嚴重度依本次規則判定：只有「實作者必須猜」或「列出的測試照寫會失敗」的問題，才列為 Blocker 或 Major。

### 主控台查證

以下主張已由主控台逐一核對，不只依審查者的說法：
- **C7-1**：
  - `tsconfig.node.json` 現行的 include 只有 `vite.config.ts`，計畫第 427 行要加入 `tests`。
  - `package.json` 中 `build` 是 `tsc -b && vite build`，`typecheck` 是 `tsc -b --noEmit`。
  - 計畫第 291–295 行用 `satisfies`；S5-1（第 656 行）存取 `pwaOptions.workbox.runtimeCaching`。
- **C7-2**：
  - 計畫第 111 行寫「只重新定義第 1 層的原始色與中性色」。
  - 現行 `tokens.css:3,60,63-65,68` 有 `color-scheme` 與 `accent-color` 的宣告。
- **C7-3**：現行 `style.css:90-93` 是 `.side-rail :focus-visible, .top-bar :focus-visible { outline-color: var(--shell-ink) }`。計畫第 185 行寫「一併刪除或改寫」。
- **C7-4**：
  - 原型 `app.html:433` 的選單色條是 `style="background:var(--${k})"`，k 為 `personal` 或 `family`。
  - 計畫 D3 把 kind 改為 `shared`。
  - D4 第 230 行只寫了「22×8px 路線色條」，沒有寫顏色。
- **C7-N1**：`LedgersSettings.tsx:204-219` 在加入或移除成員後，只 invalidate `['ledger_members', ledger.id]`。

---

## 第 2 版行動項追蹤（實質內容在 §1–§4 的部分）

| 項目 | 狀態 | 第 3 版依據 | 殘留 |
|---|---|---|---|
| B1 S5 環境 | ✅ 已解決 | 第 364 行，全部測試都用 jsdom | — |
| B2 `Home` 具名匯入 | ✅ 已解決 | 第 446 行 | 替身寫法在 §7（Stage 9 查） |
| M1 深色 on-accent | ✅ 已解決 | 第 112、134–135 行；擁有者裁決 5 | 對比已驗算：5.18:1、7.13:1、8.7:1 |
| M2 選擇器分層 | 🟠 機制解決，措辭有誤 | 第 80–123 行 | 第 2 層範圍寫窄（C7-2） |
| M3 「稍後」範圍 | ✅ 已解決（§1–§4 部分） | 第 28、74、260–264、306–313 行 | 後端規則在 §10（Stage 9 查） |
| M4 supabase 替身 | ✅ 已解決 | 第 384–404、422 行 | — |
| M5 landmark 與名稱 | ✅ 已解決 | 第 214–223、205 行 | — |
| M6 `needRefresh` tuple | ✅ 已解決 | 第 303–309、370–380 行 | — |
| M7 `pwaOptions` 型別 | 🟠 部分解決 | 第 267、271–295 行 | `satisfies` 讓 S5-1 在 typecheck 時失敗（C7-1） |
| M8 分工與依賴 | ✅ 已解決 | 第 349–359、412–423、443–449 行 | — |
| M9 切片 1 只寫 grep | ✅ 已解決 | 第 166–172 行 | grep 會誤報 `--cat-color`（C7-N6） |
| N2 Icon | ✅ 已解決 | 第 432–441 行 | 22 個鍵與 `app.html:328-350` 一致；`size` 會被 CSS 蓋掉（C7-N9） |
| N3 D2 清單 | ✅ 已解決 | 第 9、177–185 行 | 行號查證正確 |
| N4 選單寬度 | 🟠 大致解決 | 第 224、236 行 | 左側留白只剩 4px（C7-N4） |
| N5 safe-area | ✅ 已解決（手機） | 第 187–190 行 | iPad 橫向（C7-N5） |
| N6 selection、群組色 | ✅ 已解決 | 第 150–164 行 | `::selection` 的修改位置（C7-N6） |
| N7 契約細節 | ✅ 已解決 | 第 204–205、254 行 | — |
| N8 一致性 | ✅ 已解決 | 第 197、299、429 行 | — |
| N9 用語措辭 | 🟠 大致解決 | 第 307、340、200、449 行 | 「選單色條／路線色條」仍混用；「確保」仍說得太滿（C7-4、C7-N12） |

---

## 🔴 Blocker

### C7-1. `satisfies` 推導出的窄型別讓 S5-1 在 `tsc -b` 下編譯失敗
- 來源：DC-1（design）；與 Stage 6 M-c 相同
- 位置：第 267、291–295 行（決策）× 第 427 行（`tests` 納入 `tsconfig.node.json`）× 第 656 行（S5-1）
- 理由：
  - `satisfies` 保留物件字面量推導出的型別，所以 `pwaOptions.workbox` 只有 `navigateFallback` 與 `cleanupOutdatedCaches` 兩個屬性。
  - S5-1 照寫的 `pwaOptions.workbox.runtimeCaching` 會得到 TS2339。
  - Vitest 不檢查型別，所以測試本身會綠燈，但切片 7 的 `npm run typecheck`（第 494 行）會失敗。`npm run build`（`tsc -b && vite build`）一樣會失敗。
- 最小修正：
  - S5-1 改為 `expect('runtimeCaching' in pwaOptions.workbox).toBe(false)`，並在 D6 註明原因。
  - 不要改成 `const pwaOptions: Partial<VitePWAOptions>`：這樣 `workbox`、`manifest` 會變成可能是 undefined，S5-2 會跟著編譯失敗。

## 🟡 Major

### C7-2. D0 第 2 層的範圍寫窄了，也沒有交代非變數宣告
- 來源：ST-1、SY-2、DC-4（範圍）；ST-2、DC-5（`color-scheme`／`accent-color`）；Stage 5 N-IC2 第二點
- 位置：第 89、107–114 行；連帶第 36、131、136、153–162 行
- 理由：
  - **範圍**：第 111 行寫「只重新定義第 1 層的原始色與中性色」。照字面，狀態色（`--over`、`--over-tint`、`--income`）、`--g1`–`--g8`、`--warn` 在深色模式都沿用淺色值。這和 D1 群組色表的「新深色」欄（第 153–162 行）、第 136 行 `--warn` 的深色要求互相矛盾，實作者必須自己選擇以哪一處為準。
  - **非變數宣告**：§2.1 要求整份重寫，D0 又說每層「只定義自己負責的變數」。現行 `tokens.css` 有三種非變數宣告，計畫沒說是否保留：
    - `:root { color-scheme: light dark; accent-color: var(--accent) }`（`tokens.css:3,60`）
    - 淺色 meta 分支的 `color-scheme: light`（`:63-65`）
    - 深色 meta 分支的 `color-scheme: dark`（`:68`）
  - 拿掉分支宣告的後果：手動選的深淺色和系統相反時，日期輸入、select、捲軸等原生控制項會用錯配色。
- 最小修正：
  - 第 111 行改為「重新定義第 1 層中所有有深色值的變數（中性色、狀態色、群組色、原始色、`--income-ink`、`--warn`），`--line*` 除外」。
  - D0 加一行：「第 1 層保留 `color-scheme: light dark` 與 `accent-color: var(--accent)`；深色分支加 `color-scheme: dark`；另保留淺色 meta 分支，只設定 `color-scheme: light`」。
  - 第 84 行改為「`theme.ts` 與 `index.html` 的 inline script 不改」：D6 會修改 `index.html`，原寫法和它衝突。

### C7-3. 殼層 focus 外框「刪除或改寫」沒有定案，兩條路都會產生無障礙退步
- 來源：DC-2；DC-9 的 forced-colors 部分、SY-14 一併納入
- 位置：第 185、237、241 行
- 理由：
  - **選擇刪除**：殼層改用全域 `:focus-visible { outline: 2px solid var(--accent) }`（`style.css:85-88`）。淺色個人帳本時，`#0070BD` 外框畫在 `#23272D` 上，對比約 2.90:1，低於非文字元素要求的 3:1。現行是白框，所以這是退步。
  - **照新 class 改寫**（`.topbar :focus-visible`）：D4 讓選單掛在頂欄或側欄內的切換器容器下，所以選單項目也會套到白色外框。淺色模式下，白框畫在 `--surface #FFFFFF` 上看不見。D4 又規定開啟選單時焦點移到選項，鍵盤使用者一定會碰到。
  - **forced-colors**：第 2338–2346 行是 forced-colors 下目前分頁的標示，整段刪掉後，新導覽在這個模式下就沒有替代規則。
- 最小修正：
  - D2 寫死：`shell.css` 加 `.topbar :focus-visible, .rail :focus-visible { outline-color: var(--shell-ink) }` 與 `.menu :focus-visible { outline-color: var(--accent) }`。
  - forced-colors 規則改寫到 `.tab[aria-current="page"]` 與側欄導覽連結的 `[aria-current="page"]`。
  - §3 加一列：「focus 外框：UI-SPEC 2.4 為 `--line`；P1 維持 `--accent`」。

### C7-4. 帳本色條的顏色與位置寫錯，也沒寫完
- 來源：SY-1；ST-7 第一點
- 位置：第 76、221–233 行
- 理由：
  - 原型中會隨帳本換色的是帳本按鈕內 18×6px 的 `.sw`（`app.html:83`，`var(--line)`）。D4 的「帳本按鈕」沒有列出這個元素。
  - 選單項目內 22×8px 的色條是固定色（`app.html:433`，`var(--${k})`）。D4 第 230 行沒寫顏色。kind 改為 `shared` 之後，照抄原型會組出未定義的 `var(--shared)`，共用帳本的色條會變成透明。
  - §3 第 76 行說 P1 要驗收「選單色條」換色，但選單色條本來就不會換色。實作者可能為了符合第 76 行，把選單色條改成 `var(--line)`。
- 最小修正：
  - 第 76 行改為「帳本按鈕的路線色條」。
  - D4「帳本按鈕」補：「內容依序為：18×6px 路線色條（`var(--line)`，`aria-hidden`）、帳本名稱、箭頭圖示」。
  - 第 230 行補：「個人帳本用 `var(--personal)`，共用帳本用 `var(--family)`；不以 kind 組變數名」。

---

## 🟢 Nit

| # | 來源 | 位置 | 問題 | 建議 |
|---|---|---|---|---|
| C7-N1 | DC-3 | D5 第 247–256 行；第 5 節 | **功能性**：加入或移除成員後只 invalidate `['ledger_members', id]`（`LedgersSettings.tsx:204-219`），選單上的「N 位成員」要等重新整理才會更新。依本次規則不構成 Major，但屬於 P1 新增的過期資料問題 | `addMemberMut`、`removeMemberMut` 的 onSuccess 加 invalidate `['ledgers']`，並把 `LedgersSettings.tsx` 列入第 5 節；或在 §3 寫明接受 |
| C7-N2 | DC-10、ST-6 | D3 第 195–201 行 | 「原樣保留」漏列三項：skip link 元素（`Layout.tsx:375`）、`<main tabIndex={-1}>`（`:456`）、內層 `Suspense`（`:462`）。`data-ledger` 規則是新增行為，不屬於「保留」 | 三項補進 D3；`data-ledger` 標為新增 |
| C7-N3 | DC-9 | D2 第 185 行 | 刪掉 `style.css:112` 的 reduced-motion 清單後，新的 `.band`、`.sw` 過渡（200ms）沒有 reduced-motion 規則（UI-SPEC 2.4） | `shell.css` 照搬 `app.html:290` 的 reduced-motion 規則 |
| C7-N4 | DC-7、SY-10、ST-3 | §3 第 73 行、第 236 行 | 頂欄右內距 12px，選單 `right: 0` 加上 `max-width: calc(100vw - 16px)`，左緣只剩 4px，低於 UI-SPEC 4.3 要求的 8px。「不影響外觀」不成立 | `calc(100vw - 20px)`；上層規格欄寫 UI-SPEC 4.3 |
| C7-N5 | DC-8 | D2 第 187–190 行 | 寬度 ≥1024px（iPad 橫向 PWA）時頂欄隱藏，側欄與主內容沒有 `safe-area-inset-top` | 側欄加 inset，或在 §2.2 排除 iPad |
| C7-N6 | DC-6、SY-8 | D1 第 150、166–172 行 | grep 會把 inline 定義的 `--cat-color` 判為遺漏；`::selection`（`style.css:26-28`）的修改和 §3「只刪舊外殼規則」衝突 | 註明 `--cat-color` 例外；`::selection` 列為例外 |
| C7-N7 | DC-11 | D2；§2.2 | 舊 fixed 底部導覽留下的 `scroll-padding` 與底部內距（`style.css:8-10,518,527,539`），改成 grid 後會多出約 80px 空白 | 註明為可接受的過渡狀態，或在切片 4 移除 |
| C7-N8 | DC-12 | D6 第 312 行 | 離線時 `registration.update()` 會 reject，造成 unhandled rejection；如果加 `.catch`，S4 替身 `vi.fn()` 要改為回傳 Promise | 寫 `void registration.update().catch(() => {})`，S4 替身同步修改 |
| C7-N9 | DC-13、SY-18 | D9 第 432–438 行 | 原型 `svg.i` 的 CSS 寬高（`app.html:68`）會蓋過 `width={size}`；程式碼區塊標為 `html`，實際是 JSX | 註明 `svg.i` 不設寬高；改用 TSX 寫法並標 `tsx` |
| C7-N10 | DC-14、SY-23、ST-10 | D7 第 336–339 行 | 兩條色帶的垂直位置、間距、左緣 x 都沒寫 | 補數值，或註明依截圖目測 |
| C7-N11 | SY-3 | D4 第 212–238 行 | 「帳本切換器／帳本按鈕／選單／切換器容器」沒有定義，`position: relative` 加在哪個元素上不明 | D4 開頭加用語定義 |
| C7-N12 | SY-4、ST-7 | 第 404 行 | 「確保任何測試都不會打到 Supabase Cloud」說得太滿（延續 N9） | 改為「防止經由 `src/lib/supabase` 的呼叫連線」 |
| C7-N13 | SY-5、ST-7 | 第 75、153–162 行 | 「桃紅、草綠」和「玫瑰紅、橄欖綠」混用；「依舊色相重排」容易斷句錯誤 | 統一用 D1 的名稱 |
| C7-N14 | SY-6 | 第 151 行 | 「只變深淺，不變色相」與 g5、g8 的實際色值不符 | 改為「維持同一色系，明度與彩度會變」 |
| C7-N15 | SY-7 | 第 90–100 行 | 小標「兩本帳各自的原始色」，但表內有 `--income-ink` | 改小標 |
| C7-N16 | SY-9 | 第 198 行 | 只列兩個頁面依賴 outlet 欄位，但全部頁面都透過 `useLedger()` 讀取 | 改寫 |
| C7-N17 | SY-11 | 第 318 行 | 說舊快取刪除「由第 8 節實機驗證涵蓋」，但第 8 節沒有這一項檢查 | 第 8 節補 Cache Storage 檢查，或改寫第 318 行 |
| C7-N18 | SY-12、SY-13 | 第 263、298、310 行 | 措辭：「真正的」、「直接接手」；`undefined` 時是否註冊監聽器不明 | 依 SY-12、SY-13 改寫 |
| C7-N19 | SY-15 | 第 224 行 | 只有 `min-width: 0` 加 `text-overflow` 不會出現省略號 | 補 `overflow: hidden; white-space: nowrap` |
| C7-N20 | SY-16、ST-10 | 第 134–136 行 | 第 135 行沒列對比值；`--warn` 深色值只寫「沿用現行」，切片 1 重寫後就查不到 | 補 4.96:1、8.8:1；寫出 `#F59E0B` |
| C7-N21 | SY-17、ST-10 | 第 255、429 行等 | 檔案引用有時寫完整路徑、有時只寫短檔名；「S1-4」的編號規則沒有定義 | 統一為 repo 相對路徑；定義 Sn-m |
| C7-N22 | SY-19 | 第 444、448 行 | `fallback={...}` 是佔位符 | 寫明沿用 `App.tsx:30-34` 的 fallback |
| C7-N23 | SY-20 | 第 131、139、440 行 | 並列識別字時，空白與頓號混用 | 一律用「、」 |
| C7-N24 | SY-21 | 第 28、64、190 行 | 「推送」容易讓人以為是 Push；「推移」不是常用技術用語 | 依 SY-21 改寫 |
| C7-N25 | SY-22 | 第 205 行 | 「帳本尚未載入時停用」：現行條件是 `ledgers.length === 0`，載入失敗時也會停用 | 改寫條件 |
| C7-N26 | ST-4 | §3 第 72 行 | 「處理」欄看不出 UI-SPEC 12.3 是否要修正 | 寫明「UI-SPEC 12.3 不改」 |
| C7-N27 | ST-5 | §1 | 缺少現況問題陳述（CR2-N8 後半） | 加一句說明現況問題 |
| C7-N28 | ST-8 | 多處 | 列點內的程式碼區塊沒有縮排；第 168 行沒有標語言；H3 後的空行與小節標示不一致 | 統一格式 |
| C7-N29 | ST-9 | §2.1 | 第 5 項（`Month`）沒有標註 D10 | 補「（D10）」 |

## 範圍外附註（轉交 Stage 9）
- 第 486 行的「第 10 節後端相容規則」容易讀成 UI-SPEC 第 10 節（ST X-1；同 Stage 5 Z2）。
- 切片 3 把 `member_count` 改為必填後，S1 的 fixture 要同步更新（ST X-2；同 Stage 5 Z3、Stage 6 M-e）。

## 不重提
- 五項擁有者裁決。
- 第 2 版「不採納／延後」表中的項目，包括：各 D 節的替代方案、EGM 的定義、network-first。
