# Stage 9：實作就緒度報告（第 2 版）

- 審查對象：`docs/designs/p1-shell.md` 第 241–438 行（第 5–10 節，DetailedRange）；第 1–240 行作為背景
- Goldfish context：`docs/UI-SPEC.md`、現行程式碼
- 審查者：`egm-implementation-readiness`、`egm-codebase-details`（標準 `implementation-readiness-standard`）、`egm-style`，各自獨立單次執行（uninterrupted 模式）
- 固定前提（擁有者裁決）：RLS 測試移到 R1；點選單外焦點回到按鈕；深淺色沿用 meta 機制

## 結論

**還不能開工。** 有 2 項 Blocker：照計畫字面寫出來，S5 與 S2 一定會失敗，失敗原因是測試設定錯誤，與受測行為無關。另有 8 項 Major，大多是第 1 版 A2、A4 遺留的「交給實作者自己決定」項目：替身形狀、fixture 預設值、依賴套件、查詢範圍與 accessible name。修正都是寫死幾行規格，不涉及設計方向。

S3（登入頁）與 S1-14（離線）已逐項對照現行程式碼，照計畫寫會依預期通過。

---

## 主控台查證

| 說法 | 結果 |
|---|---|
| `Home` 的匯入方式 | `src/App.tsx:7` `import { Home } from './pages/Home'`（具名、eager）；`Home.tsx:82, 630` 同時有具名與 default 匯出 |
| Node 版本 | `.nvmrc` 為 22；Node 22 未加 `--experimental-webstorage` 時沒有 `localStorage` 全域 |
| `Layout` 帳本查詢啟用條件 | `Layout.tsx:318-320` `enabled: Boolean(user?.id)` |
| 帳本按鈕 accessible name | `Layout.tsx:197` 有 `aria-label`，會蓋掉可視文字 |
| `useRegisterSW` 回傳的 `needRefresh` | 為 `[boolean, setter]` tuple（vite-plugin-pwa React 介面） |
| CI | `ci.yml` 只有 lint 與 build；`npm run build` 為 `tsc -b && vite build` |
| 未查證 | CD-4「`updateServiceWorker(reloadPage)` 的參數在新版已不影響行為」：審查者註明是憑記憶判斷，需以安裝版本的型別確認 |

---

## 🔴 Blocker

### IRR2-B1. S5 在 Node 環境執行，但全域 setup 的 `afterEach` 會存取 DOM 與 Storage
- 來源：CD-1
- 位置：第 389 行；D8 第 228 行
- 問題：`afterEach` 呼叫 `localStorage.clear()`、`sessionStorage.clear()`、`document.documentElement.dataset`、`window.history`。S5 標了 `// @vitest-environment node`，Node 22 沒有這些全域物件，每個 S5 測試都會在 afterEach 丟出 ReferenceError，切片 7 的 `npm test` 必定失敗。
- 修正（擇一並寫死）：(a) 刪除 S5 的 node 環境註解，jsdom 下照樣能用 `node:fs`（建議）；(b) setup 的 afterEach 先檢查 `typeof window === 'undefined'`。

### IRR2-B2. S2 的頁面替身只提供 `default`，`Home` 是具名匯入
- 來源：CD-2、IR-5、主控台查證；同 Stage 6 C16、C17
- 位置：第 344、347 行
- 問題：`AppRoutes` 若沿用 `import { Home }`，`vi.mock` 只給 `default` 時 Vitest 會報「No "Home" export is defined on the mock」，S2 全部失敗。替身清單以「等」結尾，`Login`、`NotFound`、`Transactions` 等是否替換沒有決定。`<AppRoutes /><LocationProbe />` 是兩個相鄰 JSX 元素，照字面寫會編譯失敗（第 360 行同）。
- 修正：列出完整清單（Home、Transactions、Month、Budgets、Charts、Settings、Categories、LedgersSettings、WhitelistSettings、RecurringSettings、Login、NotFound）；替身同時匯出具名與 default；寫明 `AppRoutes` 對 `Home` 維持具名同步匯入；範例改為 `<>…</>`。

