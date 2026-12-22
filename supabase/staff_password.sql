-- Passwords for staff (Super Admin, Admin, Sub Admin), set from Staff & Roles in the app.
-- Run once in Supabase → SQL Editor, after users.sql. Safe to re-run. Only the Super Admin can use these.

-- Creates the login for a staff member, or changes its password. p_id is the row on the staff list.
create or replace function public.set_staff_password(p_id text, p_password text) returns void
language plpgsql security definer set search_path = public as $$
declare
  cur jsonb;
  mail text;
  auth_id uuid;
begin
  if public.staff_role() is distinct from 'super_admin' then raise exception 'Only the Super Admin can set staff passwords.'; end if;
  if length(coalesce(p_password, '')) < 8 or octet_length(p_password) > 72 then raise exception 'The password must be 8 to 72 characters.'; end if;
  select data into cur from public.staff where id = p_id;
  if cur is null then raise exception 'This staff member was not found. Save them first.'; end if;
  if cur->>'role' = 'user' then raise exception 'Change this password on the Users page.'; end if;
  mail := lower(trim(coalesce(cur->>'email', '')));
  if mail !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'This staff member needs a valid email first.'; end if;

  select id into auth_id from auth.users where lower(email) = mail limit 1;
  if auth_id is null then
    auth_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', auth_id, 'authenticated', 'authenticated', mail, extensions.crypt(p_password, extensions.gen_salt('bf', 10)), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), auth_id, auth_id::text, 'email', jsonb_build_object('sub', auth_id::text, 'email', mail, 'email_verified', true), now(), now(), now());
  else
    update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
      email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = auth_id;
    -- signed out everywhere, except the device the Super Admin is using to change their own password
    delete from auth.sessions where user_id = auth_id and id::text is distinct from auth.jwt()->>'session_id';
  end if;
  perform public._log('Staff password set', cur->>'name', public.staff_name());
end $$;

-- Which staff members have a login (ids only), so the app can point out who cannot sign in yet.
create or replace function public.staff_with_login() returns text[]
language sql stable security definer set search_path = public as $$
  select case when public.staff_role() = 'super_admin' then coalesce((
    select array_agg(s.id) from public.staff s
    where exists (select 1 from auth.users u where lower(u.email) = lower(trim(s.data->>'email')) and u.email_confirmed_at is not null)), '{}') end
$$;

revoke all on function public.set_staff_password(text, text), public.staff_with_login() from public, anon;
grant execute on function public.set_staff_password(text, text), public.staff_with_login() to authenticated;
