-- User management and lead transfer.
-- Run once in Supabase → SQL Editor, after schema.sql, leads.sql, signup.sql, spin360.sql, fast_load.sql and lead_desk.sql. Safe to re-run.
-- If you ever run schema.sql, fast_load.sql or lead_desk.sql again, run this file again after them.
--
-- A "user" is a staff row with role 'user'. The Super Admin or an Admin creates the login (ID + password) inside the app.
-- A user can read and update only the leads assigned to them. Everything else (items, customers, enquiries, other
-- people's leads, other staff) is closed to them here in the database, not just hidden on the screen.

-- ---------- 1) who is signed in ----------
-- is_staff() opens every table, so it must be false for a user.
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.staff_role() in ('super_admin', 'admin', 'sub_admin'), false)
$$;

create or replace function public.staff_name() returns text
language sql stable security definer set search_path = public as $$
  select data->>'name' from public.staff
  where lower(data->>'email') = lower(coalesce(auth.jwt()->>'email', ''))
    and coalesce((data->>'active')::boolean, false)
  limit 1
$$;
revoke all on function public.staff_name() from public, anon;
grant execute on function public.staff_name() to authenticated;

-- ---------- 2) what a user may open ----------
drop policy if exists user_own_read on public.leads;
drop policy if exists user_own_insert on public.leads;
drop policy if exists user_own_update on public.leads;
create policy user_own_read on public.leads for select to authenticated
  using ((select public.staff_role()) = 'user' and data->>'assignedTo' = (select public.staff_name()));
-- the app saves with "insert or update", which needs this policy too; really new leads are refused by the trigger below
create policy user_own_insert on public.leads for insert to authenticated
  with check ((select public.staff_role()) = 'user' and data->>'assignedTo' = (select public.staff_name()));
create policy user_own_update on public.leads for update to authenticated
  using ((select public.staff_role()) = 'user' and data->>'assignedTo' = (select public.staff_name()))
  with check ((select public.staff_role()) = 'user' and data->>'assignedTo' = (select public.staff_name()));

drop policy if exists user_self_read on public.staff;
create policy user_self_read on public.staff for select to authenticated
  using ((select public.staff_role()) = 'user' and lower(data->>'email') = lower(coalesce(auth.jwt()->>'email', '')));

drop policy if exists user_settings_read on public.settings;
create policy user_settings_read on public.settings for select to authenticated using ((select public.staff_role()) = 'user');

drop policy if exists user_own_activity_read on public.activity;
drop policy if exists user_own_activity_insert on public.activity;
create policy user_own_activity_read on public.activity for select to authenticated
  using ((select public.staff_role()) = 'user' and data->>'user' = (select public.staff_name()));
create policy user_own_activity_insert on public.activity for insert to authenticated
  with check ((select public.staff_role()) = 'user' and data->>'user' = (select public.staff_name()));

-- photos and documents: only those of their own leads (files are stored as <lead id>/<file>)
create or replace function public._my_lead(p_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.staff_role() = 'user'
    and exists (select 1 from public.leads where id = p_id and data->>'assignedTo' = public.staff_name())
$$;
revoke all on function public._my_lead(text) from public, anon;
grant execute on function public._my_lead(text) to authenticated;
drop policy if exists "lead-files user read" on storage.objects;
drop policy if exists "lead-files user insert" on storage.objects;
drop policy if exists "lead-files user delete" on storage.objects;
create policy "lead-files user read" on storage.objects for select to authenticated using (bucket_id = 'lead-files' and public._my_lead(split_part(name, '/', 1)));
create policy "lead-files user insert" on storage.objects for insert to authenticated with check (bucket_id = 'lead-files' and public._my_lead(split_part(name, '/', 1)));
create policy "lead-files user delete" on storage.objects for delete to authenticated using (bucket_id = 'lead-files' and public._my_lead(split_part(name, '/', 1)));

-- A user works on a lead but cannot add one or change its number or origin.
-- Not security definer on purpose: current_user is 'authenticated' only for direct saves from the app,
-- so leads arriving through the website functions are never touched.
create or replace function public._user_lead_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user <> 'authenticated' or public.staff_role() is distinct from 'user' then return new; end if;
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.leads where id = new.id) then
      raise exception 'This lead is not with you any more, or you are not allowed to add leads.';
    end if;
  else
    new.data := new.data || jsonb_build_object('id', old.id, 'number', old.data->'number', 'source', old.data->'source',
      'createdAt', old.data->'createdAt', 'createdBy', old.data->'createdBy');
  end if;
  return new;
