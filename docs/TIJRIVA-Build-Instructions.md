# TIJRIVA — Build Instructions for AI Coding Agent

Read this file together with `TIJRIVA-Business-Model.pdf`. The PDF is the source of truth for
the business logic, pricing, and copy. This file is the source of truth for what to build and
how it should look and behave. Do not invent facts, numbers, or features that are not in one of
these two documents — ask instead.

## 1. What this is

TIJRIVA is a self-service business-intelligence web platform for café and retail owners in
Saudi Arabia. It reads a business's own sales, cost, and payroll data and answers three
questions: what it earned, why, and what to do next. Bilingual: Arabic and English.

A working visual demo already exists (static front end only, no real backend, no real
authentication). It is attached as reference for layout, copy, color, type, and motion — match
it, do not redesign it.

## 2. Tech stack

Build with:

- **Next.js** (App Router) — frontend and API routes
- **Supabase** — Postgres database, Auth (Google, Facebook, LinkedIn sign-in), file storage
- **Vercel** — hosting
- **Tailwind CSS** — styling, using the design tokens in Section 4
- **Gemini API** (advanced/reasoning tier, not the lightweight tier) — this is the analysis
  brain, not a decoration. It must: run statistical/trend analysis over the uploaded data,
  decide what chart or table best shows a given answer, generate that chart's data/spec, and
  answer the owner's free-text questions in natural language (Arabic or English) — all from
  the same backend call path, not three separate bolted-on features. See Section 8.

Do not substitute a different auth provider, database, or hosting target without asking first —
these choices were made deliberately for a non-technical founder to operate without a backend
team.

## 2a. Live-demo data source: direct POS/accounting connection

On the "Live demo" entry point, alongside the sample-data upload option, add a "Connect your
existing system" choice. This is a connector picker, not a working integration in v1 — show the
list below, let the owner pick theirs, and for v1 only implement the generic ones (CSV/Excel
export, Google Sheets) end-to-end; the rest show "Request this integration" and capture an
email/interest signal instead of failing silently.

Target systems actually in use by Saudi cafés, restaurants, and small retailers — build
connectors toward these, in this priority order:

**POS (point of sale)**
- **Foodics** — the dominant café/restaurant POS in Saudi Arabia; has an App Marketplace and
  partner API, but access requires a partner/developer agreement with Foodics directly, not an
  open public API key. Flag this to the user as a business step (apply for Foodics partner
  access), not something the code alone can unlock.
- **Marn** — regional competitor POS, growing in Saudi/Gulf.
- Generic fallback for any POS: scheduled CSV/Excel export import (most POS systems can export
  sales reports) — build this path first since it needs no partner approval from anyone.

**Accounting / e-invoicing (ZATCA-compliant)**
- **Qoyod** — widely used Saudi SME accounting platform, ZATCA e-invoicing compliant.
- **Wafeq** — Saudi/Gulf accounting platform, ZATCA Phase 2 compliant, has integration
  documentation aimed at third-party apps.
- **Daftra** — Saudi/MENA accounting and invoicing platform.
- International tools also seen in the market: **QuickBooks**, **Zoho Books**, **Odoo**.

**Delivery/aggregator data (secondary, Phase 3+)**
- Jahez, HungerStation, ToYou — relevant later for demand/seasonal forecasting, not for v1.

Do not claim a live, working connection to any of these in the UI until a real OAuth/API
integration has actually been built and tested against that provider's sandbox. A disabled
"Request this integration" state is honest; a fake "connected" toggle is not.

## 3. Build phases — build in this order, do not skip ahead

**Phase 1 — Auth + data upload (MVP core)**
1. Supabase project with Google, Facebook, LinkedIn sign-in.
2. Protected `/upload` page: accept `.xlsx` and `.csv`, parse with the `xlsx` npm package,
   store parsed rows in a Supabase table scoped to the signed-in user.
3. Column-mapping step: let the user confirm which uploaded column is date, revenue, cost,
   product name, etc. Never guess silently — this matches the business model's "quality checks
   on every import" principle (see PDF, Section 3).

**Phase 2 — Financial Intelligence dashboard**
4. Compute from the uploaded data: revenue, gross profit, net profit, margin, break-even.
5. Product Profitability: margin per item, ranked.
6. Every number on screen must show its source (which uploaded file/rows) and, if the data is
   thin, a confidence indicator. Never show a number with no traceable source — this is a
   explicit trust requirement in the business model (PDF, "Built for trust").

**Phase 3 — Sentinel + Seasonal Intelligence + AI Advisor**
7. Sentinel: rule-based anomaly detection on cost/margin trends (e.g. a cost category rising
   >15% month-over-month). Each alert needs severity, likely impact, and a suggested action.
8. Seasonal Intelligence: Ramadan/Eid demand planning with reminders at 30, 14, and 7 days out.
9. AI Business Advisor: a chat interface, Arabic and English, that answers only from the
   user's own computed data (pass the relevant computed metrics as context to Gemini on each
   call — do not let the model invent figures). Always show the suggestion's financial impact
   in SAR when the data supports it, matching the PDF's example answer format.

**Phase 4 — Billing**
10. Subscription tiers via a Saudi-compatible payment gateway: Basic (SAR 149/mo), Pro
    (SAR 299/mo), Intelligence (SAR 499–699/mo). Feature gates per tier are listed in the PDF,
    Section 4 ("Revenue streams and pricing"). VAT treatment and trial length are still open
    decisions per the PDF — do not hardcode either; leave them as configurable values.

