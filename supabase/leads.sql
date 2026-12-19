-- NOTE: lead_desk.sql replaces _new_lead and submit_lead below. If you re-run this file, run lead_desk.sql again after it.
-- Leads from the website. Run after schema.sql (safe to re-run).
-- 1) Every website enquiry also becomes a lead.  2) Visitors without access can send a requirement (submit_lead).

create or replace function public._new_lead(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  nid text := 'ld-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  n int;
  rec jsonb;
begin
  select coalesce(max(nullif(regexp_replace(data->>'number', '\D', '', 'g'), '')::int), 0) + 1 into n from public.leads;
  rec := jsonb_build_object(
    'id', nid, 'number', 'LD-' || lpad(n::text, 4, '0'),
    'name', left(coalesce(p->>'name', ''), 120), 'phone', left(coalesce(p->>'phone', ''), 20), 'city', left(coalesce(p->>'city', ''), 80),
    'customerType', coalesce(p->>'customerType', 'Consumer'), 'source', coalesce(p->>'source', 'Website form'),
    'requirement', left(coalesce(p->>'requirement', ''), 2000), 'status', 'new',
    'quotationSent', false, 'quoteAmount', null, 'quoteSentAt', null,
    'nextFollowUp', to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM-DD'),
    'assignedTo', '', 'lostReason', '', 'notes', '[]'::jsonb,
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
  if length(trim(coalesce(p_input->>'requirement', ''))) < 3 then raise exception 'Please tell us which part you need.'; end if;
  if (select count(*) from public.leads where data->>'createdBy' = 'Website' and right(regexp_replace(data->>'phone', '\D', '', 'g'), 10) = digits
      and (data->>'createdAt')::timestamptz > now() - interval '10 minutes') >= 3 then
    raise exception 'We already have your request. We will contact you soon.';
  end if;
  if (select count(*) from public.leads where data->>'createdBy' = 'Website' and (data->>'createdAt')::timestamptz > now() - interval '1 hour') >= 60 then
    raise exception 'Too many requests right now. Please message us on WhatsApp.';
  end if;
  rec := public._new_lead(jsonb_build_object('name', trim(p_input->>'name'), 'phone', digits, 'city', p_input->>'city',
    'customerType', p_input->>'customerType', 'requirement', trim(p_input->>'requirement'), 'source', 'Website form'));
  perform public._log('Lead received', format('%s from %s (website form)', rec->>'number', rec->>'name'), 'Website');
  return jsonb_build_object('number', rec->>'number');
end $$;

-- website enquiries: same as before, plus a lead
create or replace function public.create_enquiry(p_token text, p_input jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s jsonb := (select data from public.settings where id = 1);
  cust jsonb := public._session_customer(p_token);
  rec jsonb;
  new_id text := 'enq-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  n int;
  lead jsonb;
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
  lead := public._new_lead(jsonb_build_object(
    'name', rec->>'customerName', 'phone', rec->>'phone', 'city', rec->>'city', 'customerType', rec->>'customerType',
    'source', 'Website enquiry', 'enquiryId', new_id,
    'requirement', (rec->>'number') || ': ' || (select string_agg(format('%s (%s) × %s', i->>'name', i->>'sku', i->>'qty'), ', ') from jsonb_array_elements(rec->'items') i)
      || case when rec->>'note' <> '' then ' — “' || (rec->>'note') || '”' else '' end));
  perform public._log('Enquiry received', format('%s from %s (%s items) → %s', rec->>'number', rec->>'customerName', jsonb_array_length(rec->'items'), lead->>'number'), 'Catalogue');
  return rec;
end $$;

revoke all on function public._new_lead(jsonb) from public, anon, authenticated;
revoke all on function public.submit_lead(jsonb) from public;
grant execute on function public.submit_lead(jsonb) to anon, authenticated;
