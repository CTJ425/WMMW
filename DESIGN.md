---
name: 個人記帳
description: A family bookkeeping app built on an Industrial Precision instrument system — anodized aluminum ground, sharp hairline steel rules, chamfered controls, Lucide icons, and tabular financial readouts.
colors:
  shell: "#F8F9FB"
  shell-2: "#E6E9EF"
  shell-ink: "#111418"
  shell-muted: "#525B69"
  ground: "#EAECEF"
  surface: "#FFFFFF"
  sunk: "#F1F3F6"
  ink: "#111418"
  ink-2: "#3F4754"
  ink-3: "#616B7A"
  rule: "#D1D7E0"
  rule-2: "#B0B9C6"
  over: "#DC2626"
  over-tint: "#FEF2F2"
  income: "#059669"
  income-tint: "#ECFDF5"
  income-ink: "#FFFFFF"
  personal: "#0284C7"
  personal-ink: "#FFFFFF"
  personal-tint: "#E0F2FE"
  family: "#EA580C"
  family-ink: "#FFFFFF"
  family-tint: "#FFEDD5"
  g1: "#0284C7"
  g2: "#EA580C"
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
    fontSize: "17px"
    fontWeight: 800
    letterSpacing: "0.01em"
  body:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  meta:
    fontFamily: "PingFang TC, Noto Sans TC, Microsoft JhengHei, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.3
---

# 個人記帳 — Design System (Industrial Precision)

## 1. Visual Direction
- **Concept**: Industrial Precision instrument panels (Braun / Teenage Engineering inspired) paired with Sure-inspired financial telemetry — anodized aluminum ground (`#EAECEF` light / `#0D0F12` dark), matte steel panels (`#FFFFFF` / `#161A20`), crisp `1px` structural borders, tight chamfered corners (`4px–8px`), mechanical contact elevation, and Lucide linear icons.
- **Ledger Identity**: Personal ledger uses Industrial Steel Blue (`#0284C7` / `#38BDF8` dark); shared family ledger uses Signal Orange (`#EA580C` / `#FB923C` dark).
- **Brand Mark (`public/icon.svg` & `public/icons/google-oauth-logo-512.png`)**: Machined dark-steel chamfered chassis with corner calibration ticks, dual ledger status bars (steel blue + signal orange), geometric "W" balance mark, and emerald baseline scale.

## 2. Layout & Controls (`src/styles/shell.css`)
- **Desktop (≥ 1024px)**: Top console bar (`58px`) with brand mark + wordmark and recessed segmented switch bay (`記帳 / 明細 / 本月 / 設定`) on the left; ledger selector, quick theme toggle (sun/moon), **Account Menu (avatar/initial + Google email + 1-click logout)**, and SemVer badge (`v0.2.0`) on the right.
- **Mobile (< 1024px)**: Compact topbar with brand mark, ledger switcher, theme toggle, and account menu; bottom 4-tab bar.

## 3. Core Surfaces
- **Login (`/login`)**: Centered precision card with brand emblem, personal/family status badges, high-contrast sign-in CTA, and top-right theme toggle.
- **Entry (`/`)**: Single-screen mobile layout + sticky desktop card with 4-column category grid, tactile keypad, and primary save button.
- **Transactions (`/transactions`)**: 3-column summary panel, search/category filters, vertical timeline with daily cards, and modal edit sheet.
- **Analytics (`/month` — 「統計」)**: Single-source-of-truth `日｜週｜月｜年` switcher driving unified KPI strip (`支出 / 收入 / 結餘 + 儲蓄率 %`), conditional monthly `BudgetPanel` with **Industrial Bullet Chart** tracks (0–75% safe / 75–100% caution bands + pace marker + daily safe-to-spend allowance), adaptive time visualization (7×5 precision Calendar Heatmap for Month; interactive Bar Chart for Day / Week / Year), interactive Donut Ring with inline subcategory drill-down, and **Cashflow Waterfall Chart** (Month & Year views).
- **Settings (`/settings*`)**: Grouped panels for Categories, Budgets, Recurring, Ledgers, Whitelist, CSV export, Appearance, and Sign Out.