---

## 🟡 Major

### IRR2-M1. 全域 supabase 替身的形狀與覆寫方式沒有定義
- 來源：IR-2、CD-5；Stage 6 C2（Stage 8 判定為實作細節，本階段確認 S3、S6 寫不出來，改為採納）
- 位置：第 229、302、361、398–402 行
- 問題：只有 `vi.fn` 才能用 `vi.mocked(...).mockImplementation` 覆寫；鏈式 builder（`from().select().order().order()`，D5 後 `ledger_members` 只到 `select()`）怎麼回傳可 await 的結果是設計決定。`AuthProvider.tsx` 還用到 `getSession`、`onAuthStateChange`、`signOut`。
- 修正：D8 寫死 factory（`rpc`、`from`、`auth.signInWithOAuth`、`auth.getSession`、`auth.onAuthStateChange`、`auth.signOut` 各為 `vi.fn(fail)`）；fixtures 加 `mockQuery(result)` helper（`select`、`order`、`eq` 回傳自己並實作 `then`）；S6 依表名分派。

### IRR2-M2. `makeAuth` 預設值與 `QueryClient` 生命週期沒有定義
- 來源：IR-3、CD-9
- 位置：第 231–233、308、345、355、360 行
- 問題：`Layout` 靠 `user?.id` 啟用帳本查詢；若 `makeAuth()` 預設未登入，S1-4 到 S1-14 都會停在載入中。S2-5 只寫「沒有 session」，`user` 是否一起設為 null 沒說（正式行為 `user = session?.user`，`AuthProvider.tsx:128`）。`QueryClient` 若跨測試共用，S1-10、S1-11、S1-13 會拿到舊快取。
- 修正：預設已登入（`session` 以 `as Session` 建立、`user` 由 `session?.user ?? null` 推導）；`renderWithProviders` 每次 `new QueryClient({ defaultOptions: { queries: { retry: false } } })`；S1 寫明路由結構 `<Routes><Route element={<Layout/>}><Route path="*" element={<OutletProbe/>}/></Route></Routes>`，`useLedger` 由 `src/components/ledgerContext.ts` 匯入。

### IRR2-M3. S1 的頂欄、側欄查詢範圍與帳本按鈕的 accessible name 沒有寫死
- 來源：IR-4、CD-7、SY9-3；Stage 6 C3、Stage 7 CR2-N7、Stage 8 採納
- 位置：第 312、320、328、331、338 行；D4
- 問題：jsdom 不套用 CSS，兩份切換器同時存在，查詢範圍不明會碰到 multiple elements。現行按鈕 `aria-label`（`Layout.tsx:197`）會蓋掉文字，若照抄，`getByRole('button', { name: '個人帳本' })` 會失敗。現行「無帳本時 disabled、顯示『載入中...』」（`Layout.tsx:196, 209`）是否保留也沒交代。
- 修正：頂欄為 `<header>`（`getByRole('banner')`），側欄為 `<aside aria-label="側欄">`（`getByRole('complementary', { name: '側欄' })`）；按鈕不設 `aria-label`，以可視文字為名稱；D3 註明載入中狀態保留或移除。用語統一為「側欄導覽」「底部導覽」（第 414 行「分頁列」一併改）。

### IRR2-M4. `UpdatePrompt` 與 S4 把 `needRefresh` 當布林值，「稍後」的實作未定
- 來源：IR-6、CD-4、CD-13、IR-15；與 Stage 8 PWA 裁決 (a) 合併
- 位置：第 190–193、249、377–385 行
- 問題：`needRefresh` 是 tuple。若「稍後」呼叫被 mock 的 setter，toast 不會消失，S4-4 失敗。stub 檔 `src/test/stubs/pwa-register-react.ts` 的內容未寫。`registration` 可能是 undefined；`visibilitychange` 的觸發方式未寫，依賴 jsdom 預設值。
- 修正：元件內 `const [dismissed, setDismissed] = useState(false)`，顯示條件 `needRefresh[0] && !dismissed`；回前景時依 Stage 8 (a) 由 `registration.waiting` 重設 `dismissed`；stub 匯出型別相符的 `useRegisterSW`；S4 mock 回傳 tuple；S4-5 先 `Object.defineProperty(document, 'visibilityState', …)` 再派送事件，`registration` 為 `{ update: vi.fn(), waiting: … }`。

