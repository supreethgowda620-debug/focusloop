# FocusLoop — Intelligent Student Focus & Digital Distraction Recovery Platform

> *"FocusLoop does not just measure how much time students spend on their devices. It helps them understand why they get distracted and how to recover their focus."*

Built **completely from scratch** with a modern commercial SaaS architecture:

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, custom shadcn/ui-style component primitives, Lucide React
- **Backend:** Next.js Server Components, Server Actions & API routes (TypeScript + Zod validation)
- **Database & Auth:** Supabase PostgreSQL with Row Level Security (RLS) + Supabase Authentication (`@supabase/ssr`)
- **Data Visualization:** Recharts (Area, Bar, Stacked Bar, Donut/Pie, Radar)
- **Hosting:** Vercel + Supabase Cloud

---

## Navigation & Working Modules (11 Pages)

| # | Route | Module | What it does |
|---|-------|--------|--------------|
| 1 | `/dashboard` | **Overview** | Today's focus time, daily distractions, streak, habit grade, weekly focus vs distraction trend, category mix, personalized recommendations, unified recent feed |
| 2 | `/timer` | **Focus Timer** | SVG circular progress ring, Start/Pause/Resume/Reset, custom durations & presets, Break modes, Web Audio chime, live interruption logging, automatic PostgreSQL saving |
| 3 | `/screentime` | **Screen Time** | Daily manual entry by app/category, quick app suggestions, daily/weekly summaries, productive vs leisure chart, CSV export |
| 4 | `/distractions` | **Distraction Journal** | Category, trigger source, reason, duration, severity (1–5), timestamp, notes, instant search & filtering, CSV export |
| 5 | `/distraction-dna` | **Distraction DNA** | Personal focus fingerprint, archetype classification, signature code, 6-axis radar chart, peak vulnerable periods, recurring keyword signals |
| 6 | `/forecast` | **Focus Forecast** | Transparent rule-based predictive analysis over real history with confidence labels, best focus window, elevated-risk window, and explained study schedule |
| 7 | `/rescue` | **Focus Rescue** | Adaptive recovery wizard: capture distraction → ranked matching protocol → live guided **Box Breathing visualizer** → 2-minute micro-task splitter → outcome & rating tracker → resume timer |
| 8 | `/quest` | **Focus Quest** | XP & leveling, daily & weekly consistency challenges, rarity-tiered achievement badges, personal bests & streaks |
| 9 | `/analytics` | **Analytics** | 14-day focus trend, hourly productive profile, 14-day screen-time balance, distraction & screen-time category pies |
| 10 | `/reports` | **Weekly Reports** | Printable/PDF-ready weekly focus audit with habit health grade, Monday–Sunday progress chart, recovery protocol, CSV export |
| 11 | `/settings` | **Settings** | Profile & goal targets, timer defaults, chime toggle, optional **Load/Clear 7-Day Demo Dataset** (`is_demo = true`), CSV exports |

---

## Database Setup (Supabase PostgreSQL)

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** → **New query**.
3. Copy and run the entire contents of [`supabase/schema.sql`](./supabase/schema.sql).
   - Creates 11 normalized tables (`profiles`, `focus_sessions`, `screen_time_records`, `distraction_records`, `recovery_activities`, `recovery_outcomes`, `challenges`, `user_challenges`, `achievements`, `user_achievements`, `user_progress`).
   - Adds foreign keys, `CHECK` constraints, performance indexes, auto-profile creation trigger, and **strict Row Level Security (RLS)** so users can only access their own data.
   - Seeds the read-only `recovery_activities`, `challenges`, and `achievements` catalogs idempotently.

### Optional Demo Data
Demo records are **strictly separated** from real user records using `is_demo = true`.
- **Recommended:** Sign up inside the live app → go to **Settings** → click **Load 7-Day Demo Dataset**. Clear it anytime with **Clear All Demo Records**.
- **Alternative:** Use [`supabase/seed.sql`](./supabase/seed.sql) in the SQL Editor by replacing `YOUR_USER_UUID`.

---

## Environment Variables

Copy `.env.example` to `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

> **Security:** Only the public `anon` key is ever referenced by the app; Row Level Security enforces complete per-user isolation in PostgreSQL. Never place `service_role` keys in client code or Git.

In Supabase **Authentication → URL Configuration**:
- Add your local URL: `http://localhost:3000/auth/callback`
- Add your Vercel URL: `https://YOUR_DOMAIN.vercel.app/auth/callback`

---

## Local Development

```bash
cd focusloop
npm install
npm run dev
```

Production verification:

```bash
npm run typecheck
npm run build
npm run start
```

---

## Live Windows Active-Window Collector (Optional, Zero Dependencies)

FocusLoop includes a built-in PowerShell collector ([`scripts/windows-collector.ps1`](./scripts/windows-collector.ps1)) that reads **only** the active foreground process name, window title, and idle time via native Windows `user32.dll` (no keystrokes, screenshots, or passwords) and streams it to `/api/device-sync` on `localhost:3000`:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\windows-collector.ps1
```

Open **Screen Time** (`/screentime`) or **Overview** (`/dashboard`) to watch live app switching and daily usage update in real time. Once Supabase is connected, click **Sync Today to DB** to save those exact totals into your PostgreSQL `screen_time_records` table.

---

## Deploying to Vercel

1. Push the `focusloop/` directory to a GitHub repository.
2. Import the repository in [vercel.com/new](https://vercel.com/new) (Framework preset: **Next.js**).
3. Add the environment variables from `.env.example` in **Project Settings → Environment Variables**.
4. Click **Deploy**.
5. Update Supabase **Site URL** and **Redirect URLs** to match your deployed `https://<project>.vercel.app` domain.
6. Register a test student account, optionally load the demo dataset in Settings, and verify all 11 modules update dynamically.
