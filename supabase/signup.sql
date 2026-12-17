-- Customers sign in with mobile number only (no access code). Run after schema.sql and leads.sql (safe to re-run).
-- Known number -> signs in. New number -> becomes a customer (and a lead) automatically.

drop function if exists public.customer_login(text, text);

create or replace function public.customer_login(p_phone text, p_name text default '', p_type text default 'Consumer') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  nm text := left(trim(coalesce(p_name, '')), 120);
  typ text := case when p_type in ('Consumer', 'Technician', 'Reseller / Shop owner', 'Wholesale buyer') then p_type else 'Consumer' end;
  cid text;
  cdata jsonb;
  tok text;
  is_new boolean := false;
begin
  if length(digits) <> 10 or digits !~ '^[6-9]' then raise exception 'Please enter a valid 10-digit mobile number.'; end if;
  if (select count(*) from public.login_attempts where phone = digits and at > now() - interval '15 minutes') >= 8 then
    raise exception 'Too many tries. Please wait 15 minutes or contact the shop.';
  end if;
  insert into public.login_attempts (phone) values (digits);
  select id, data into cid, cdata from public.customers
  where right(regexp_replace(data->>'phone', '\D', '', 'g'), 10) = digits
  order by pos desc limit 1;
  if cid is null then
    if length(nm) < 2 then raise exception 'Please enter your name.'; end if;
    if (select count(*) from public.customers where (data->>'createdAt')::timestamptz > now() - interval '1 hour' and data->>'selfSignup' = 'true') >= 100 then
      raise exception 'Too many sign-ups right now. Please message us on WhatsApp.';
    end if;
    cid := 'cu-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
    insert into public.customers (id, data, pos) values (cid, jsonb_build_object(
      'id', cid, 'name', nm, 'phone', digits, 'city', '', 'type', typ, 'accessCode', '', 'active', true, 'expiresAt', null,
      'allowedCategoryIds', '[]'::jsonb, 'canSeePrices', false, 'canShare', false, 'lastSeenAt', now(), 'views', 0,
      'createdAt', now(), 'selfSignup', true), extract(epoch from now()) * 1000)
    returning data into cdata;
    is_new := true;
    perform public._new_lead(jsonb_build_object('name', nm, 'phone', digits, 'customerType', typ, 'source', 'Website sign-up',
      'requirement', 'Signed up on the website to browse the catalogue.'));
  else
    if not coalesce((cdata->>'active')::boolean, false) then raise exception 'Your access has been paused. Please contact the shop.'; end if;
    if cdata->>'expiresAt' is not null and (cdata->>'expiresAt')::timestamptz <= now() then raise exception 'Your access has expired. Please contact the shop.'; end if;
    update public.customers set data = jsonb_set(data, '{lastSeenAt}', to_jsonb(now())), updated_at = now() where id = cid;
  end if;
  tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.customer_sessions (token, customer_id) values (tok, cid);
  perform public._log(case when is_new then 'New customer signed up' else 'Customer signed in' end,
    format('%s (%s)', cdata->>'name', digits), 'Catalogue');
  return jsonb_build_object('token', tok, 'customerId', cid, 'isNew', is_new);
end $$;

revoke all on function public.customer_login(text, text, text) from public;
grant execute on function public.customer_login(text, text, text) to anon, authenticated;
