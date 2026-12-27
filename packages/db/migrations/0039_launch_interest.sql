-- @file  packages/db/migrations/0039_launch_interest.sql
-- @area  Database
-- @what  Launch interest (owner, 27 Dec 2026): "I'm interested" taps while login and payments are coming soon, counted per kind (and per plan for payments), with an optional email to tell the visitor when it opens.
--
-- A visitor taps once per browser (the page remembers it). The IP address is stored only as a keyed hash so the admin
-- console can count unique visitors. An email is optional, needs the consent tick, and is kept once per kind (a second
-- tap with the same email only refreshes it). The app role may read; every write goes through record_interest().
-- Deleting an account also deletes interest rows with that account's email.

create table if not exists public.interest (
  id         bigserial primary key,
  kind       text not null check (kind in ('login', 'payments')),
  plan_id    text check (plan_id is null or plan_id in ('single', 'snapshot', 'progress', 'discipline')),
  region     text check (region is null or region in ('IN', 'GLOBAL')),
  email      citext check (email is null or char_length(email) <= 254),
  consent_at timestamptz,
  ip_hash    text,
  created_at timestamptz not null default now(),
  check (email is null or consent_at is not null),
  check (kind = 'payments' or plan_id is null)
);
create unique index if not exists interest_kind_email on public.interest (kind, email) where email is not null;
create index if not exists interest_created on public.interest (created_at);

-- One tap, or one tap with an email (consent given). Returns the row id.
create or replace function public.record_interest(p_kind text, p_plan text, p_region text, p_email text, p_ip_hash text)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if p_email is null then
    insert into interest (kind, plan_id, region, ip_hash) values (p_kind, p_plan, p_region, p_ip_hash) returning id into v_id;
  else
    insert into interest (kind, plan_id, region, email, consent_at, ip_hash) values (p_kind, p_plan, p_region, p_email, now(), p_ip_hash)
    on conflict (kind, email) where email is not null
      do update set plan_id = coalesce(excluded.plan_id, interest.plan_id), region = excluded.region, consent_at = now()
    returning id into v_id;
  end if;
  return v_id;
end $$;

create or replace function public.forget_interest_on_account_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from interest where email = old.email;
  return new;
end $$;
drop trigger if exists users_forget_interest on public.users;
create trigger users_forget_interest after update of status on public.users
  for each row when (new.status = 'deleted' and old.status is distinct from 'deleted')
  execute function public.forget_interest_on_account_delete();

-- ---------------------------------------------------------------- privileges
revoke all on public.interest from public;
revoke all on function public.record_interest(text, text, text, text, text), public.forget_interest_on_account_delete() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'lens_app') then
    grant select on public.interest to lens_app;                                  -- admin console counts and the owner's email list
    grant execute on function public.record_interest(text, text, text, text, text) to lens_app;
  end if;
end $$;
