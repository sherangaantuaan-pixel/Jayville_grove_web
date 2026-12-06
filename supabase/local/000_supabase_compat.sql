-- ════════════════════════════════════════════════════════════════════════════
--  LOCAL DEVELOPMENT / TEST ONLY — never apply to Supabase.
--  Recreates the small part of Supabase's platform the schema depends on
--  (auth.users, auth.uid(), the anon/authenticated roles) so migrations and
--  Row Level Security behave identically on local PGlite.
-- ════════════════════════════════════════════════════════════════════════════

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;

create schema if not exists auth;

create table if not exists auth.users (
  id     uuid primary key default gen_random_uuid(),
  email  text not null unique
);

-- Same contract as Supabase: the signed-in user id from request.jwt.claims
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub', '')::uuid
$$;

grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;

-- Development login store (scrypt hashes). Exists only in local databases.
create schema if not exists dev_auth;
create table if not exists dev_auth.credentials (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  password_hash  text not null,
  created_at     timestamptz not null default now()
);
