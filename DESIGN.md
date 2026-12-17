---
name: 個人記帳
description: A family bookkeeping app built on an airy Strata Instrument Card system — crisp white floating cards, segmented pill navigation, status dots, and clean tabular readouts.
colors:
  shell: "#FFFFFF"
  shell-2: "#F1F3F7"
  shell-ink: "#111827"
  shell-muted: "#64748B"
  ground: "#F6F7FA"
  surface: "#FFFFFF"
  sunk: "#F1F3F7"
  ink: "#0F172A"
  ink-2: "#475569"
  ink-3: "#64748B"
  rule: "#E6E9EF"
  rule-2: "#CFD6E0"
  over: "#DC2626"
  over-tint: "#FEF2F2"
  income: "#059669"
  income-tint: "#ECFDF5"
  income-ink: "#FFFFFF"
  personal: "#0284C7"
  personal-ink: "#FFFFFF"
  personal-tint: "#EFF6FF"
  family: "#D97706"
  family-ink: "#FFFFFF"
  family-tint: "#FFFBEB"
  g1: "#0284C7"
  g2: "#D97706"
  g3: "#059669"
  g4: "#7C3AED"
  g5: "#DB2777"
  g6: "#65A30D"
  g7: "#0891B2"
  g8: "#B45309"
typography:
  amount:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "38px"
    fontWeight: 800
    lineHeight: 1.1
    fontFeature: "tnum"
  big-remain:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "36px"
    fontWeight: 800
    lineHeight: 1.1
    fontFeature: "tnum"
  page-title:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    letterSpacing: "-0.02em"
  wordmark:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 800
    letterSpacing: "-0.02em"
  body:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  meta:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.3
---

# 個人記帳 — Design System (Strata Instrument Card)

## 1. Visual Direction
- **Concept**: Airy telemetry / instrument cards inspired by Strata — cool alabaster canvas (`#F6F7FA` light / `#0D1015` dark), crisp elevated white cards (`18px` radius, hairline border, soft ambient shadow), segmented pill navigation in a clean horizontal topbar, and color-coded status dots.
- **Mode**: Operate (mobile-first zero-scroll entry + centered 2-column desktop workspace).
- **Ledger Identity**: Personal ledger uses crisp sky blue (`#0284C7` / `#38BDF8` dark); shared family ledger uses warm amber (`#D97706` / `#FBBF24` dark). Switching ledgers updates the status pill dot, active tab accents, primary CTA, timeline indicators, and trend chart smoothly.

## 2. Token Architecture (`src/styles/tokens.css`)
Tokens are split into three non-overlapping layers:
1. **Light base (`:root`)**: Cool alabaster ground, pure white surfaces, hairline borders, soft ambient shadows (`--card-shadow`, `--pill-shadow`, `--menu-shadow`), semantic telemetry states, and category group hues.
2. **Dark mode**: Both manual (`meta[name="color-scheme"][content="dark"]`) and system (`prefers-color-scheme: dark`) branches redefine all base tokens with WCAG AA dark equivalents (`--ground: #0D1015`, `--surface: #161A22`, `--ink: #F1F5F9`). Users can toggle light/dark instantly from the top-right moon/sun button on both the app topbar and `/login`, or configure Auto/Light/Dark in Settings.
3. **Active ledger (`:root[data-ledger="shared"]`)**: Repoints `--line`, `--line-ink`, and `--line-tint` to `--family*`.

## 3. Layout & Navigation (`src/styles/shell.css`)
- **Desktop (≥ 1024px)**: Full-width white topbar (`64px`) with bold wordmark + segmented pill navigation (`記帳 / 明細 / 本月 / 設定`) on the left, and ledger status pill + quick theme toggle + version on the right. Content centers cleanly (`1200px` max on Entry, `960px` max on Transactions/Month/Settings).
- **Mobile (< 1024px)**: Clean topbar with wordmark, ledger pill, and theme toggle; 4-tab bottom bar with tinted pill active state.

## 4. Core Surfaces
- **Login (`/login` — `src/styles/login.css`)**: Centered floating white card (`400px` max, `22px` radius) with personal/family status pills, high-contrast sign-in CTA, and top-right theme toggle.
- **Entry (`/` — `src/styles/entry.css`)**: Single-screen mobile layout + sticky floating card on desktop with 4-column rounded category chips, tactile keypad, and full-width primary save CTA.
- **Transactions (`/transactions` — `src/styles/transactions.css`, `panels.css`)**: 3-column KPI summary card, rounded search/category filters, refined vertical timeline with floating daily transaction cards, and frosted-backdrop `TransactionSheet` modal.
- **Month (`/month` — `src/styles/month.css`, `panels.css`)**: Bold telemetry budget remaining readout, pill-rounded progress track + pace marker, stacked group distribution bar, and smooth SVG trend chart.
- **Settings (`/settings*` — `src/styles/settings.css`)**: Grouped floating cards with soft icon badges, pill tags, and circular color swatches.
