# Stage 6 理解度測試報告：`docs/designs/p1-shell.md`（第 3 版）

- 審查者：egm-comprehension（只讀目標文件，不讀 repo 其他檔案；不套用文件標準）
- FeatureRange：第 1–450 行（§1–§4）；DetailedRange：第 451–721 行（§5–§10）
- 日期：2026-12-02

## FeatureRange（第 1–450 行，第 1–4 節）的轉述

P1 只換 App 的外殼，頁面內容維持舊版面，留到 P2–P5 逐頁換掉。外殼包括：
- 導覽改成 4 個目的地：記帳、明細、本月、設定。
- 每一頁都看得出目前在哪本帳上。
- 換新登入頁。
- 改用 `vite-plugin-pwa`，做「預快取加上『有新版本』提示」，取代舊的手寫 service worker。

設計 token 分三層：
- 淺色基底 `:root`。
- 依 `meta[name="color-scheme"]` 判斷的深色分支，只改原始色和中性色。
- 依 `data-ledger="shared"` 判斷的帳本分支，只把 `--line*` 改指到共用帳本色。

各層變數不重疊，所以不受選擇器權重影響。舊頁面暫時靠一張別名對照表繼續用舊變數，群組色的鍵依舊色相重新排序。

`Layout` 保留六個欄位的 outlet context、離線橫幅、週期性項目補跑和 `active-ledger-id` 的讀寫。外觀改用原型的 class，新規則放在 `shell.css`，`style.css` 裡的舊外殼規則刪掉。DOM 裡同時有頂欄、側欄兩份帳本切換器。選單是 `menu`／`menuitemradio`，焦點規則是開啟時移到目前帳本，Esc、選定、點選單外都會把焦點拉回按鈕。

`fetchLedgers` 拿掉成員查詢的 `user_id` 過濾，改在前端算 `my_role` 和 `member_count`。`UpdatePrompt` 用 `dismissed` state 搭配 `visibilitychange`：每次 App 回到前景時，如果有等待中的 SW 就重新顯示提示，否則呼叫 `registration.update()`。

測試基礎設施：
- 用 Vitest＋jsdom，並全域 mock `src/lib/supabase`，任何連線都會丟錯。
- `vitest.config.ts` 是獨立檔案。
- PWA 虛擬模組以 alias 指到 stub。

路由改由新的 `AppRoutes` 負責：Home 維持同步匯入，其餘 11 頁用 lazy 載入；`/charts` 和 `/budgets` 導向 `/month`。

## DetailedRange（第 451–721 行，第 5–10 節）的轉述

第 5 節列出要新增、修改、刪除的檔案。第 6 節把工作切成 0–8 共 9 個切片，每個切片結束時 lint、typecheck、test 都要通過：
- 切片 0 是測試基礎設施，用 S1-12 版本號當煙霧測試，證明基礎設施可用。
- 切片 8 修正 UI-SPEC，並寫 P1 完成報告。

第 7 節定義 S1–S6 的測試方式：
- S1 在 `Routes` 裡包 `Layout`，以 `OutletProbe` 觀察 outlet context，並 mock `lib/api`。
- S2 把 12 個頁面換成替身，測導向。
- S3 用 `pushState` 設定網址後測 Login。
- S4 從 mock 取出 `onRegisteredSW`，模擬回到前景。
- S5 直接匯入 `pwaOptions` 檢查設定與圖示檔。
- S6 依表名分派 `supabase.from`，驗證成員數、角色與回傳的欄位集合。

第 8 節列出非單元測試的驗證：截圖、實機登入、PWA 換版、初始 JS 大小小於 200 KB、grep。第 9 節區分「程式完成」與「P1 關閉」。第 10 節規定後端採 expand → contract，先部署 migration 再部署前端，並列出風險。

## 審查結果

### Major

**M-a：兩份帳本切換器的狀態與 id 沒有規定，S1-5、S1-7 到 S1-9 可能失敗**
- 位置：第 219、223 行（D4）；第 552、556 行（S1-5、S1-6）。
- D4 規定 DOM 中同時有兩份切換器，但沒說開關 state 是否共用，也沒說 `aria-controls` 指向的 id 怎麼保持唯一（例如 `useId`）。
- 如果開關 state 放在 `Layout` 共用，點頂欄按鈕會同時渲染兩個 `role="menu"`。jsdom 不套用 CSS，S1-5 的 `getByRole('menu', …)` 會找到多個元素而丟錯。
- 建議：每份切換器各自持有開關 state 與獨立 id，同一時間最多只有一個選單在 DOM 中。

