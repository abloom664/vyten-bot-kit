-- Social Wall Engagement: likes and comments

-- Likes table
create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

alter table public.post_likes enable row level security;

create policy if not exists post_likes_select on public.post_likes
for select using (auth.role() = 'authenticated');

create policy if not exists post_likes_insert on public.post_likes
for insert with check (auth.role() = 'authenticated' and user_id = auth.uid());

create policy if not exists post_likes_delete on public.post_likes
for delete using (user_id = auth.uid());

create index if not exists post_likes_post_id on public.post_likes (post_id);

-- Comments table
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null,
  content text not null,
  parent_comment_id uuid references public.post_comments(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.post_comments enable row level security;

create policy if not exists post_comments_select on public.post_comments
for select using (auth.role() = 'authenticated');

create policy if not exists post_comments_insert on public.post_comments
for insert with check (auth.role() = 'authenticated' and author_id = auth.uid());

create policy if not exists post_comments_delete on public.post_comments
for delete using (
  author_id = auth.uid() or exists (select 1 from public.app_moderators m where m.user_id = auth.uid())
);

create index if not exists post_comments_post_id_created_at on public.post_comments (post_id, created_at desc);

-- Realtime publication
alter publication supabase_realtime add table public.post_likes;
alter publication supabase_realtime add table public.post_comments;


