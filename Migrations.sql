-- =====================================================
-- FULL RESET + NEW SCHEMA FOR N8N AI RESEARCH FLOWS
-- Tables:
-- 1. research_sessions          = main / all-in-one session
-- 2. meta_analysis              = Meta Ads AI output
-- 3. reddit_analysis            = Reddit AI output
-- 4. review_analysis            = Amazon + Trustpilot AI output
-- =====================================================

create extension if not exists "pgcrypto";

-- =====================================================
-- 0. DROP ALL EXISTING TABLES IN PUBLIC SCHEMA
-- =====================================================

do $$
declare
  r record;
begin
  for r in (
    select tablename
    from pg_tables
    where schemaname = 'public'
  )
  loop
    execute format('drop table if exists public.%I cascade', r.tablename);
  end loop;
end $$;

-- =====================================================
-- 1. SHARED UPDATED_AT FUNCTION
-- =====================================================

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- =====================================================
-- 2. MAIN / ALL-IN-ONE SESSION TABLE
-- =====================================================

create table public.research_sessions (
  id uuid primary key default gen_random_uuid(),

  -- IMPORTANT FOR N8N
  session_id text not null unique,

  -- Optional user/client context
  user_id uuid null,
  client_name text null,
  brand_name text null,
  brand_url text null,
  brand_category text null,
  target_url text null,
  niche text null,
  main_problem text null,

  -- n8n metadata
  n8n_execution_id text null,
  n8n_workflow_id text null,
  n8n_workflow_name text null,

  -- Run statuses
  status text not null default 'pending'
    check (status in ('pending', 'running', 'completed', 'failed')),

  meta_status text not null default 'pending'
    check (meta_status in ('pending', 'running', 'completed', 'failed')),

  reddit_status text not null default 'pending'
    check (reddit_status in ('pending', 'running', 'completed', 'failed')),

  review_status text not null default 'pending'
    check (review_status in ('pending', 'running', 'completed', 'failed')),

  -- Overall success flag
  run_success boolean not null default false,

  -- Final combined output, if you later add final synthesis AI node
  final_summary text null,
  final_insights jsonb null,
  final_copywriting_strategy jsonb null,
  final_recommendations jsonb null,

  -- Debug / raw
  input_payload jsonb null,
  all_outputs jsonb null,
  error_message text null,

  started_at timestamptz null,
  completed_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_research_sessions_updated_at
before update on public.research_sessions
for each row
execute function public.set_updated_at();

-- =====================================================
-- 3. META ADS ANALYSIS TABLE
-- =====================================================

create table public.meta_analysis (
  id uuid primary key default gen_random_uuid(),

  session_id text not null
    references public.research_sessions(session_id)
    on delete cascade,

  -- Run metadata
  run_success boolean not null default false,
  status text not null default 'pending'
    check (status in ('pending', 'running', 'completed', 'failed')),

  n8n_execution_id text null,
  ai_model text null,
  prompt_version text null,

  -- AI output fields
  summary text null,

  recurring_hooks text[] null,
  recurring_angles text[] null,
  main_promises text[] null,
  pain_points text[] null,
  likely_winning_patterns text[] null,
  emotional_tone text[] null,

  audience_sophistication_level text null,
  notes text[] null,

  -- Extra useful normalized fields for future improvements
  objections text[] null,
  offer_patterns text[] null,
  cta_patterns text[] null,
  landing_page_patterns text[] null,

  -- Raw / full AI response
  ai_content jsonb null,
  raw_output jsonb null,
  input_payload jsonb null,

  error_message text null,
  duration_ms integer null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_meta_analysis_updated_at
before update on public.meta_analysis
for each row
execute function public.set_updated_at();

-- =====================================================
-- 4. REDDIT ANALYSIS TABLE
-- =====================================================

create table public.reddit_analysis (
  id uuid primary key default gen_random_uuid(),

  session_id text not null
    references public.research_sessions(session_id)
    on delete cascade,

  -- Run metadata
  run_success boolean not null default false,
  status text not null default 'pending'
    check (status in ('pending', 'running', 'completed', 'failed')),

  n8n_execution_id text null,
  ai_model text null,
  prompt_version text null,

  -- Brand / research context
  brand_name text null,
  brand_url text null,
  brand_category text null,
  main_problem text null,

  -- Query builder / source data
  brand_queries jsonb null,
  problem_queries jsonb null,

  total_posts_input integer null,
  total_posts_used integer null,
  total_comments_used integer null,

  posts jsonb null,
  comments jsonb null,
  ai_payload jsonb null,

  -- AI output fields
  summary text null,

  brand_sentiment jsonb null,
  category_sentiment jsonb null,

  common_objections jsonb null,
  common_complaints jsonb null,
  desired_features jsonb null,
  pain_points jsonb null,
  buying_triggers jsonb null,

  alternatives_mentioned jsonb null,
  customer_language jsonb null,
  notable_stories jsonb null,
  market_insights jsonb null,
  copywriting_angles jsonb null,
  notes jsonb null,

  -- Raw / full AI response
  ai_content jsonb null,
  raw_output jsonb null,
  input_payload jsonb null,

  error_message text null,
  duration_ms integer null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_reddit_analysis_updated_at
before update on public.reddit_analysis
for each row
execute function public.set_updated_at();

-- =====================================================
-- 5. AMAZON + TRUSTPILOT REVIEW ANALYSIS TABLE
-- =====================================================

create table public.review_analysis (
  id uuid primary key default gen_random_uuid(),

  session_id text not null
    references public.research_sessions(session_id)
    on delete cascade,

  -- Run metadata
  run_success boolean not null default false,
  status text not null default 'pending'
    check (status in ('pending', 'running', 'completed', 'failed')),

  n8n_execution_id text null,
  ai_model text null,
  prompt_version text null,

  -- Source / product context
  brand_name text null,
  product_name text null,
  amazon_url text null,
  trustpilot_url text null,

  total_amazon_reviews_input integer null,
  total_amazon_reviews_used integer null,
  total_trustpilot_reviews_input integer null,
  total_trustpilot_reviews_used integer null,

  amazon_reviews jsonb null,
  trustpilot_reviews jsonb null,
  ai_payload jsonb null,

  -- AI output fields
  executive_summary text null,

  amazon_analysis jsonb null,
  trustpilot_analysis jsonb null,
  copywriting_insights jsonb null,
  priority_recommendations jsonb null,

  -- Optional extracted convenience fields
  product_praise jsonb null,
  product_complaints jsonb null,
  quality_concerns jsonb null,
  purchase_motivations jsonb null,
  product_objections jsonb null,

  customer_service_issues jsonb null,
  shipping_fulfillment_issues jsonb null,
  refund_return_issues jsonb null,
  trust_reputation_risks jsonb null,
  positive_brand_experiences jsonb null,

  -- Raw / full AI response
  ai_content jsonb null,
  raw_output jsonb null,
  input_payload jsonb null,

  error_message text null,
  duration_ms integer null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_review_analysis_updated_at
before update on public.review_analysis
for each row
execute function public.set_updated_at();

-- =====================================================
-- 6. INDEXES
-- =====================================================

create index idx_research_sessions_session_id
on public.research_sessions(session_id);

create index idx_research_sessions_status
on public.research_sessions(status);

create index idx_research_sessions_created_at
on public.research_sessions(created_at desc);

create index idx_meta_analysis_session_id
on public.meta_analysis(session_id);

create index idx_meta_analysis_run_success
on public.meta_analysis(run_success);

create index idx_reddit_analysis_session_id
on public.reddit_analysis(session_id);

create index idx_reddit_analysis_run_success
on public.reddit_analysis(run_success);

create index idx_reddit_analysis_brand_sentiment
on public.reddit_analysis using gin (brand_sentiment);

create index idx_review_analysis_session_id
on public.review_analysis(session_id);

create index idx_review_analysis_run_success
on public.review_analysis(run_success);

create index idx_review_analysis_amazon_analysis
on public.review_analysis using gin (amazon_analysis);

create index idx_review_analysis_trustpilot_analysis
on public.review_analysis using gin (trustpilot_analysis);

create index idx_review_analysis_copywriting_insights
on public.review_analysis using gin (copywriting_insights);

-- =====================================================
-- 7. ENABLE REALTIME
-- =====================================================

alter publication supabase_realtime add table public.research_sessions;
alter publication supabase_realtime add table public.meta_analysis;
alter publication supabase_realtime add table public.reddit_analysis;
alter publication supabase_realtime add table public.review_analysis;