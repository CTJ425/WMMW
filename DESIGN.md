---
name: 個人記帳
description: A family bookkeeping app laid out as this month's page of a bank statement — white paper, near-black ink, printed ruling, one blue accent.
colors:
  paper: "#ffffff"
  band: "#eff3f7"
  band-strong: "#e3e9f0"
  ink: "#16191d"
  ink-2: "#444d58"
  ink-3: "#636c78"
  rule: "#d3dae3"
  rule-2: "#8a94a1"
  accent: "#2c5785"
  accent-deep: "#234769"
  accent-tint: "#e6edf5"
  over: "#b3261e"
  over-tint: "#fbedec"
  warn: "#8a6100"
  g1: "#2c5785"
  g2: "#a07400"
  g3: "#6b4fa0"
  g4: "#b0487a"
  g5: "#3b7a8c"
  g6: "#7a6650"
  g7: "#5a6b85"
  g8: "#8c5a3c"
  night-paper: "#11151a"
  night-band: "#1a2129"
  night-ink: "#e7ebf0"
  night-rule: "#29323d"
  night-accent: "#8db3e2"
  night-over: "#ff8a80"
typography:
  hero-figure:
    fontFamily: "Public Sans, PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontFeature: "tnum, lnum"
  figure:
    fontFamily: "Public Sans, PingFang TC, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
    fontFeature: "tnum, lnum"
  page-title:
    fontFamily: "Public Sans, PingFang TC, sans-serif"
    fontSize: "22px"
    fontWeight: 700
  section-title:
    fontFamily: "Public Sans, PingFang TC, sans-serif"
    fontSize: "15px"
    fontWeight: 700
  body:
    fontFamily: "Public Sans, PingFang TC, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum, lnum"
  label:
    fontFamily: "Public Sans, PingFang TC, sans-serif"
    fontSize: "12px"
    fontWeight: 500
rounded:
  none: "0px"
  control: "2px"
spacing:
  sp-02: "4px"
  sp-03: "8px"
  sp-04: "12px"
  sp-05: "16px"
  sp-06: "24px"
  sp-07: "32px"
  sp-09: "48px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.accent-deep}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "40px"
  field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "40px"
  tag:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.control}"
    height: "20px"
  panel:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.none}"
---

# Design System: 個人記帳

## Overview

**North star: this month's page of a bank statement.** Chosen 2026-12-18 to replace Industrial Precision, following the system of the owner's other app 股票小幫手 (stock-pnl-web) with the changes below for bookkeeping. White paper, near-black ink, blue-gray ruling and one blue accent. Totals close with a double rule; each figure states what it includes right beside itself. The dark theme is the same statement at night: blue-black paper and pale ink.

Tokens live in `src/styles/tokens.css`. Variable names from the old system are kept and re-pointed (`--surface`, `--sunk`, `--line`, `--income`, `--over`), so older selectors take the new values.

**Key characteristics:**
- One figure per cell; extra figures go one disclosure below (`details.chart-more`).
- Qualifiers sit beside the figure they qualify (儲蓄率 under 結餘, 「還有 N 天」 beside the budget).
- Amounts carry their sign (+ / −); colour does not encode income or expense.
- Tabular lining figures everywhere (`font-variant-numeric` on `body`).

## Colors

- **Accent** `#2c5785` (night `#8db3e2`): primary button, links, focus, the selected navigation underline, the budget pace marker, and money kept (結餘) in the Sankey. Nothing decorative.
- **Paper / band / band-strong**: page and panels; band for hover, segmented-control trough and the 0–75% bullet range; band-strong for the 75–100% range.
- **Ink / ink-2 / ink-3**: figures and headings / names / labels and notes. Ink also draws the rule under column heads, the double rule under totals, and expense bars.
- **Rule / rule-2**: hairlines / stronger rules, income bars, waterfall steps.
- **Over** `#b3261e` (night `#ff8a80`): overspend and deficit only — 超支 tags, the over-budget Sankey ribbon, deficit months in the waterfall, destructive actions.
- **g1–g8**: small square category markers only, never fills of large areas. No red or green among them.

