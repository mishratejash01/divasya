-- ============================================================================
--  029 · Complete Kundli report (paid, written by AI from the engine's facts)
--  Product kundli_complete at ₹1, and one row per report. The server (service
--  role) creates and advances rows through /api/kundli-report/*; a signed-in
--  user may only read their own. PDFs live in the private 'reports' bucket
--  (created in 024) under complete/<user_id>/<report_id>.pdf.
-- ============================================================================

insert into public.premium_products (id, title, description, price_inr, active, sort) values
  ('kundli_complete', 'Complete Kundli report',
   'A complete written reading of your birth chart: charts, planets, houses, career, love, health, planet periods, the next 12 months, doshas, yogas and remedies, as a PDF of about 60 pages.',
   1, true, 5)
on conflict (id) do update set
  title = excluded.title, description = excluded.description,
  price_inr = excluded.price_inr, active = excluded.active, sort = excluded.sort, updated_at = now();

create table if not exists public.kundli_reports (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  input        jsonb not null,
  input_hash   text not null,
  status       text not null default 'queued'
               check (status in ('queued', 'writing', 'rendering', 'done', 'failed')),
  stage        text not null default 'chart'
               check (stage in ('chart', 'planets', 'timeline', 'remedies', 'pdf')),
  progress     integer not null default 0 check (progress between 0 and 100),
  sections     jsonb not null default '{}'::jsonb,
  pdf_path     text,
  error        text,
  -- step lock: a /step call owns the row until locked_until
  lock_token   uuid,
  locked_until timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists kundli_reports_user_created on public.kundli_reports (user_id, created_at desc);
create index if not exists kundli_reports_user_hash on public.kundli_reports (user_id, input_hash);

alter table public.kundli_reports enable row level security;
drop policy if exists "own kundli reports read" on public.kundli_reports;
create policy "own kundli reports read" on public.kundli_reports
  for select to authenticated using (auth.uid() = user_id);
-- no insert / update / delete policies: only the service role writes