### IRR2-M5. `pwaOptions` 的型別與 manifest `icons` 陣列沒有寫死，S5 無法通過 typecheck 或判定
- 來源：IR-7、IR-8、CD-8、SY9-16；Stage 6 C15
- 位置：第 173、182、389–395 行
- 問題：`tsconfig.node.json` strict 且將納入 `tests`。若標成 `Partial<VitePWAOptions>`，`workbox` 為 optional、`manifest` 可為 `false`，S5 直接存取會編譯失敗。icons 的 `src` 寫法、`sizes`、`type`、apple-touch-icon 是否列入都沒寫，S5-2 的「512×512 PNG」比對欄位還是實際尺寸不明。
- 修正：`export const pwaOptions = { … } satisfies Partial<VitePWAOptions>`；D6 寫出完整 icons 陣列（三項，apple-touch-icon 只由 `index.html` 引用）；S5-2 以 `path.join('public', src.replace(/^\//, ''))` 檢查存在，並比對 `sizes`、`type`、`purpose`。

### IRR2-M6. `App.tsx` 與 `AppRoutes.tsx` 的分工沒有寫明
- 來源：CD-3
- 位置：第 35、244、264、344 行
- 問題：頂層 `<Suspense>`（`App.tsx:41`）、`LoadingFallback`（`App.tsx:30-34`，`Layout.tsx:11` 另有一份）、`queryClient` 設定、`BrowserRouter` 各歸誰沒說。若 Suspense 留在 `App.tsx`，S2 直接渲染 `<AppRoutes />` 時 `/login`、`NotFound` 等 Layout 外的 lazy 路由沒有 Suspense 邊界。
- 修正：`AppRoutes.tsx` 含 `<Suspense fallback={<LoadingFallback/>}><Routes>…</Routes></Suspense>`；`App.tsx` 保留 `QueryClientProvider`（現行設定）、`AuthProvider`、`BrowserRouter`。

### IRR2-M7. 新增的 devDependencies 沒有逐一列出
- 來源：IR-1、CD-6
- 位置：第 51、274 行；切片 0
- 問題：「Vitest、jsdom、Testing Library」沒有套件名與版本範圍；`@testing-library/react` v16 需要 peer `@testing-library/dom`；S1-7、S1-9 的鍵盤測試用 `userEvent` 還是 `fireEvent` 未定。
- 修正：切片 0 列出 `vitest`（相容 Vite 6）、`jsdom`、`@testing-library/react`、`@testing-library/dom`、`@testing-library/jest-dom`、`@testing-library/user-event`、`vite-plugin-pwa@^1` 的版本範圍（以實際查證為準）；規定互動測試一律 `userEvent.setup()`。

### IRR2-M8. 數個測試斷言與驗收判定無法明確判斷通過或失敗
- 來源：SY9-4、SY9-6、SY9-7、SY9-8、SY9-9、SY9-2、ZO8-1
- 位置：第 289、308、332、339、340、369、407、413、416 行
- 問題：
  - `OutletProbe` 的輸出格式未定義，第 332、340 行無法寫成斷言。
  - S3-2 是條件式斷言；現行實作只有 `redirectTo`（`Login.tsx:80-85`），直接用 `toHaveBeenCalledWith` 即可。
  - S1-13 沒說是哪本帳、檢查哪個元素。
  - S6-3 在新舊實作下都會通過（`api.ts:54-57` 本來就不含成員列）。
  - 第 413 行「一致」沒有記錄差異的方式；第 416 行判定寫「通過」是循環定義，且版本號不會自動遞增（`package.json` 0.1.0），無法判斷是否換版。
  - 切片 1「以截圖驗證」沒有對應的截圖項目。
