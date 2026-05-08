# AI Research Dashboard (Next.js + n8n + Supabase)

This project is a Next.js application for running and tracking an AI research pipeline.

Users submit a brand name and brand URL, then:

1. A `session_id` is created
2. The first 3 analyzers run (Meta, Reddit, Amazon/Trustpilot)
3. The UI shows interactive loading states per analyzer
4. When all 3 are `completed`, user is redirected to the dashboard page
5. Dashboard renders data from `research_sessions.dashboard_output` (JSONB)

---

## Features

- Modern dark UI with animated loading cards
- Per-step status tracking (`pending`, `running`, `completed`, `failed`)
- Server-side status API (avoids client RLS issues)
- Final dashboard rendered dynamically from JSONB keys
- n8n webhook orchestration with test -> prod fallback

---

## Tech Stack

- Next.js (App Router, TypeScript)
- Tailwind CSS
- Framer Motion
- Supabase (Postgres + Realtime)
- n8n webhooks

---

## Project Structure

- `src/app/page.tsx`  
  Main form (`brandName`, `url`) + submit flow

- `src/app/api/submit-brand/route.ts`  
  Creates `session_id`, inserts `research_sessions`, triggers n8n webhook pipeline

- `src/app/research/[id]/page.tsx`  
  Interactive loading screen for 3 analyzers

- `src/app/research/[id]/dashboard/page.tsx`  
  Final dashboard page rendering `dashboard_output`

- `src/app/api/research-status/[id]/route.ts`  
  Server-side status endpoint (service role) for session + analyzer status

- `Migrations.sql`  
  Database schema and realtime publication setup

---

## Environment Variables

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=YOUR_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
```

Important:

- `SUPABASE_SERVICE_ROLE_KEY` is required for server inserts/updates and status reads.
- Never expose service role key in client code.

---

## Run Locally

```bash
npm install
npm run dev
```

Open: [http://localhost:3000](http://localhost:3000)

---

## n8n Endpoints Used

The backend triggers these steps in order:

1. Meta Ads Analyzer
   - `http://localhost:5678/webhook-test/meta-ads-analyzer`
   - `http://localhost:5678/webhook/meta-ads-analyzer`
2. Reddit Analyzer
   - `http://localhost:5678/webhook-test/reddit-analyzer`
   - `http://localhost:5678/webhook/reddit-analyzer`
3. Amazon/Trustpilot Analyzer
   - `http://localhost:5678/webhook-test/amazon-trustpilot-analyzer`
   - `http://localhost:5678/webhook/amazon-trustpilot-analyzer`
4. Final Synthesis
   - `http://localhost:5678/webhook-test/brand-research`
   - `http://localhost:5678/webhook/brand-research`

Each step first tries `webhook-test`, then falls back to `webhook` if needed.

---

## Status Flow

The loading page tracks:

- `meta_analysis.status`
- `reddit_analysis.status`
- `review_analysis.status`

Allowed statuses:

- `pending`
- `running`
- `completed`
- `failed`

When all 3 are `completed`, the app redirects to:

- `/research/[session_id]/dashboard`

---

## Dashboard Data Source

Dashboard uses:

- `research_sessions.dashboard_output` (JSONB)

Rendering is dynamic:

- Sections are generated from available keys
- Missing keys are skipped automatically
- Priority is given to strategic signals, emotional drivers, objections, hooks, voice of customer, positioning opportunities, and recommendations

---

## Troubleshooting

### 1) `new row violates row-level security policy`

You are likely missing `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, or server was not restarted.

### 2) Loading cards never finish

Check that records exist with the same `session_id` in:

- `meta_analysis`
- `reddit_analysis`
- `review_analysis`

and that `status = completed` for each.

### 3) Dashboard is empty

Check that `research_sessions.dashboard_output` is populated for that `session_id`.

---

## Scripts

```bash
npm run dev
npm run lint
npm run build
npm run start
```
# AI-Automation-Task
