---
name: 個人記帳
description: A family bookkeeping app built on a Taipei Metro wayfinding system — each ledger is a transit line, each transaction is a station.
colors:
  shell: "#23272D"
  shell-2: "#30363E"
  shell-ink: "#FFFFFF"
  shell-muted: "#B3BBC5"
  ground: "#EEF1F4"
  surface: "#FFFFFF"
  sunk: "#F4F6F8"
  ink: "#1A1E23"
  ink-2: "#4A535E"
  ink-3: "#66707B"
  rule: "#D8DEE4"
  rule-2: "#B4BDC6"
  over: "#D6001C"
  over-tint: "#FCE8EA"
  income: "#00805A"
  income-ink: "#FFFFFF"
  personal: "#0070BD"
  personal-ink: "#FFFFFF"
  personal-tint: "#E3EFF8"
  family: "#E8A317"
  family-ink: "#1A1E23"
  family-tint: "#FBF1DC"
  g1: "#0B6FB8"
  g2: "#D98200"
  g3: "#008659"
  g4: "#7A4FB0"
  g5: "#C2307A"
  g6: "#6E8B1F"
  g7: "#0C8C99"
  g8: "#A0662A"
typography:
  amount:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "40px"
    fontWeight: 700
    lineHeight: 1.1
    fontFeature: "tnum"
  big-remain:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: 1.15
    fontFeature: "tnum"
  page-title:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    letterSpacing: "0.02em"
  wordmark:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    letterSpacing: "0.04em"
  stop-date:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    fontFeature: "tnum"
  body:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  note:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
  meta:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.3
---

# 個人記帳 — Design System (Metro Wayfinding)

## 1. Visual Direction
- **Concept**: Taipei Metro wayfinding system (`捷運指標系統`). Every ledger is a transit line; every transaction is a station along that line.
- **Mode**: Operate (mobile-first bookkeeping tool with an independent 2-column desktop layout).
- **Signature Moves**:
  1. Switching ledgers updates the 6px ledger color band (top bar on mobile, rail edge on desktop), the vertical route line, and the primary save/action button together in 200ms (`--personal` blue `#0070BD` / `--family` amber `#E8A317`).
  2. Newly saved transactions reveal left-to-right along the route via a 220ms `clip-path` animation.
- **Hard Guardrails**:
  - No cream/beige backgrounds, no italic display headings, no `01/02/03` index labels, no monospace labels, no pill-shaped buttons, no eyebrow/kicker text, no single-side card accent bars.
  - No box-shadows except on bottom sheets / dialogs, floating menus, and toasts.

## 2. Token Architecture (`src/styles/tokens.css`)
Tokens are split into three non-overlapping layers:
1. **Light base (`:root`)**: Neutrals (`--shell`, `--ground`, `--surface`, `--sunk`, `--ink*`, `--rule*`), state colors (`--over`, `--over-tint`, `--income`, `--income-ink`), raw ledger colors (`--personal*`, `--family*`), group colors (`--g1`–`--g8`), and derived `--line*`.
2. **Dark mode**: Both manual (`meta[name="color-scheme"][content="dark"]`) and system (`prefers-color-scheme: dark`) branches override all light-base colors with WCAG AA dark equivalents (`--ground: #121519`, `--surface: #1B1F24`, `--ink: #E8ECF0`, `--income-ink: #0B0D10`).
3. **Active ledger (`:root[data-ledger="shared"]`)**: Repoints `--line`, `--line-ink`, and `--line-tint` to `--family*`. `--line` is strictly reserved for active ledger identity (color band, route line, primary CTA, active tab indicator, focus outline, trend line, text selection).

## 3. Typography & Numbers
- System Traditional Chinese font stack only (`PingFang TC`, `Noto Sans TC`, `Microsoft JhengHei`, `system-ui`, `sans-serif`); zero web fonts loaded.
- Allowed weights: `400`, `500`, `700`.
- All amounts and dates use `.num` (`font-variant-numeric: tabular-nums`).
- Amounts are formatted as comma-separated integers without `元`; prefix `NT$` when emphasizing currency.

## 4. Layout & Navigation (`src/styles/shell.css`)
- **Mobile (< 1024px)**: Charcoal top bar (52px + `safe-area-inset-top`) with wordmark and ledger switcher → 6px ledger color band → scrollable main → 4-tab bottom bar (記帳, 明細, 本月, 設定).
- **Desktop (≥ 1024px)**: Fixed 232px charcoal rail → 6px vertical ledger color band → main workspace (記帳 uses a 400px sticky entry column + overview column; other pages use `.page` up to 980px).

## 5. Core Surfaces
- **Entry (`/` — `src/styles/entry.css`)**: Single-screen mobile layout with remaining budget row, 40px amount output + expression line, scrollable 4-column category grid, date/note bar, built-in 4×4 numeric keypad (present on both mobile and desktop), and full-width primary save button.
- **Transactions (`/transactions` — `src/styles/transactions.css`, `panels.css`)**: Month switcher (`MonthBar`), 3-column totals panel, category/search filters, and vertical metro `RouteList` with day stops and `TransactionSheet` (`<dialog>`) editing.
- **Month (`/month` — `src/styles/month.css`, `panels.css`)**: Unified `BudgetPanel` (progress bar + today's pace marker + over-budget rows), stacked group expense distribution bar + legend, and responsive SVG `TrendChart` (週／月／年).
- **Settings (`/settings*` — `src/styles/settings.css`)**: Three grouped panels on Settings home; consistent subpage frame (back button + title + single segmented `.panel` + bottom `.add-row`) for Categories, Budgets, Recurring, Ledgers, and Whitelist.

## 6. Accessibility & Motion
- All interactive controls support keyboard navigation and visible `:focus-visible` outlines (`--line` on surfaces, `--shell-ink` on dark shell).
- Selected category chips and over-budget tags use `--income-ink` (`#FFFFFF` light / `#0B0D10` dark) to maintain WCAG AA contrast in both themes.
- All transitions and keyframe animations respect `@media (prefers-reduced-motion: reduce)`.
- Authoritative specification: [docs/UI-SPEC.md](docs/UI-SPEC.md).
