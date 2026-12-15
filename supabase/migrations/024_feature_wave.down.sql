-- Undo for 024_feature_wave.sql. Removes only what 024 added.
-- Run the code rollback first (the app must stop reading these), then this.
--
-- The 'reports' bucket: Supabase refuses direct SQL deletes on storage tables,
-- so empty it first through the Storage API or the dashboard (Storage →
-- reports → select all → delete), then the bucket row below goes cleanly.

delete from storage.buckets where id = 'reports';

alter table public.profiles drop column if exists interests;

drop table if exists public.premium_purchases;
drop table if exists public.premium_products;
drop table if exists public.ai_explanations;
drop table if exists public.horoscope_periods;
