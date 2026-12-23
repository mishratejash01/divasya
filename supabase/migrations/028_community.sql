-- ============================================================================
--  028 · Community: posts with up to four photos, likes, reposts with an
--  optional one-line thought, comments with one level of replies, comment
--  likes, reports (three people hide a post or comment) and blocks.
--
--  The app talks to these tables through /api/community/* with the service
--  role, so every rule is also checked there. The policies below still let a
--  signed-in person read what is visible and write only their own rows, and
--  the triggers keep the limits (text length, four photos in the person's own
--  storage folder, posts and comments per day) even for a direct write.
--  Reports are written only by the API.
--
--  Photos live in the public storage bucket 'community', each person only
--  under their own folder: community/<user id>/<file>.
--
--  Names: nothing here copies a name. The API reads profiles.name and
--  profiles.deity_id with the service role and sends only the first name and
--  the deity id, never an email or phone.
--
--  Additive only. Undo: 028_community.down.sql.
-- ============================================================================

-- ── posts ───────────────────────────────────────────────────────────────────
create table if not exists public.community_posts (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references auth.users (id) on delete cascade,
  text         text not null default '' check (char_length(text) <= 2000),
  topic        text not null default 'thought' check (topic in ('thought', 'prayer', 'darshan', 'festival')),
  images       text[] not null default '{}' check (cardinality(images) <= 4),
  has_images   boolean generated always as (cardinality(images) > 0) stored,
  created_at   timestamptz not null default now(),
  hidden       boolean not null default false,
  report_count int not null default 0,
  constraint community_posts_not_empty check (char_length(btrim(text)) > 0 or cardinality(images) > 0)
);
create index if not exists community_posts_feed_idx on public.community_posts (created_at desc) where not hidden;
create index if not exists community_posts_author_idx on public.community_posts (author_id, created_at desc);

-- ── reposts: one per person per post, with an optional thought ─────────────
create table if not exists public.community_reposts (
  user_id    uuid not null references auth.users (id) on delete cascade,
  post_id    uuid not null references public.community_posts (id) on delete cascade,
  thought    text check (thought is null or char_length(thought) <= 120),
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists community_reposts_feed_idx on public.community_reposts (created_at desc);
create index if not exists community_reposts_post_idx on public.community_reposts (post_id);

-- ── likes ───────────────────────────────────────────────────────────────────
create table if not exists public.community_likes (
  user_id    uuid not null references auth.users (id) on delete cascade,
  post_id    uuid not null references public.community_posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists community_likes_post_idx on public.community_likes (post_id, created_at desc);

-- ── comments: parent_id is null for a comment, set for a reply (one level) ─
create table if not exists public.community_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.community_posts (id) on delete cascade,
  author_id  uuid not null references auth.users (id) on delete cascade,
  parent_id  uuid references public.community_comments (id) on delete cascade,
  text       text not null check (char_length(btrim(text)) between 1 and 1000),
  created_at timestamptz not null default now(),
  hidden     boolean not null default false,
  report_count int not null default 0
);
create index if not exists community_comments_post_idx on public.community_comments (post_id, created_at);
create index if not exists community_comments_author_idx on public.community_comments (author_id, created_at desc);

create table if not exists public.community_comment_likes (
  user_id    uuid not null references auth.users (id) on delete cascade,
  comment_id uuid not null references public.community_comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, comment_id)
);

-- ── reports ─────────────────────────────────────────────────────────────────
create table if not exists public.community_reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  post_id     uuid references public.community_posts (id) on delete cascade,
  comment_id  uuid references public.community_comments (id) on delete cascade,
  reason      text not null check (reason in ('not_respectful', 'spam', 'not_devotional', 'other')),
  note        text check (note is null or char_length(note) <= 500),
  created_at  timestamptz not null default now(),
  constraint community_reports_one_target check ((post_id is null) <> (comment_id is null))
);
create unique index if not exists community_reports_post_once on public.community_reports (reporter_id, post_id) where post_id is not null;
create unique index if not exists community_reports_comment_once on public.community_reports (reporter_id, comment_id) where comment_id is not null;

-- ── blocks ──────────────────────────────────────────────────────────────────
create table if not exists public.community_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint community_blocks_not_self check (blocker_id <> blocked_id)
);
create index if not exists community_blocks_blocked_idx on public.community_blocks (blocked_id);

-- ── guards ──────────────────────────────────────────────────────────────────
-- Posts: at most 10 a day per person, and every photo must be in the
-- 'community' bucket under the author's own folder.
create or replace function public.community_post_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  perform pg_advisory_xact_lock(hashtext('community-post:' || new.author_id::text));
  select count(*) into n from public.community_posts
   where author_id = new.author_id and created_at > now() - interval '24 hours';
  if n >= 10 then
    raise exception 'community_rate_limit: posts';
  end if;
  if exists (
    select 1 from unnest(new.images) as u(url)
     where u.url not like '%/storage/v1/object/public/community/' || new.author_id::text || '/%'
  ) then
    raise exception 'community_bad_image';
  end if;
  new.hidden := false;
  new.report_count := 0;
  return new;
end;
$$;
drop trigger if exists community_post_guard on public.community_posts;
create trigger community_post_guard
  before insert on public.community_posts
  for each row execute function public.community_post_guard();

-- Comments: at most 60 a day per person, and a reply always hangs from a
-- top-level comment of the same post.
create or replace function public.community_comment_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
  parent record;
begin
  perform pg_advisory_xact_lock(hashtext('community-comment:' || new.author_id::text));
  select count(*) into n from public.community_comments
   where author_id = new.author_id and created_at > now() - interval '24 hours';
  if n >= 60 then
    raise exception 'community_rate_limit: comments';
  end if;
  if new.parent_id is not null then
    select post_id, parent_id into parent from public.community_comments where id = new.parent_id;
    if not found or parent.post_id <> new.post_id or parent.parent_id is not null then
      raise exception 'community_bad_parent';
    end if;
  end if;
  new.hidden := false;
  new.report_count := 0;
  return new;
end;
$$;
drop trigger if exists community_comment_guard on public.community_comments;
create trigger community_comment_guard
  before insert on public.community_comments
  for each row execute function public.community_comment_guard();

-- Three different people reporting a post (or a comment) hides it until the
-- team looks at it.
create or replace function public.community_report_hide()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  if new.post_id is not null then
    select count(distinct reporter_id) into n from public.community_reports where post_id = new.post_id;
    update public.community_posts
       set report_count = n, hidden = hidden or n >= 3
     where id = new.post_id;
  else
    select count(distinct reporter_id) into n from public.community_reports where comment_id = new.comment_id;
    update public.community_comments
       set report_count = n, hidden = hidden or n >= 3
     where id = new.comment_id;
  end if;
  return new;
end;
$$;
drop trigger if exists community_report_hide on public.community_reports;
create trigger community_report_hide
  after insert on public.community_reports
  for each row execute function public.community_report_hide();

-- ── reads the feed needs in one round trip ─────────────────────────────────
-- For each post: one liker to name (someone the viewer knows first, else the
-- latest), and whether anyone else liked it too. Never a number.
create or replace function public.community_like_peek(p_posts uuid[], p_viewer uuid, p_known uuid[], p_hide uuid[])
returns table (post_id uuid, liker_id uuid, more boolean)
language sql
stable
security definer
set search_path = public
as $$
  select p.id,
    (select l.user_id from public.community_likes l
      where l.post_id = p.id
        and l.user_id is distinct from p_viewer
        and not (l.user_id = any(coalesce(p_hide, '{}')))
      order by (l.user_id = any(coalesce(p_known, '{}'))) desc, l.created_at desc
      limit 1),
    ((select count(*) from (
        select 1 from public.community_likes l
         where l.post_id = p.id
           and l.user_id is distinct from p_viewer
           and not (l.user_id = any(coalesce(p_hide, '{}')))
         limit 2) x) >= 2)
  from unnest(p_posts) as p(id);
$$;

-- For each post: its first visible top-level comment, and whether there are more.
create or replace function public.community_comment_peek(p_posts uuid[], p_hide uuid[])
returns table (post_id uuid, author_id uuid, text text, more boolean)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, c.author_id, c.text,
    ((select count(*) from (
        select 1 from public.community_comments x
         where x.post_id = p.id and not x.hidden
           and not (x.author_id = any(coalesce(p_hide, '{}')))
         limit 2) y) >= 2)
  from unnest(p_posts) as p(id)
  join lateral (
    select cc.author_id, cc.text from public.community_comments cc
     where cc.post_id = p.id and cc.parent_id is null and not cc.hidden
       and not (cc.author_id = any(coalesce(p_hide, '{}')))
     order by cc.created_at asc
     limit 1
  ) c on true;
$$;

revoke all on function public.community_like_peek(uuid[], uuid, uuid[], uuid[]) from public, anon, authenticated;
revoke all on function public.community_comment_peek(uuid[], uuid[]) from public, anon, authenticated;
grant execute on function public.community_like_peek(uuid[], uuid, uuid[], uuid[]) to service_role;
grant execute on function public.community_comment_peek(uuid[], uuid[]) to service_role;

-- ── row level security ─────────────────────────────────────────────────────
alter table public.community_posts         enable row level security;
alter table public.community_reposts       enable row level security;
alter table public.community_likes         enable row level security;
alter table public.community_comments      enable row level security;
alter table public.community_comment_likes enable row level security;
alter table public.community_reports       enable row level security;
alter table public.community_blocks        enable row level security;

drop policy if exists "community posts read" on public.community_posts;
create policy "community posts read" on public.community_posts
  for select to authenticated using (not hidden or author_id = auth.uid());
drop policy if exists "community posts insert own" on public.community_posts;
create policy "community posts insert own" on public.community_posts
  for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "community posts delete own" on public.community_posts;
create policy "community posts delete own" on public.community_posts
  for delete to authenticated using (author_id = auth.uid());

drop policy if exists "community comments read" on public.community_comments;
create policy "community comments read" on public.community_comments
  for select to authenticated using (not hidden or author_id = auth.uid());
drop policy if exists "community comments insert own" on public.community_comments;
create policy "community comments insert own" on public.community_comments
  for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "community comments delete own" on public.community_comments;
create policy "community comments delete own" on public.community_comments
  for delete to authenticated using (author_id = auth.uid());

drop policy if exists "community reposts read" on public.community_reposts;
create policy "community reposts read" on public.community_reposts
  for select to authenticated using (true);
drop policy if exists "community reposts insert own" on public.community_reposts;
create policy "community reposts insert own" on public.community_reposts
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "community reposts delete own" on public.community_reposts;
create policy "community reposts delete own" on public.community_reposts
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists "community likes own" on public.community_likes;
create policy "community likes own" on public.community_likes
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "community likes insert own" on public.community_likes;
create policy "community likes insert own" on public.community_likes
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "community likes delete own" on public.community_likes;
create policy "community likes delete own" on public.community_likes
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists "community comment likes own" on public.community_comment_likes;
create policy "community comment likes own" on public.community_comment_likes
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "community comment likes insert own" on public.community_comment_likes;
create policy "community comment likes insert own" on public.community_comment_likes
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "community comment likes delete own" on public.community_comment_likes;
create policy "community comment likes delete own" on public.community_comment_likes
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists "community blocks own" on public.community_blocks;
create policy "community blocks own" on public.community_blocks
  for select to authenticated using (blocker_id = auth.uid());
drop policy if exists "community blocks insert own" on public.community_blocks;
create policy "community blocks insert own" on public.community_blocks
  for insert to authenticated with check (blocker_id = auth.uid());
drop policy if exists "community blocks delete own" on public.community_blocks;
create policy "community blocks delete own" on public.community_blocks
  for delete to authenticated using (blocker_id = auth.uid());

-- community_reports: no policy for users at all. Only the API (service role)
-- reads or writes reports.

-- ── storage: public bucket, each person writes only in their own folder ───
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community', 'community', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Reading needs no policy: a public bucket serves every file by its URL.
drop policy if exists "community upload own folder" on storage.objects;
create policy "community upload own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'community' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "community read own folder" on storage.objects;
create policy "community read own folder" on storage.objects
  for select to authenticated
  using (bucket_id = 'community' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "community delete own folder" on storage.objects;
create policy "community delete own folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'community' and (storage.foldername(name))[1] = auth.uid()::text);
