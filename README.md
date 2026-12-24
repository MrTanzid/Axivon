# AXIVON — Multi-Account Trade Journal, MT5 Analytics & Free Charts

Verified trade data. Built for traders who demand precision.

Production web app at **https://www.axivon.cfd** for forex, gold (XAUUSD), indices, crypto, and CFD traders managing personal, prop challenge, funded, and demo accounts.

## Features

### Multi-Account Management
- Isolated ledgers for personal, prop firm challenge, funded, and demo accounts
- Currency-safe All Accounts analytics grouped strictly by currency (`USD`, `EUR`, `GBP`, etc.)
- Balance curves, prop-firm targets, and performance metrics per account

### Free Built-in Market Charts (Lightweight Charts)
- Native candlestick charts powered by TradingView Lightweight Charts (Apache-2.0) and the Hyperliquid public API/WebSocket
- Free on every plan, including Free, with XAUUSD, XAGUSD, major FX, indices, oil, crypto, EMA/SMA/Bollinger Bands, volume, and a live watchlist

### Trade Logging & MT5 Imports
| Method | Format | Details |
|--------|--------|---------|
| Desktop | HTML / Open XML / CSV | Staged statement import with Position ID partial-exit grouping |
| Mobile (Pro) | PNG / JPEG / WebP | Ephemeral AI screenshot extraction via NVIDIA NIM Vision (deleted after parsing) |
| Manual | Web form | Full entry/exit, lot size, SL/TP, planned risk, R-multiple, strategy, psychology tags, attachments |
| Deduplication | Multi-layer | Deal ID, trade fingerprint, and close-time screenshot matching |

### Analytics, AI & Exports
- Equity, realized balance, and drawdown curves
- Weekday activity heatmap and 8-dimensional breakdowns
- AI market bias analysis (Pro) via NVIDIA NIM
- Strategy playbooks, daily journal, economic calendar, and CSV/JSON exports

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19, TypeScript 5.8, Vite 7, Tailwind CSS v4 |
| Routing | React Router 7 |
| Charts | Recharts + TradingView Lightweight Charts (Apache-2.0) |
| Parsing | Cheerio, Zod, date-fns |
| Backend | Supabase (PostgreSQL with RLS, Storage, Auth) & Vercel Serverless APIs |
| AI | NVIDIA NIM Vision / Reasoning API |
| Billing | PassimPay crypto checkout + webhook verification |
| Marketing | Systeme.io newsletter subscription |
| Testing | Vitest 3 |

## Quick Start

```bash
npm install
cp .env.example .env
# Populate required values in .env
npm run dev
```

The app runs in **offline local mode** when `VITE_SUPABASE_URL` is unset.

## Environment Variables

See `.env.example` for the full list:
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `NVIDIA_API_KEY`, `NVIDIA_MODEL`
- `PASSIMPAY_PLATFORM_ID`, `PASSIMPAY_API_KEY`
- `SYSTEME_IO_API_KEY`, `SYSTEME_IO_TAG_ID`

## Scripts

- `npm run dev` — Start Vite dev server (`http://localhost:5173`)
- `npm test` — Run Vitest suite
- `npm run build` — Type-check (`tsc -b`), build (`vite build`), and generate `sitemap.xml` + static SEO route HTML (`scripts/seo-build.mjs`)
- `npm run preview` — Preview production build

## Public & App Routes

| Route | Purpose |
|-------|---------|
| `/` | Marketing landing page |
| `/pricing` | Free & Pro plan comparison |
| `/blog`, `/blog/:slug` | MT5 statement guides & free journal comparisons |
| `/about`, `/contact` | Methodology & support |
| `/privacy-policy`, `/terms-of-service`, `/cookie-policy`, `/disclaimer` | Legal & trust pages |
| `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password` | Authentication |
| `/app/dashboard`, `/app/accounts`, `/app/trades`, `/app/import` | Core journal workspace |
| `/app/charts`, `/app/economic-calendar`, `/app/strategies`, `/app/journal`, `/app/reports`, `/app/billing`, `/app/settings/*` | Charting, planning, exports & account settings |

## Database Migrations

Apply SQL migrations in order from `supabase/migrations/`:

1. `001_initial_schema.sql`
2. `002_tables_and_rls.sql`
3. `003_auth_storage_and_sync.sql`
4. `004_admin_rls_and_views.sql`
5. `005_fix_delete_constraints.sql`
6. `006_screenshot_imports.sql`
7. `007_security_hardening.sql`
8. `008_propfirm_targets.sql`
9. `009_billing_and_plans.sql`
10. `010_security_hardening_billing.sql`

## Deployment (Vercel)

1. Connect repository to Vercel (build command: `npm run build`, output directory: `dist`).
2. Configure all environment variables from `.env.example` in Vercel Project Settings.
3. Confirm `https://axivon.cfd` 301-redirects to `https://www.axivon.cfd` in Vercel Domains.
4. Submit `https://www.axivon.cfd/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

## Support

Website: https://www.axivon.cfd · Email: support@axivon.cfd
