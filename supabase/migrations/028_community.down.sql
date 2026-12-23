-- Undo 028_community.sql. Drops every Community table, function and policy.
-- Photos already uploaded stay in the 'community' bucket; empty it in the
-- Supabase dashboard first if the bucket itself should go too.

drop policy if exists "community upload own folder" on storage.objects;
drop policy if exists "community read own folder" on storage.objects;
drop policy if exists "community delete own folder" on storage.objects;

drop function if exists public.community_like_peek(uuid[], uuid, uuid[], uuid[]);
drop function if exists public.community_comment_peek(uuid[], uuid[]);

drop table if exists public.community_reports;
drop table if exists public.community_blocks;
drop table if exists public.community_comment_likes;
drop table if exists public.community_comments;
drop table if exists public.community_likes;
drop table if exists public.community_reposts;
drop table if exists public.community_posts;

drop function if exists public.community_report_hide();
drop function if exists public.community_comment_guard();
drop function if exists public.community_post_guard();

-- delete from storage.buckets where id = 'community';  -- only once it is empty
