-- NoteMate: run this once in the Supabase SQL Editor. It is safe to run again.
-- Every row and file belongs to one signed-in person, and nobody else can read or change it.

create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  kind text not null check (kind in ('folders', 'notebooks', 'pages', 'recs', 'decks', 'elems')),
  nb text,                                  -- the notebook that a page belongs to
  data jsonb,                               -- the folder, notebook, page and so on; null once deleted
  deleted boolean not null default false,   -- kept as a marker, so other devices learn of the deletion
  device text not null default '',          -- the device that saved it, which need not download it again
  rev bigint not null default 0,            -- grows with every save; devices ask for what is newer
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
-- Later versions store more kinds of things, so the check is set again on every run.
alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check check (kind in ('folders', 'notebooks', 'pages', 'recs', 'decks', 'elems', 'settings'));
create index if not exists records_user_rev on public.records (user_id, rev);
create sequence if not exists public.records_rev;

-- Numbers every save. One person's saves wait for each other, so a device never sees number 8 before 7 and misses 7.
create or replace function public.records_stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  new.rev := nextval('public.records_rev');
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.records_stamp() from public;
drop trigger if exists records_stamp on public.records;
create trigger records_stamp before insert or update on public.records for each row execute function public.records_stamp();

alter table public.records enable row level security;
revoke all on public.records from anon, authenticated;
revoke all on sequence public.records_rev from anon, authenticated;
grant select, insert, update on public.records to authenticated;

drop policy if exists "read own records" on public.records;
create policy "read own records" on public.records for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "add own records" on public.records;
create policy "add own records" on public.records for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "change own records" on public.records;
create policy "change own records" on public.records for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- AI API keys, only for people who switch this on in the app. One row per person; switching it off deletes the row.
create table if not exists public.ai_keys (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  keys jsonb not null default '{}'::jsonb check (jsonb_typeof(keys) = 'object' and length(keys::text) < 8000)
);
alter table public.ai_keys enable row level security;
revoke all on public.ai_keys from anon, authenticated;
grant select, insert, update, delete on public.ai_keys to authenticated;
drop policy if exists "own keys only" on public.ai_keys;
create policy "own keys only" on public.ai_keys for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Google's lasting permission for Drive, encrypted by the function drive-pass. Only that function reads this table: people have no access, not even to their own row.
create table if not exists public.drive_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token text not null check (length(token) < 5000),
  updated_at timestamptz not null default now()
);
alter table public.drive_tokens enable row level security;
revoke all on public.drive_tokens from anon, authenticated;
grant select, insert, update, delete on public.drive_tokens to service_role;

-- Pictures, PDF pages and recordings: a private bucket with one folder per person.
insert into storage.buckets (id, name, public, file_size_limit) values ('notemate', 'notemate', false, 52428800) on conflict (id) do update set public = false;

drop policy if exists "read own notemate files" on storage.objects;
create policy "read own notemate files" on storage.objects for select to authenticated using (bucket_id = 'notemate' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "add own notemate files" on storage.objects;
create policy "add own notemate files" on storage.objects for insert to authenticated with check (bucket_id = 'notemate' and (storage.foldername(name))[1] = (select auth.uid())::text);
