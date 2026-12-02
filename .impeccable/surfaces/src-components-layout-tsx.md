---
version: 1
slug: "src-components-layout-tsx"
primary_target: "src/components/Layout.tsx"
related_targets: ["src/pages/Home.tsx","src/App.tsx","src/pages/Transactions.tsx","src/pages/Charts.tsx","src/pages/Budgets.tsx","src/pages/Settings.tsx","src/pages/Categories.tsx","src/pages/Login.tsx"]
---

# Whole app redesign: shell, 記帳, 明細, 本月, 設定, 登入 (mobile + desktop)

Mode: operate. Scope: every route. Replaces the Drafting Grid world. Preview first as static HTML in `artifacts/` (no `src/` changes until the owner approves the preview).

Audience and job: family adults (≤5). Phone at the counter: amount → category → save without scrolling. Later: read where the month's money went and whether budgets hold.

Decisions from the grilling rounds (2026-12-01):
- Visual + UX redesign together; pain points: feels cold/engineering-tool, charts and budgets show no clear point.
- Phone 記帳: amount fixed on top, category grid scrolls in the middle, keypad + save pinned at the bottom; date and note collapse into one compact row; zero scroll to save.
- Navigation: 4 tabs 記帳 / 明細 / 本月 / 設定. 圖表 and 預算 merge into 本月 (budget remaining and overruns first, then distribution, then week/month/year trend). Budget editing moves to 設定 → 預算.
- After save: toast 「已記入〈帳本〉：分類 金額」 with 復原 (~5 s); phone 記帳 shows a persistent 本月剩餘 line.
- 明細: grouped by day with daily subtotal, month switcher, category filter, note search, tap row → edit sheet (edit/delete).
- Group colours stay user-chosen; only the swatch set is retuned for both themes.
- Preview covers 記帳, 明細, 本月, 設定, 分類管理, 登入 at phone + desktop, light + dark, labelled demo data.

## Direction contract

THESIS: Each ledger is a transit line and each transaction a stop on it; the app reads like a metro wayfinding system (charcoal sign panels, thick line-colour bands, station dots) and refuses the category default of white soft-shadowed rounded cards with a green CTA.

OWN-WORLD: Charcoal sign-panel shell (#23272D / #0B0D10) over a cool grey ground (#EEF1F4 / #121519) and white work surfaces (#FFFFFF / #1B1F24). The active ledger owns one line colour, personal line blue (#0070BD / #3D9BE0) and family line amber (#E8A317 / #F2B53A), used only for the ledger band, the route line, the save action and current-ledger marks. Income green #00805A, overrun red #D6001C. CJK system sans at 400/500/700, tabular numerals, 6px corners, no shadows except the bottom sheet, no pills.

STORY: The visitor sees which line (ledger) they are on from the band under the shell, keys an amount, taps a category, and presses 「記入 個人帳本」; the toast confirms the line and offers 復原. In 明細 the month runs down one route line with each day as a station; 本月 shows the budget as a route with a 今天 pace marker.

FIRST VIEWPORT: Phone: 52px charcoal top bar (wordmark, ledger switcher with line swatch), 6px ledger band, 本月剩餘 row, 支出/收入 segment + large right-aligned amount, scrolling category grid, date/note row, 4×4 keypad, full-width ledger-colour save button, 4-tab bottom bar. Desktop ≥1024: 232px charcoal rail with a 6px ledger band on its right edge; workspace grid 400px entry panel + overview (本月 budget route, recent transactions on the route line).

FORM: 台北捷運指標系統 (metro wayfinding), IMPECCABLE'S PICK, position 1 on the ordered list (roll assigned position 5, owner chose the pick), seed:7f170f11347b87ab. Raised by: fixed neutral steps only (exposure record), one colour reserved for the current ledger (orienteering), reflow by whole grid modules (Crouwel), phone entry as one complete state (vertical feed).

SIGNATURE: Switching ledger recolours the band, the route line and the save button together over 200ms; a saved transaction appears as a new stop sliding onto the route line (clip-path reveal, 220ms ease-out, off under prefers-reduced-motion).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Constraints

- No cream/off-white, italic accent words, 01/02/03 labels, monospace labels, pill buttons, eyebrow kickers.
- Light/dark follow system; the existing 外觀 setting (自動/淺色/深色) stays.
- Plain CSS, no UI library, initial JS < 200 KB gzip.