Do not build Flow Intelligence (camera-free timing analysis), POS integrations, or the
government data service — those are Phase 3+/future per the roadmap (PDF, Section 5) and out
of scope for this build.

## 4. Design tokens — match exactly, do not restyle

**Colors**
```
--navy:    #172554   (primary dark background, headers)
--paper:   #F6F7FB   (page background, light sections)
--violet:  #5B3CC5   (primary brand accent, buttons, links, icons)
--blue:    #356DAA
--teal:    #0F9D91   (secondary accent)
--teal-text: #0B7A70
--mint:    #2AB8AC
--coral:   #E5364B   (alerts/negative)
--coral-text: #C2273B
--amber:   #F2A93B   (warnings, Sentinel)
--line:    #D9DCEB   (borders on light backgrounds)
--muted-on-navy: #CAD3EA  (secondary text on navy backgrounds)
```

**Typography**
- Display/headings: **Montserrat**, weight 700–800
- Body: **IBM Plex Sans**, weight 400–600
- Numbers/tabular data: **IBM Plex Mono**, weight 500

**Visual language**
- Clean, minimal, generous whitespace — this is a fintech-grade product, not a busy dashboard.
- Navy sections for emotionally weighted content (the problem, the AI advisor); light paper
  background for everything functional (dashboard, pricing, how-it-works).
- Soft rounded corners, subtle shadows, no heavy borders.
- All copy is grounded in real figures or explicitly labeled "Sample data" — never present
  placeholder numbers as real.

## 5. Visual assets — already produced, reuse these files as-is

Seven assets were generated (AI video/image tools) and are provided alongside this file. Use
them exactly as described — do not regenerate:

| File | Where it goes | Behavior |
|---|---|---|
| `hero.mp4` | Full-bleed cover section, page load | Plays once, muted, autoplay, then freezes on its last frame (no `loop` attribute). Do not loop this one. |
| `problem.mp4` | Background of "the problem" section (navy) | Loops continuously, muted, autoplay. Sits behind a `rgba(23,37,84,.55–.86)` gradient overlay so text stays fully legible — never place text directly on raw video without the overlay. |
| `advisor.mp4` | Background of the AI Advisor section (navy) | Same loop + overlay treatment as `problem.mp4`. |
| `sentinel.mp4` | Small 30×30px rounded chip next to the Sentinel alert's severity badge | Loops, muted, autoplay. Keep it inside its own navy-background chip (`border-radius:9px`) — this clip has a navy backdrop baked in, so it must sit in a navy container, never placed directly on a white card, or it will look like a broken image. |
| `icon-funnel.png`, `icon-magnifier.png`, `icon-chat.png` | The three "How it works" steps (Connect data / Check quality / Get answers), one icon per step, above the step heading | Static, transparent PNG, violet line-art on any background. |

## 6. Non-negotiable rules

1. **Never invent a number.** Every figure on screen traces to either real uploaded data or
   is explicitly labeled "Sample data" / "Sample alert" / "Sample answer."
2. **Bilingual from the start** — Arabic and English, with proper RTL layout support for
   Arabic, not just translated strings in an LTR layout.
3. **The AI Advisor recommends, it does not act.** It never changes anything in the business
   without the owner's explicit approval — this is a stated trust principle in the PDF.
4. **Saudi PDPL compliance**: in-Kingdom hosting where required, authorized data sources only.
   Flag this to the user as a legal/compliance item to confirm before launch, not something to
   silently assume is handled.
5. **The owner can export their own data at any time** — build a data export feature, do not
   treat this as optional.

## 8. LLM analysis/visualization/chat architecture

One backend path serves three surfaces (dashboard charts, plain-language answers, and anomaly
detection) — do not build these as three separate systems.

1. **Data layer**: uploaded/connected rows land in Postgres, normalized into a common schema
   (date, revenue, cost, category, product, quantity) regardless of source (Excel, Foodics
   export, Qoyod export, etc.). All analysis reads from this normalized table, never from the
   raw uploaded file directly.
2. **Analysis layer**: before calling the LLM, compute the real numbers in code (margins,
   trends, week-over-week deltas, anomaly scores) — a results-grounding step. Never ask the LLM
   to calculate financial figures itself; it explains and visualizes numbers that code already
   computed, per the "never invent a number" rule in Section 6.
3. **LLM layer** (Gemini, reasoning tier): receives the computed figures plus the owner's
   question (or, for the dashboard, a prompt asking "what's the clearest way to show this") and
   returns either (a) a natural-language answer, in the same language the owner asked in, or
   (b) a chart/table spec (type, axes, series) that the frontend renders — the LLM picks the
   visualization, the frontend only draws what it's told.
4. **Chat surface**: the AI Business Advisor reuses this exact path — every answer must be
   traceable back to the computed figures that fed it, shown as a "based on: [X rows, date
   range]" line under the answer, same as every dashboard number.

## 9. What "done" looks like for the first milestone

A signed-in café owner can: sign in with Google → upload a real Excel export of their sales →
see their actual net profit, margin, and top/bottom products by margin, each number traceable
to the uploaded file → ask the AI Advisor one question in Arabic or English and get an answer
grounded only in their own uploaded numbers. Everything else (Sentinel, Seasonal, billing) comes
after this works end to end.