**Decided 2026-12-18 (differs from 股票小幫手):**
- **No market red/green.** Bookkeeping has no 漲跌. `--income` is ink; the old income green and its tint are gone.
- **No ledger colours.** The personal/shared blue-orange pair is removed (`--personal`, `--family` alias the accent). The ledger is told apart by its printed name in the app bar, a 「共用」 tag on shared ledgers, and the save key's accessible name 「記入 {帳本}」 (its visible label is just 「記入」; PRODUCT.md principle 3).

## Typography

Public Sans (self-hosted from `@fontsource/public-sans`, Latin subset, 400–700) for Latin and figures; CJK falls back to the system faces PingFang TC / Microsoft JhengHei. Noto Sans TC is not loaded, to keep first paint light.

- **Hero figure** (2.5rem/700): one per page — 結餘 on 統計.
- **Figure** (1.5rem/700, 1.25rem on phones): 收入, 支出, the budget remainder.
- **Section title** 15px/700, **body** 14px/400, **label** 12px/500 in ink-3.
- No weight above 700.

## Layout

- App bar 56px with a hairline below. Desktop (≥1024px): text navigation, current page ink 700 over a 2px accent underline, no icons. Phones: bottom bar, current cell in accent with a 2px top rule.
- **統計** order: statement totals (結餘 wide, 收入 and 支出 beside, split by hairlines, closed by a 3px double rule) → 「{M} 月預算」 ledger (Month only) → 「標籤花費」 table (only when the period has tagged spending) → 「錢從哪來、流去哪」 Sankey → time chart (heatmap for Month, bars otherwise) → 「結餘怎麼累積」 waterfall (Year only).
- Phones (≤720px): totals stack (結餘 full width, 收入 and 支出 side by side).

## Elevation & Depth

Flat. Panels have a 1px rule and no shadow. Shadows exist only on floating layers (menus, the transaction sheet, toasts) and carry a real offset and blur.

## Shapes

Panels, tables, bars and tracks: 0px corners. Controls (buttons, fields, tags, segmented controls, category markers): 2px. No pills, no circles.

## Components

