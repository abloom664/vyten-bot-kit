-- Social Wall Core Schema and Policies

-- Extensions
create extension if not exists pgcrypto;

-- Moderators table
create table if not exists public.app_moderators (
  user_id uuid primary key
);

-- Posts table
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  media jsonb not null default '[]'::jsonb,
  is_hidden boolean not null default false,
  hidden_reason text,
  is_pinned boolean not null default false,
  posts_search tsvector generated always as (to_tsvector('simple', coalesce(content, ''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists posts_created_at_desc on public.posts (created_at desc);
create index if not exists posts_author_id on public.posts (author_id);
create index if not exists posts_search_idx on public.posts using gin (posts_search);

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
before update on public.posts
for each row execute function public.set_updated_at();

-- RLS
alter table public.posts enable row level security;

-- Authenticated can read visible posts, moderators can read all
create policy if not exists posts_select_auth on public.posts
for select using (
  (auth.role() = 'authenticated' and is_hidden = false)
  or exists (select 1 from public.app_moderators m where m.user_id = auth.uid())
);

-- Insert by authenticated users; must be author
create policy if not exists posts_insert_auth on public.posts
for insert with check (
  auth.role() = 'authenticated' and author_id = auth.uid()
);

-- Update allowed for author within 5 minutes or moderators anytime
create policy if not exists posts_update_author_window on public.posts
for update using (
  (author_id = auth.uid() and now() - created_at <= interval '5 minutes')
  or exists (select 1 from public.app_moderators m where m.user_id = auth.uid())
);

-- Delete by author or moderators
create policy if not exists posts_delete_author_or_mod on public.posts
for delete using (
  author_id = auth.uid() or exists (select 1 from public.app_moderators m where m.user_id = auth.uid())
);

-- Realtime publication
alter publication supabase_realtime add table public.posts;

-- Storage bucket for social wall media (public read)
insert into storage.buckets (id, name, public)
values ('social-wall', 'social-wall', true)
on conflict (id) do nothing;

-- Storage RLS policies for bucket objects
create policy if not exists "Public read social wall" on storage.objects
for select using (bucket_id = 'social-wall');

create policy if not exists "Auth upload social wall" on storage.objects
for insert with check (
  bucket_id = 'social-wall' and auth.role() = 'authenticated'
);

create policy if not exists "Owner manage social wall" on storage.objects
for update using (
  bucket_id = 'social-wall' and owner = auth.uid()
)
with check (
  bucket_id = 'social-wall' and owner = auth.uid()
);

create policy if not exists "Owner delete social wall" on storage.objects
for delete using (
  bucket_id = 'social-wall' and owner = auth.uid()
);


