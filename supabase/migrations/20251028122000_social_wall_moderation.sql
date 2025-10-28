-- Moderation schema: flags, actions, basic keyword filter

create table if not exists public.post_flags (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  reporter_id uuid not null,
  reason text,
  created_at timestamptz not null default now()
);

alter table public.post_flags enable row level security;

create policy if not exists post_flags_select on public.post_flags
for select using (
  auth.role() = 'authenticated' and (
    reporter_id = auth.uid() or exists (select 1 from public.app_moderators m where m.user_id = auth.uid())
  )
);

create policy if not exists post_flags_insert on public.post_flags
for insert with check (auth.role() = 'authenticated' and reporter_id = auth.uid());

create table if not exists public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  moderator_id uuid not null,
  action text not null, -- 'hide' | 'unhide' | 'delete'
  reason text,
  created_at timestamptz not null default now()
);

alter table public.moderation_actions enable row level security;

create policy if not exists moderation_actions_select on public.moderation_actions
for select using (exists (select 1 from public.app_moderators m where m.user_id = auth.uid()));

create policy if not exists moderation_actions_insert on public.moderation_actions
for insert with check (exists (select 1 from public.app_moderators m where m.user_id = auth.uid()));

-- Basic keyword auto-hide trigger
create or replace function public.auto_hide_inappropriate_post()
returns trigger as $$
declare
  banned text[] := array['spam', 'scam']; -- extend as needed
  txt text := coalesce(new.content, '');
  keyword text;
begin
  foreach keyword in array banned loop
    if position(lower(keyword) in lower(txt)) > 0 then
      new.is_hidden := true;
      new.hidden_reason := 'auto-moderation: keyword';
      return new;
    end if;
  end loop;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_posts_auto_hide on public.posts;
create trigger trg_posts_auto_hide
before insert on public.posts
for each row execute function public.auto_hide_inappropriate_post();


