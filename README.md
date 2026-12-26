# TIJRIVA · تيجريفا — Retail & Market Intelligence

Production-ready **Next.js (App Router) + React + Tailwind CSS + Zustand + Recharts + Supabase + Gemini** project repository, structured for multi-developer collaboration in **Google Antigravity Desktop** (or VS Code / Cursor).

## Quick Start in Google Antigravity Desktop

1. Unzip `tijriva-web.zip` to your local workspace folder.
2. Open the `tijriva-web/` folder in **Google Antigravity Desktop**.
3. Copy `.env.example` to `.env.local` and add your Supabase and Gemini keys (optional for local UI demo).
4. Install dependencies and start the dev server:
   ```bash
   npm install
   npm run dev
   ```
5. Open `http://localhost:3000`.

## Folder Structure

- `public/brand/` — Official TIJRIVA SVG logo mark (`tijriva-logo.svg`)
- `public/images/` — Optimized brand & module photography (`hero_bg.jpg`, `exp_profit.jpg`, `exp_products.jpg`, `exp_sentinel.jpg`, `exp_seasons.jpg`, `problem_bg.jpg`, `advisor_bg.jpg`)
- `src/app/` — Next.js App Router pages, global design tokens (`globals.css`), and server API routes (`/api/analyze`, `/api/export`)
- `src/components/` — Interactive bilingual TIJRIVA React application (`TijrivaApp.jsx`)
- `src/lib/` — Supabase client setup
- `supabase/migrations/` — Row-Level-Security (RLS) Postgres schema (`001_initial_schema.sql`)
- `docs/` — Original `TIJRIVA-Business-Model.pdf`, `TIJRIVA-Build-Instructions.md`, and `Logo.pdf`
