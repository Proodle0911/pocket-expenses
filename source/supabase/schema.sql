-- Run as project owner in Supabase SQL Editor, after creating your Auth user.
-- Replace the UUID below with the user ID from Authentication > Users.
begin;
create table if not exists public.pocket_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete cascade
);
alter table public.pocket_owner enable row level security;
revoke all on public.pocket_owner from anon, authenticated;
grant select on public.pocket_owner to authenticated;
drop policy if exists owner_self_read on public.pocket_owner;
create policy owner_self_read on public.pocket_owner for select to authenticated using (user_id = (select auth.uid()));

insert into public.pocket_owner(singleton, user_id)
values (true, 'REPLACE-WITH-YOUR-AUTH-USER-UUID'::uuid)
on conflict (singleton) do update set user_id = excluded.user_id;

create table if not exists public.pocket_data (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and data->>'version' = '1' and jsonb_typeof(data->'people') = 'array' and jsonb_typeof(data->'expenses') = 'array' and octet_length(data::text) <= 10000000),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
alter table public.pocket_data enable row level security;
revoke all on public.pocket_data from anon, authenticated;
grant select, insert, update on public.pocket_data to authenticated;
drop policy if exists pocket_owner_access on public.pocket_data;
create policy pocket_owner_access on public.pocket_data for all to authenticated
using (owner_id = (select auth.uid()) and exists (select 1 from public.pocket_owner where user_id = (select auth.uid())))
with check (owner_id = (select auth.uid()) and exists (select 1 from public.pocket_owner where user_id = (select auth.uid())));

create or replace function public.pocket_bump_revision() returns trigger language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.pocket_bump_revision() from public, anon, authenticated;
drop trigger if exists pocket_revision on public.pocket_data;
create trigger pocket_revision before update on public.pocket_data for each row execute function public.pocket_bump_revision();
commit;
