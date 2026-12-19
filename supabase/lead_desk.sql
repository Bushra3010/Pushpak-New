-- Lead desk: photos & documents on leads, lead assignment by enquiry type, hidden mobile numbers.
-- Run once in Supabase → SQL Editor, after schema.sql, leads.sql, signup.sql and fast_load.sql. Safe to re-run.
-- This file replaces _new_lead and submit_lead (from leads.sql) and admin_data (from fast_load.sql):
-- if you ever run those two files again, run this one again after them.

-- ---------- 1) photos and documents attached to leads ----------
-- A private bucket: files open only for signed-in staff (the app asks for a short-lived link each time).
insert into storage.buckets (id, name, public, file_size_limit)
values ('lead-files', 'lead-files', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

drop policy if exists "lead-files staff insert" on storage.objects;
drop policy if exists "lead-files staff update" on storage.objects;
drop policy if exists "lead-files staff delete" on storage.objects;
drop policy if exists "lead-files staff read" on storage.objects;
create policy "lead-files staff insert" on storage.objects for insert to authenticated with check (bucket_id = 'lead-files' and public.is_staff());
create policy "lead-files staff update" on storage.objects for update to authenticated using (bucket_id = 'lead-files' and public.is_staff());
create policy "lead-files staff delete" on storage.objects for delete to authenticated using (bucket_id = 'lead-files' and public.is_staff());
create policy "lead-files staff read" on storage.objects for select to authenticated using (bucket_id = 'lead-files' and public.is_staff());

-- ---------- 2) mobile numbers hidden from chosen staff ----------
-- false only for a signed-in staff member (not Super Admin) whose "Can see customer mobile numbers" is switched off.
create or replace function public.can_see_lead_phones() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select data->>'role' = 'super_admin' or coalesce((data->>'seeLeadPhones')::boolean, true)
    from public.staff
    where lower(data->>'email') = lower(coalesce(auth.jwt()->>'email', ''))
      and coalesce((data->>'active')::boolean, false)
    limit 1), true)
$$;

create or replace function public._mask_phone(p text) returns text
language sql immutable as $$ select '••••••' || right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 4) $$;

-- Staff who cannot see the numbers get them masked, so their saves must never overwrite the real number.
create or replace function public._keep_phone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.can_see_lead_phones() and old.data ? 'phone' then
    new.data := jsonb_set(new.data, '{phone}', old.data->'phone');
  end if;
  return new;
end $$;
drop trigger if exists keep_phone on public.leads;
create trigger keep_phone before update on public.leads for each row execute function public._keep_phone();
drop trigger if exists keep_phone on public.enquiries;
create trigger keep_phone before update on public.enquiries for each row execute function public._keep_phone();

