-- ============================================================================
--  024 · Feature wave (Dec 2026): rashifal periods, AI explanations, premium,
--  onboarding interests, report storage.
--
--  Additive only. Nothing existing is altered or dropped: new tables, one new
--  nullable column on profiles, one private storage bucket. The app that is
--  live today reads none of it, so applying this ahead of the code is safe.
--  Undo: 024_feature_wave.down.sql.
-- ============================================================================

-- Rashifal for every period, every rashi, every language. Generated once per
-- (period, key, rashi, lang) by the server and cached here; everyone reads it.
--   daily   key = YYYY-MM-DD (IST)
--   weekly  key = YYYY-MM-DD of the Monday that starts the week (IST)
--   monthly key = YYYY-MM
--   yearly  key = YYYY
create table if not exists public.horoscope_periods (
  period     text not null check (period in ('daily', 'weekly', 'monthly', 'yearly')),
  period_key text not null,
  rashi      text not null,
  lang       text not null default 'en' check (lang in ('en', 'hi', 'ta', 'te', 'kn', 'bn', 'mr')),
  content    text not null,
  created_at timestamptz not null default now(),
  primary key (period, period_key, rashi, lang)
);
alter table public.horoscope_periods enable row level security;
drop policy if exists "horoscope periods public read" on public.horoscope_periods;
create policy "horoscope periods public read" on public.horoscope_periods
  for select to anon, authenticated using (true);

-- "Help me understand" answers, cached by the server so the same panchang day
-- or the same chart is explained once per language. Server (service role) only:
-- RLS on with no policy means no client can read or write it.
create table if not exists public.ai_explanations (
  cache_key  text primary key,
  kind       text not null check (kind in ('kundli', 'panchang')),
  lang       text not null,
  content    text not null,
  created_at timestamptz not null default now()
);
alter table public.ai_explanations enable row level security;

-- Premium. A product with price_inr NULL is free for everyone, which is how
-- every product ships: premium stays switched off until a price is set here.
create table if not exists public.premium_products (
  id          text primary key,
  title       text not null,
  description text,
  price_inr   integer check (price_inr is null or price_inr > 0),
  active      boolean not null default true,
  sort        integer not null default 0,
  updated_at  timestamptz not null default now()
);
alter table public.premium_products enable row level security;
drop policy if exists "premium products public read" on public.premium_products;
create policy "premium products public read" on public.premium_products
  for select to anon, authenticated using (true);

insert into public.premium_products (id, title, description, price_inr, sort) values
  ('kundli_report',     'Detailed Kundli report',      'Your full birth chart as a downloadable PDF report.', null, 1),
  ('transits_detailed', 'Detailed transit reading',    'What each transit and conjunction means for your rashi and for all twelve.', null, 2),
  ('muhurta',           'Kundli-based Muhurta',        'Auspicious dates chosen from your own birth chart and the panchang.', null, 3),
  ('matching',          'Kundli Matching',             'Ashtakoota Guna Milan, Mangal dosha and a downloadable compatibility report.', null, 4)
on conflict (id) do nothing;

-- One row per purchase attempt. Paid rows are the entitlement (lifetime, per
-- product). Written only by the server; a user may read their own.
create table if not exists public.premium_purchases (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  product_id     text not null references public.premium_products (id),
  order_no       text not null unique,
  amount         integer not null check (amount > 0),
  status         text not null default 'created' check (status in ('created', 'paid', 'failed')),
  rzp_order_id   text unique,
  rzp_payment_id text,
  paid_at        timestamptz,
  created_at     timestamptz not null default now()
);
create index if not exists premium_purchases_user_paid
  on public.premium_purchases (user_id, product_id) where status = 'paid';
alter table public.premium_purchases enable row level security;
drop policy if exists "own premium purchases read" on public.premium_purchases;
create policy "own premium purchases read" on public.premium_purchases
  for select to authenticated using (auth.uid() = user_id);

-- Onboarding interests (Kundli, mantra, temples, panchang...). Nullable, so
-- every existing profile row is untouched.
alter table public.profiles add column if not exists interests text[];

-- PDF reports are uploaded here by the server and handed out as short-lived
-- signed links (a link on another host opens in the phone's browser, which
-- can show and save a PDF; the app's WebView cannot). Private bucket.
insert into storage.buckets (id, name, public)
values ('reports', 'reports', false)
on conflict (id) do nothing;