**M-b：沒有規定「點選單外」要監聽哪個事件，S1-8 可能失敗**
- 位置：第 245 行（D4）、第 563 行（S1-8）。
- 如果在 `document` 上監聽 `mousedown`／`pointerdown` 再呼叫 `button.focus()`，`userEvent` v14 在 mousedown 之後會執行預設聚焦行為。點到不可聚焦的 `<p>` 時焦點會移到 `body`。
- 只有監聽 `click`，或在 mousedown 時 `preventDefault`，這個測試才會通過。

**M-c：S5-1 的寫法在 typecheck 會失敗**
- 位置：第 267、295 行（`satisfies Partial<VitePWAOptions>`）；第 427 行（`tests` 納入 `tsconfig.node.json`）；第 656 行（S5-1）。
- `satisfies` 保留推論出的窄型別，`pwaOptions.workbox` 只有 `navigateFallback` 和 `cleanupOutdatedCaches` 兩個屬性，存取 `.runtimeCaching` 會得到 TS2339。切片 7 的 `npm run typecheck` 因此會失敗。
- 建議：`expect('runtimeCaching' in pwaOptions.workbox).toBe(false)`，或在測試中轉型。

**M-d：切片 0 的煙霧測試依賴現行 `Layout` 的結構，文件沒有交代**
- 位置：第 498、540、567 行。
- `<aside aria-label="側欄">` 是 D4 描述的新結構，文件沒說現行 `Layout` 已有這個 landmark 與名稱。如果沒有，「在現行 `Layout` 下就應通過」就不成立。

**M-e：切片 3 把 `member_count` 改為必填後，切片 0 的帳本資料要怎麼處理，文件沒有交代**
- 位置：第 254、426、498 行。
- 切片 3 結束時，以 `Ledger` 型別宣告的切片 0 測試資料會 typecheck 失敗。「fixture 的帳本資料」放在哪裡也沒定義：`fixtures.tsx` 沒有帳本 factory。

**M-f：D0 的深色選擇器依賴 `theme.ts` 寫入的 `content` 值，文件沒有列出這些值**
- 位置：第 82–84、108–110 行。
- 建議：列出手動淺色、手動深色、跟隨系統三種模式各自寫入的 `content` 值。

### Nit
- 第 111 行：第 2 層「只重新定義原始色與中性色」，群組色與狀態色的深色值是否也在這一層，沒有明說。
- 第 100 行：`--income-ink` 放在「兩本帳各自的原始色」表中，分類不一致。
- 第 139–147 行：`--shell-2`、`--shell-muted`、`--sunk`、`--rule-2`、`--r` 是 UI-SPEC 2.1 的新變數，本文件沒有列出。
- 第 166–172 行：grep 只列出引用到的變數名，比對要靠人工；inline 定義的自訂屬性也不在檢查範圍內。
- 第 176 行：`shell.css` 在 `style.css` 最前面 import，後段同等權重的全域規則可能蓋掉外殼規則。
- 第 197、413、420 行：沒說明 `LedgerOutletContext`、`AuthContextType`、`AuthContext` 是否已經匯出。
- 第 200 行：「週期性項目補跑」的作用沒有說明。
- 第 207–210 行：`ledgerError` 或帳本清單為空時，`data-ledger` 與按鈕要呈現什麼，沒有規定。
- 第 248–250、664 行：沒寫 `fetchLedgers` 為什麼呼叫 rpc；`mockQuery` 只支援 `select`、`eq`、`order`。
- 第 310、628–646 行：`visibilitychange` listener 從不移除，S4 的案例之間會累積。
- 第 336–340 行：D7 兩條色帶的垂直間距，以及「中央」的意思，沒有規定。
- 第 435–438 行：JSX 應寫 `className`；stroke 顏色與 `fill="none"` 沒有明寫。
- 第 444 行：`Suspense` 的 fallback 內容沒有規定。
- 第 486、711 行：後端相容規則寫進 UI-SPEC 的位置，兩處說法不一致。
- 第 494 行：沒說明 `npm run typecheck` 這個 script 已經存在。
- 第 553、568 行：以 `getByRole('menuitemradio', { name: '個人帳本' })` 精確比對時，accessible name 會包含說明文字，比對會失敗。
- 第 625 行（S3-5）：沒說明現行登入後導向用的是 router 還是 `window.location`。
- 第 689 行：`__APP_VERSION__` 在正式 build 時的來源沒有說明。
- 第 708、710 行：「確認所有前端都已更新」「停用 Cloud 寫入」的做法沒有說明（屬 P2–P6）。
- 術語：EGM 沒有定義；P7 的內容沒有說明。