- 修正：`OutletProbe` 輸出 `<output data-testid="outlet-probe">{name}|{String(isOffline)}</output>`；S3-2 改 `toHaveBeenCalledWith`；S1-13 指定把家庭帳本的 `member_count` 設為 null，檢查該選項說明文字完全等於「共用」；S6-3 改為比對 `Object.keys` 或刪除；第 413 行改為「完成報告逐項列出差異，每項修正或由擁有者接受」；第 416 行改為「兩次部署之間遞增 `package.json` version，按『更新』後設定頁版本號為第二次的版本」；切片 1 只寫 grep 驗證。

---

## 🟢 Nit

| # | 來源 | 位置 | 問題 | 修正 |
|---|---|---|---|---|
| IRR2-N1 | IR-10、CD-10、SY9-1；Stage 5 F5、Stage 6 C1 | 第 288 行 | 「第一個紅燈」卻應通過；切片 0 時 `Ledger` 尚無 `member_count`，mock 帶這個欄位會被多餘屬性檢查擋下 | 改稱煙霧測試；切片 0 的 fixture 不帶 `member_count`，切片 3 再補 |
| IRR2-N2 | IR-9、Stage 6 C13 | 第 245、290 行 | `Icon` 的 props、名稱鍵、路徑來源未定；「由 S1、S3 間接涵蓋」不成立 | 寫明 `name: IconName`、`size`、一律 `aria-hidden`，鍵名取自原型 `ICON` 物件並對應 UI-SPEC 2.5；涵蓋改為「由截圖涵蓋」 |
| IRR2-N3 | IR-13 | 第 292–293 行 | 切片 4 導覽已連 `/month`，路由到切片 5 才建立 | 註明過渡狀態可接受，或把 `/month` 路由移到切片 4 |
| IRR2-N4 | IR-14 | 第 419 行；D7 | grep 與 PNG 產生指令未寫成可執行形式 | 寫出確切指令，說明是否檢查 TSX inline style |
| IRR2-N5 | CD-12 | D5 第 165 行；第 267 行 | `member_count` 必填或 optional 未寫 | 寫明 `member_count?: number \| null` 或必填 |
| IRR2-N6 | CD-14 | 第 239、251、275 行 | 圖示路徑省略前綴；CI job 名稱「Lint & Build」；fixtures 會觸發 `react-refresh/only-export-components` 警告 | 補完整路徑；改 job 名；註明接受警告或加 disable 註解 |
| IRR2-N7 | CD-15 | 2.1 第 3 項 | 現行側欄顯示登入者 email（`Layout.tsx:424-427`），去留未交代 | 寫明一併移除，或保留位置 |
| IRR2-N8 | CD-16 | D6 第 180 行；D3 | manifest `lang: 'zh-Hant-TW'` 與 `index.html:2` `zh-Hant` 不一致；未指名重用 `LedgerOutletContext` | 統一 lang；Outlet context 以 `satisfies LedgerOutletContext` 約束 |
| IRR2-N9 | SY9-10 至 SY9-21 | 第 319–436 行 | 案例 3 未限定兩個導覽區；「載入完成後」無可觀察條件；事件觸發方式；S2-5 未說明覆寫 session；「toast」用語；PWA 無重新整理按鈕；200 KB 單位；第 427 行縮排與重複；第 436 行「最新版」與 `^1` 不一致；「P1 完成報告」路徑；「seam」未定義 | 依 style 審查改寫建議逐項修正 |

---

## 未採納

| 建議 | 來源 | 理由 |
|---|---|---|
| `updateServiceWorker(true)` 的參數不影響重載 | CD-4 後半 | 審查者自述憑記憶，未查證；不影響 S4-3 斷言 |
| 寫出 Chromium 截圖的確切命令列 | IR-14 後半 | 一次性資產，產生方式記在 commit message 已足夠；保留為 Nit |

## 審查執行紀錄
- 三位審查者皆成功執行，無 `Failed Reviewers`。