end $$;
drop trigger if exists user_lead_guard on public.leads;
create trigger user_lead_guard before insert or update on public.leads for each row execute function public._user_lead_guard();

-- ---------- 3) names ----------
-- Leads are assigned by name, so two people may not share a name, and a renamed person keeps their leads.
create or replace function public._staff_name_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  nm text := trim(coalesce(new.data->>'name', ''));
  old_name text := (select data->>'name' from public.staff where id = new.id);
begin
  new.data := jsonb_set(new.data, '{name}', to_jsonb(nm));
  if old_name is not distinct from nm then return new; end if;
  if exists (select 1 from public.staff where id <> new.id and lower(trim(data->>'name')) = lower(nm)) then
    raise exception 'Another staff member or user is already called "%". Please use a different name.', nm;
  end if;
  if new.data->>'role' = 'user' and exists (select 1 from public.leads where data->>'assignedTo' = nm) then
    raise exception 'Some old leads are still in the name "%". Transfer those leads first, or use a different name.', nm;
  end if;
  return new;
end $$;
drop trigger if exists staff_name_guard on public.staff;
create trigger staff_name_guard before insert or update on public.staff for each row execute function public._staff_name_guard();

create or replace function public._staff_renamed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(old.data->>'name', '') <> '' and old.data->>'name' <> new.data->>'name' then
    update public.leads set data = jsonb_set(data, '{assignedTo}', new.data->'name'), updated_at = now()
    where data->>'assignedTo' = old.data->>'name';
  end if;
  return null;
end $$;
drop trigger if exists staff_renamed on public.staff;
create trigger staff_renamed after update on public.staff for each row execute function public._staff_renamed();