- **Buttons:** 40px (32px small). Primary is the only filled button; hover darkens to accent-deep.
- **Fields:** 40px ruled boxes, 44px on phones; focus is a 1px accent border plus 1px inset ring. On touch screens every `input`, `select` and `textarea` is 16px (`src/style.css`): iOS zooms into smaller fields and a home-screen PWA never zooms back out. Zoom is never locked with `maximum-scale`.
- **Tags:** 20px, 1px rule, 2px corner, 12px/600. 「超支 N」 is an error-outlined tag, not a filled badge.
- **Budget ledger (`BudgetPanel`):** remainder as a figure, the total bullet, then per-group rows with columns 分類 / 已用 / 預算 / 剩餘 and the bullet track under each row (0–75% band, 75–100% band-strong, used in ink or over, pace in accent). The `compact` variant on 記帳 keeps 「已用 / 預算」 in one cell.
- **Sankey (`SankeyChart`, layout in `src/lib/sankey.ts`):** income categories → the period's income → expense groups → their categories, and 結餘. The ledger does not record which income paid which expense, so no ribbon joins a source to a group directly. A deficit appears on the left as 動用存款. Ribbons are neutral; 結餘 is accent; groups over their own budget are over-red. **Every category is shown without a tap (decided 2026-12-30; replaces the drill-down):** the right side lists each group in bold with its categories under it, one 18px row each (`ROW_H`), so the chart grows taller instead of folding or overlapping. Below 560px there is no group column: each group's ribbons fan out from the middle node, and percentages stay in the table. Amounts are always whole; only a very long name shortens with an ellipsis. At most 4 sources, the rest folded into 其他收入. Under it, 「看明細」 opens the exact table with a link into 明細 per group.
- **Toast:** bottom, above the tab bar (bottom right on desktop). On 記帳 below 1024px it instead takes the place of the 本月剩餘 strip under the app bar (`body:has(.entry) .toast`), because the keypad reaches down to the tab bar and a toast there blocked 「記入」 between entries. It must never cover a control on 記帳; `e2e/entry.spec.ts` checks it.
- **Waterfall (`WaterfallChart`):** HTML rows, one per month, each bar floating from the running total before it; deficit months in over-red; a 全年 row in ink closed by a double rule. Labels and amounts are never truncated.
- **Transaction ledger (`RouteList`, 明細 and 記帳 recent):** an ink rule on top, one 48px row per transaction (marker, category over note and recorder, amount), each day opened by a band-tinted sub-head with its date, weekday (今天 in accent) and subtotal, the whole list closed by a double rule. 明細's month totals sit above it as three figures split by hairlines over a double rule.
- **Tags (標籤):** printed as text, never coloured. 「標籤花費」 is a `table.ledger` of tag / amount / share plus 未標籤, closed by 支出合計 so it reads as a split of the figure above, not an addition. The tag page (`TagPage`, `/month/tags/:id`) leads with 支出合計 as its hero, marked 「所有月份合計」. On 記帳 the tag field joins the date / note row only when the ledger has active tags (accent icon while a tag is set, no native arrow); 明細 shows its tag filter only in months with tags.
- **Entry keypad (`Keypad` on 記帳):** 4×4 ruled keys, 42px on phones and 40px on desktop; operators on band. The last cell is the save key 「記入」 (accessible name 「記入 {帳本}」), filled in accent and band-grey while disabled; there is no separate save bar and no `=` key, because the amount is evaluated on save. Categories are the only scrolling area and get every pixel the keypad gives back.
- **App shell:** `.app` is `position: fixed; inset: 0`; with it mounted, `html` and `body` are `overflow: hidden; overscroll-behavior: none` and the scrolling panes (`.main`, the 記帳 category grid) use `overscroll-behavior: contain`, so the document never scrolls or rubber-bands. The PWA uses `apple-mobile-web-app-status-bar-style: black-translucent`: with `default`, iOS made the viewport one status bar (~50pt) too short and re-measured it mid-scroll, so the layout jumped. The app bar paints `--status-strip` (ink in light, paper in dark) under the status bar so its white glyphs stay readable. Even so, WebKit can give the standalone layout viewport one status bar too little height and clips everything to it, so the shell cannot reach past it (0.7.2 tried and cut the tab bar). Bottom room comes from `--safe-bottom` (default `env(safe-area-inset-bottom)`); `src/lib/standaloneHeight.ts` sets it to 0 on iOS home-screen apps whose viewport stops ≥20pt above the screen bottom, since the indicator is then already outside it. The tab bar keeps `max(5px, --safe-bottom − 12px)` under its cells; the edit sheet and toast use `--safe-bottom` too.
- **Wordmark:** the icon plus 「Where My / Money Went」 on two lines, initials (W M M W) in ink 700 and the rest in ink-2 500, 11px on every screen. Screen readers get one hidden phrase 「Where My Money Went」; the two styled lines are `aria-hidden` so the bold initials do not split the words. It must never be wider than the old 「個人記帳」 (64.6px at 16px on phones, 68.6px at 17px on desktop); the phone layout decides. 12px on desktop measured 68.4–70.6px depending on the renderer, so desktop stays at 11px; `e2e/shell.spec.ts` measures it.
- **Charts first:** every chart keeps its exact numbers one disclosure below it, never a "?" icon.

## Do's and Don'ts

- **Do** print the ledger name and 「共用」 tag instead of colouring the ledger.
- **Do** sign every net amount (+ / −) and keep red for overspend and deficits.
- **Do** keep form fields at 16px on touch screens.
- **Don't** use market red/green, ledger colours, pills, circles, gradients or thick side stripes. (The app bar's hard-stop `linear-gradient` is not a gradient look: it only paints `--status-strip` behind the iOS status bar.)
- **Don't** add a second hero figure to a page.
- **Don't** put two numbers in one cell in the full budget ledger.