-- Everything the admin panel needs in one request; lead and enquiry mobiles are masked for staff who may not see them.
create or replace function public.admin_data() returns jsonb
language sql stable security invoker set search_path = public as $$
  select case when public.is_staff() then jsonb_build_object(
    'categories', coalesce((select jsonb_agg(data order by pos) from public.categories), '[]'),
    'brands',     coalesce((select jsonb_agg(data order by pos) from public.brands), '[]'),
    'products',   coalesce((select jsonb_agg(data order by pos desc) from public.products), '[]'),
    'movements',  coalesce((select jsonb_agg(data order by pos desc) from public.movements), '[]'),
    'enquiries',  coalesce((select jsonb_agg(case when public.can_see_lead_phones() then data
                    else data || jsonb_build_object('phone', public._mask_phone(data->>'phone')) end order by pos desc) from public.enquiries), '[]'),
    'leads',      coalesce((select jsonb_agg(case when public.can_see_lead_phones() then data
                    else data || jsonb_build_object('phone', public._mask_phone(data->>'phone')) end order by pos desc) from public.leads), '[]'),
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
revoke all on function public.can_see_lead_phones(), public._mask_phone(text) from public, anon;
grant execute on function public.can_see_lead_phones(), public._mask_phone(text) to authenticated;

-- ---------- 3) website leads: enquiry type, and assigned to the staff member who handles that type ----------
create or replace function public._new_lead(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  nid text := 'ld-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  n int;
  rec jsonb;
  etype text := case when p->>'enquiryType' in ('Spare Parts', 'Air Conditioner (AC)', 'Service / Repair', 'Installation', 'Other Enquiry')
                     then p->>'enquiryType' else 'Spare Parts' end;
  owner text;
begin
  select data->>'name' into owner from public.staff
    where coalesce((data->>'active')::boolean, false) and coalesce(data->'leadTypes', '[]'::jsonb) ? etype
    order by pos limit 1;
  select coalesce(max(nullif(regexp_replace(data->>'number', '\D', '', 'g'), '')::int), 0) + 1 into n from public.leads;
  rec := jsonb_build_object(
    'id', nid, 'number', 'LD-' || lpad(n::text, 4, '0'),
    'name', left(coalesce(p->>'name', ''), 120), 'phone', left(coalesce(p->>'phone', ''), 20), 'city', left(coalesce(p->>'city', ''), 80),
    'customerType', coalesce(p->>'customerType', ''), 'source', coalesce(p->>'source', 'Website form'),
    'enquiryType', etype, 'productCategory', '', 'priority', 'Normal', 'remarks', '', 'files', '[]'::jsonb,
    'requirement', left(coalesce(p->>'requirement', ''), 2000), 'status', 'new',
    'quotationSent', false, 'quoteAmount', null, 'quoteSentAt', null,
    'nextFollowUp', to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM-DD'),
    'assignedTo', coalesce(owner, ''), 'lostReason', '', 'notes', '[]'::jsonb,
    'createdAt', now(), 'updatedAt', now(), 'closedAt', null, 'createdBy', 'Website')
    || case when p ? 'enquiryId' then jsonb_build_object('enquiryId', p->>'enquiryId') else '{}'::jsonb end;
  insert into public.leads (id, data) values (nid, rec);
  return rec;
end $$;

-- a visitor who is not an approved customer yet leaves their requirement
create or replace function public.submit_lead(p_input jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  digits text := right(regexp_replace(coalesce(p_input->>'phone', ''), '\D', '', 'g'), 10);
  rec jsonb;
begin
  if length(digits) < 10 then raise exception 'Please enter a 10-digit mobile number.'; end if;
  if length(trim(coalesce(p_input->>'name', ''))) < 2 then raise exception 'Please enter your name.'; end if;
  if length(trim(coalesce(p_input->>'requirement', ''))) < 3 then raise exception 'Please tell us what you need.'; end if;
  if (select count(*) from public.leads where data->>'createdBy' = 'Website' and right(regexp_replace(data->>'phone', '\D', '', 'g'), 10) = digits
      and (data->>'createdAt')::timestamptz > now() - interval '10 minutes') >= 3 then
    raise exception 'We already have your request. We will contact you soon.';
  end if;
  if (select count(*) from public.leads where data->>'createdBy' = 'Website' and (data->>'createdAt')::timestamptz > now() - interval '1 hour') >= 60 then
    raise exception 'Too many requests right now. Please message us on WhatsApp.';
  end if;
  rec := public._new_lead(jsonb_build_object('name', trim(p_input->>'name'), 'phone', digits, 'city', p_input->>'city',
    'customerType', left(coalesce(p_input->>'customerType', ''), 60), 'enquiryType', p_input->>'enquiryType',
    'requirement', trim(p_input->>'requirement'), 'source', 'Website form'));
  perform public._log('Lead received', format('%s from %s (website form)', rec->>'number', rec->>'name'), 'Website');
  return jsonb_build_object('number', rec->>'number');
end $$;

revoke all on function public._new_lead(jsonb) from public, anon, authenticated;
revoke all on function public.submit_lead(jsonb) from public;
grant execute on function public.submit_lead(jsonb) to anon, authenticated;
