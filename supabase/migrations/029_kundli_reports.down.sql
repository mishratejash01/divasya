-- Reverses 029. Remove PDFs under reports/complete/ from the dashboard first if wanted.
drop table if exists public.kundli_reports;
delete from public.premium_products where id = 'kundli_complete'
  and not exists (select 1 from public.premium_purchases where product_id = 'kundli_complete');
