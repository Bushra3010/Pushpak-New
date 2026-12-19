-- NOTE: lead_desk.sql replaces admin_data below (it hides mobile numbers from chosen staff). If you re-run this file, run lead_desk.sql again after it.
-- Faster admin start: everything the admin panel needs in one request (row level security still applies). Safe to re-run.
create or replace function public.admin_data() returns jsonb
language sql stable security invoker set search_path = public as $$
  select case when public.is_staff() then jsonb_build_object(
    'categories', coalesce((select jsonb_agg(data order by pos) from public.categories), '[]'),
    'brands',     coalesce((select jsonb_agg(data order by pos) from public.brands), '[]'),
    'products',   coalesce((select jsonb_agg(data order by pos desc) from public.products), '[]'),
    'movements',  coalesce((select jsonb_agg(data order by pos desc) from public.movements), '[]'),
    'enquiries',  coalesce((select jsonb_agg(data order by pos desc) from public.enquiries), '[]'),
    'leads',      coalesce((select jsonb_agg(data order by pos desc) from public.leads), '[]'),
    'staff',      coalesce((select jsonb_agg(data order by pos) from public.staff), '[]'),
    'customers',  coalesce((select jsonb_agg(data order by pos desc) from public.customers), '[]'),
    'shares',     coalesce((select jsonb_agg(data order by pos desc) from public.shares), '[]'),
    'guides',     coalesce((select jsonb_agg(data order by pos desc) from public.guides), '[]'),
    'activity',   coalesce((select jsonb_agg(data order by pos desc) from (select data, pos from public.activity order by pos desc limit 300) a), '[]'),
    'settings',   (select data from public.settings where id = 1)
  ) end
$$;
revoke all on function public.admin_data() from public, anon;
grant execute on function public.admin_data() to authenticated;