-- ---------- 4) create / change / remove a user ----------
-- p: id (empty for a new user), name, email (login), phone, active. p_password: needed for a new user; otherwise only to reset it.
create or replace function public.save_user(p jsonb, p_password text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me text := public.staff_name();
  sid text := nullif(p->>'id', '');
  cur jsonb;
  rec jsonb;
  mail text;
  pw text := nullif(p_password, '');
  auth_id uuid;
begin
  if coalesce(public.staff_role() not in ('super_admin', 'admin'), true) then raise exception 'Only an Admin can manage users.'; end if;
  if length(trim(coalesce(p->>'name', ''))) < 2 then raise exception 'Enter the user''s name.'; end if;
  if pw is not null and (length(pw) < 8 or octet_length(pw) > 72) then raise exception 'The password must be 8 to 72 characters.'; end if;

  if sid is null then
    mail := lower(trim(coalesce(p->>'email', '')));
    if mail !~ '^[a-z0-9][a-z0-9._+-]*@[a-z0-9-]+(\.[a-z0-9-]+)+$' then raise exception 'The user ID may have only letters, numbers, dot, dash and underscore.'; end if;
    if pw is null then raise exception 'Set a password for the new user.'; end if;
    if exists (select 1 from public.staff where lower(data->>'email') = mail) or exists (select 1 from auth.users where lower(email) = mail) then
      raise exception 'This user ID is already taken. Please choose another.';
    end if;
    auth_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', auth_id, 'authenticated', 'authenticated', mail, extensions.crypt(pw, extensions.gen_salt('bf', 10)), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), auth_id, auth_id::text, 'email', jsonb_build_object('sub', auth_id::text, 'email', mail, 'email_verified', true), now(), now(), now());
    sid := 'st-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
    cur := jsonb_build_object('id', sid, 'email', mail, 'role', 'user', 'lastLoginAt', null, 'createdAt', now());
  else
    select data into cur from public.staff where id = sid for update;
    if cur is null then raise exception 'This user no longer exists.'; end if;
    if cur->>'role' <> 'user' then raise exception 'This is a staff account. Change it on Staff & Roles.'; end if;
    if pw is not null then
      update auth.users set encrypted_password = extensions.crypt(pw, extensions.gen_salt('bf', 10)), updated_at = now()
      where lower(email) = lower(cur->>'email') returning id into auth_id;
      if auth_id is null then raise exception 'No login was found for this user. Remove the user and create it again.'; end if;
      delete from auth.sessions where user_id = auth_id; -- signed out on every device
    end if;
  end if;

  rec := cur || jsonb_build_object('name', trim(p->>'name'), 'phone', left(coalesce(p->>'phone', ''), 20),
    'active', coalesce((p->>'active')::boolean, true));
  insert into public.staff (id, data) values (sid, rec) on conflict (id) do update set data = excluded.data, updated_at = now();
  perform public._log(case when p->>'id' is null or p->>'id' = '' then 'User created' when pw is not null then 'User password changed' else 'User updated' end,
    rec->>'name', me);
  return rec;
end $$;

-- Removes the login. Their leads are kept and become unassigned.
create or replace function public.delete_user(p_id text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me text := public.staff_name();
  cur jsonb;
begin
  if coalesce(public.staff_role() not in ('super_admin', 'admin'), true) then raise exception 'Only an Admin can manage users.'; end if;
  select data into cur from public.staff where id = p_id for update;
  if cur is null then return; end if;
  if cur->>'role' <> 'user' then raise exception 'This is a staff account. Remove it on Staff & Roles.'; end if;
  update public.leads set data = jsonb_set(data, '{assignedTo}', '""'), updated_at = now() where data->>'assignedTo' = cur->>'name';
  delete from public.staff where id = p_id;
  delete from auth.users where lower(email) = lower(cur->>'email');
  perform public._log('User removed', cur->>'name', me);
end $$;

-- ---------- 5) lead transfer ----------
-- Changes only the owner (and adds a line to the history), so notes saved by the user at the same moment are never lost.
create or replace function public.transfer_leads(p_ids text[], p_to text) returns int
language plpgsql security definer set search_path = public as $$
declare
  me text := public.staff_name();
  dest text := coalesce(p_to, '');
  n int;
begin
  if not public.is_staff() then raise exception 'You are not allowed to transfer leads.'; end if;
  if dest <> '' and not exists (select 1 from public.staff where data->>'name' = dest and coalesce((data->>'active')::boolean, false)) then
    raise exception 'This person is not active any more. Please choose someone else.';
  end if;
  update public.leads set updated_at = now(), data = data || jsonb_build_object('assignedTo', dest, 'updatedAt', now(),
    'notes', jsonb_build_array(jsonb_build_object('id', 'ln-' || replace(gen_random_uuid()::text, '-', ''), 'at', now(), 'by', me,
      'text', case when dest = '' then 'Unassigned' else 'Transferred to ' || dest end)) || coalesce(data->'notes', '[]'::jsonb))
  where id = any(p_ids) and coalesce(data->>'assignedTo', '') <> dest;
  get diagnostics n = row_count;
  if n > 0 then perform public._log('Leads transferred', format('%s lead(s) → %s', n, coalesce(nullif(dest, ''), 'Unassigned')), me); end if;
  return n;
end $$;

revoke all on function public.save_user(jsonb, text), public.delete_user(text), public.transfer_leads(text[], text) from public, anon;
grant execute on function public.save_user(jsonb, text), public.delete_user(text), public.transfer_leads(text[], text) to authenticated;
revoke all on function public._staff_name_guard(), public._staff_renamed() from public, anon, authenticated;

-- ---------- 6) first load ----------
-- Same as in lead_desk.sql, but also answers a user; row level security decides which rows they get.
create or replace function public.admin_data() returns jsonb
language sql stable security invoker set search_path = public as $$
  select case when public.staff_role() is not null then jsonb_build_object(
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
