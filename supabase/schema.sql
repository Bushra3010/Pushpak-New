-- Pushpak catalogue — Supabase schema.
-- Run once in Supabase → SQL Editor. Safe to re-run (drops and recreates policies and functions, keeps data).
--
-- Model: each collection is a table of (id, data jsonb). The app keeps the same shapes it used in demo mode.
-- Staff sign in with Supabase Auth (email + password); a signed-in user counts as staff only if their email
-- is in the staff table and active. Customers never get table access: they use the security-definer
-- functions at the bottom, which check their session token and hide cost prices and access codes.

-- ---------- tables ----------
do $$
declare t text;
begin
  foreach t in array array['categories','brands','products','movements','enquiries','leads','staff','customers','shares','guides','activity'] loop
    execute format('create table if not exists public.%I (
      id text primary key,
      data jsonb not null,
      pos double precision not null default (extract(epoch from clock_timestamp()) * 1000),
      updated_at timestamptz not null default now()
    )', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create table if not exists public.settings (id int primary key default 1 check (id = 1), data jsonb not null, updated_at timestamptz not null default now());
alter table public.settings enable row level security;

create table if not exists public.customer_sessions (
  token text primary key,
  customer_id text not null references public.customers(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.customer_sessions enable row level security; -- no policies: only the functions below touch it

create table if not exists public.login_attempts (id bigserial primary key, phone text not null, at timestamptz not null default now());
alter table public.login_attempts enable row level security;
create index if not exists login_attempts_phone_at on public.login_attempts (phone, at);

-- ---------- who is signed in ----------
create or replace function public.staff_role() returns text
language sql stable security definer set search_path = public as $$
  select data->>'role' from public.staff
  where lower(data->>'email') = lower(coalesce(auth.jwt()->>'email', ''))
    and coalesce((data->>'active')::boolean, false)
  limit 1
$$;
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.staff_role() in ('super_admin', 'admin', 'sub_admin'), false) $$; -- not role 'user': see users.sql

-- ---------- row level security ----------
do $$
declare t text;
begin
  foreach t in array array['categories','brands','products','movements','enquiries','leads','customers','shares','guides','activity'] loop
    execute format('drop policy if exists staff_all on public.%I', t);
    execute format('create policy staff_all on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $$;

-- staff list and company settings: every staff member can read, only the Super Admin can change
drop policy if exists staff_read on public.staff;
drop policy if exists staff_write on public.staff;
create policy staff_read on public.staff for select to authenticated using (public.is_staff());
create policy staff_write on public.staff for all to authenticated using (public.staff_role() = 'super_admin') with check (public.staff_role() = 'super_admin');
drop policy if exists settings_read on public.settings;
drop policy if exists settings_write on public.settings;
create policy settings_read on public.settings for select to authenticated using (public.is_staff());
create policy settings_write on public.settings for all to authenticated using (public.staff_role() = 'super_admin') with check (public.staff_role() = 'super_admin');

-- ---------- helpers for customer functions ----------
create or replace function public._log(p_action text, p_detail text, p_user text) returns void
language plpgsql security definer set search_path = public as $$
declare nid text := 'ac-' || replace(gen_random_uuid()::text, '-', '');
begin
  insert into public.activity (id, data)
  values (nid, jsonb_build_object('id', nid, 'at', now(), 'user', p_user, 'action', p_action, 'detail', p_detail));
end $$;

-- the customer behind a session token, if their access is still valid (sessions last 60 days)
create or replace function public._session_customer(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select c.data from public.customer_sessions s join public.customers c on c.id = s.customer_id
  where p_token is not null and s.token = p_token and s.created_at > now() - interval '60 days'
    and coalesce((c.data->>'active')::boolean, false)
    and (c.data->>'expiresAt' is null or (c.data->>'expiresAt')::timestamptz > now())
$$;

-- ---------- functions customers call ----------
create or replace function public.customer_login(p_phone text, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  c record;
  tok text;
begin
  if (select count(*) from public.login_attempts where phone = digits and at > now() - interval '15 minutes') >= 8 then
    raise exception 'Too many tries. Please wait 15 minutes or contact the shop.';
  end if;
  select id, data into c from public.customers
  where right(regexp_replace(data->>'phone', '\D', '', 'g'), 10) = digits and data->>'accessCode' = trim(coalesce(p_code, ''))
  limit 1;
  if c.id is null then
    insert into public.login_attempts (phone) values (digits);
    raise exception 'Mobile number or access code is wrong';
  end if;
  if not coalesce((c.data->>'active')::boolean, false) then raise exception 'Your access has been paused. Please contact the shop.'; end if;
  if c.data->>'expiresAt' is not null and (c.data->>'expiresAt')::timestamptz <= now() then raise exception 'Your access has expired. Please contact the shop.'; end if;
  delete from public.login_attempts where phone = digits;
  tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.customer_sessions (token, customer_id) values (tok, c.id);
  update public.customers set data = jsonb_set(data, '{lastSeenAt}', to_jsonb(now())), updated_at = now() where id = c.id;
  perform public._log('Customer signed in', format('%s (%s)', c.data->>'name', c.data->>'phone'), 'Catalogue');
  return jsonb_build_object('token', tok, 'customerId', c.id);
end $$;

create or replace function public.customer_logout(p_token text) returns void
language sql security definer set search_path = public as $$ delete from public.customer_sessions where token = p_token $$;

-- everything the catalogue needs, filtered for this customer (or just the shop details when not signed in)
create or replace function public.catalogue_data(p_token text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  s jsonb := (select data from public.settings where id = 1);
  cust jsonb := public._session_customer(p_token);
  allowed jsonb;
  prices boolean;
  shared_ids text[] := '{}';
  cats jsonb := coalesce((select jsonb_agg(data order by pos) from public.categories where coalesce((data->>'active')::boolean, true)), '[]');
begin
  if cust is null and coalesce((s->>'requireCatalogueLogin')::boolean, true) then
    return jsonb_build_object('settings', s, 'categories', cats, 'customer', null);
  end if;
  allowed := coalesce(cust->'allowedCategoryIds', '[]');
  prices := coalesce((s->>'showPricesInCatalogue')::boolean, true) and (cust is null or coalesce((cust->>'canSeePrices')::boolean, true));
  if cust is not null then
    select coalesce(array_agg(distinct pid), '{}') into shared_ids from (
      select jsonb_array_elements_text(sh.data->'refIds') as pid from public.shares sh
      where sh.data->>'recipientId' = cust->>'id' and sh.data->>'scope' in ('product', 'photo', 'selection')
      union all
      select p.id from public.shares sh join public.products p
        on (sh.data->>'scope' = 'category' and p.data->>'categoryId' = sh.data->'refIds'->>0)
        or (sh.data->>'scope' = 'brand' and p.data->>'brand' = sh.data->'refIds'->>0)
      where sh.data->>'recipientId' = cust->>'id'
    ) x;
  end if;
  return jsonb_build_object(
    'settings', s,
    'categories', cats,
    'brands', coalesce((select jsonb_agg(data order by pos) from public.brands), '[]'),
    'products', coalesce((
      select jsonb_agg((p.data - 'costPrice') || case when prices then '{}'::jsonb else jsonb_build_object('sellingPrice', null) end order by p.pos desc)
      from public.products p
      where p.data->>'status' = 'active'
        and (p.id = any(shared_ids) or (
          exists (select 1 from public.categories c where c.id = p.data->>'categoryId' and coalesce((c.data->>'active')::boolean, true))
          and (jsonb_array_length(allowed) = 0 or allowed ? (p.data->>'categoryId'))))
    ), '[]'),
    'guides', coalesce((select jsonb_agg(data order by pos desc) from public.guides where data->>'status' = 'published'), '[]'),
    'customer', case when cust is null then null else cust - 'accessCode' end,
    'shares', coalesce((select jsonb_agg(data order by pos desc) from public.shares where cust is not null and data->>'recipientId' = cust->>'id'), '[]')
  );
end $$;

create or replace function public.create_enquiry(p_token text, p_input jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s jsonb := (select data from public.settings where id = 1);
  cust jsonb := public._session_customer(p_token);
  rec jsonb;
  new_id text := 'enq-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  n int;
begin
  if cust is null and coalesce((s->>'requireCatalogueLogin')::boolean, true) then raise exception 'Please sign in again.'; end if;
  if jsonb_array_length(coalesce(p_input->'items', '[]')) = 0 then raise exception 'Your list is empty.'; end if;
  select coalesce(max(nullif(regexp_replace(data->>'number', '\D', '', 'g'), '')::int), 0) + 1 into n from public.enquiries;
  rec := jsonb_build_object(
    'id', new_id, 'number', 'ENQ-' || lpad(n::text, 4, '0'), 'status', 'new', 'createdAt', now(),
    'customerName', left(coalesce(p_input->>'customerName', ''), 120), 'phone', left(coalesce(p_input->>'phone', ''), 20),
    'city', left(coalesce(p_input->>'city', ''), 80), 'customerType', coalesce(p_input->>'customerType', 'Consumer'),
    'note', left(coalesce(p_input->>'note', ''), 1000), 'items', p_input->'items');
  insert into public.enquiries (id, data) values (new_id, rec);
  perform public._log('Enquiry received', format('%s from %s (%s items)', rec->>'number', rec->>'customerName', jsonb_array_length(rec->'items')), 'Catalogue');
  return rec;
end $$;

create or replace function public.open_share(p_token text, p_share_id text) returns void
language sql security definer set search_path = public as $$
  update public.shares
  set data = data || jsonb_build_object('views', coalesce((data->>'views')::int, 0) + 1, 'lastOpenedAt', now()), updated_at = now()
  where id = p_share_id and data->>'recipientId' = public._session_customer(p_token)->>'id'
$$;

create or replace function public.track_view(p_token text) returns void
language sql security definer set search_path = public as $$
  update public.customers
  set data = data || jsonb_build_object('views', coalesce((data->>'views')::int, 0) + 1, 'lastSeenAt', now()), updated_at = now()
  where id = public._session_customer(p_token)->>'id'
$$;

-- ---------- who may call what ----------
revoke all on function public._log(text, text, text), public._session_customer(text) from public, anon, authenticated;
revoke all on function public.customer_login(text, text), public.customer_logout(text), public.catalogue_data(text),
  public.create_enquiry(text, jsonb), public.open_share(text, text), public.track_view(text) from public;
grant execute on function public.customer_login(text, text), public.customer_logout(text), public.catalogue_data(text),
  public.create_enquiry(text, jsonb), public.open_share(text, text), public.track_view(text) to anon, authenticated;
grant execute on function public.staff_role(), public.is_staff() to authenticated;

-- table privileges: signed-in users may use the tables (row level security above decides which rows);
-- visitors (anon) get nothing directly; the two internal tables are reachable only through the functions
grant select, insert, update, delete on public.categories, public.brands, public.products, public.movements, public.enquiries,
  public.leads, public.staff, public.customers, public.shares, public.guides, public.activity, public.settings to authenticated;
revoke all on public.categories, public.brands, public.products, public.movements, public.enquiries,
  public.leads, public.staff, public.customers, public.shares, public.guides, public.activity, public.settings from anon;
revoke all on public.customer_sessions, public.login_attempts from anon, authenticated;
