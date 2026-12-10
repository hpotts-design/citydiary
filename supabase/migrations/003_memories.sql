-- 003_memories.sql
--
-- Places are no longer only food: kind = 'food' (ranked restaurants) or
-- 'place' (anywhere you have memories of: a park, a bridge, a first apartment).
-- Anyone can attach memories to a place: a note, a photo, or both.
-- Photos live in the public "memories" storage bucket, under a folder named
-- after the uploader's user id. Like the rest of the app: everyone can read,
-- only the author can change or delete.

alter table public.places
  add column kind text not null default 'food' check (kind in ('food', 'place'));

-- ---------------------------------------------------------------------------
-- memories
-- ---------------------------------------------------------------------------

create table public.memories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  place_id   uuid not null references public.places (id) on delete cascade,
  body       text check (body is null or char_length(body) between 1 and 2000),
  -- "<user id>/<file name>" inside the memories bucket
  photo_path text check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/[^/]+$'),
  created_at timestamptz not null default now(),
  constraint memories_has_content check (body is not null or photo_path is not null),
  constraint memories_photo_in_own_folder check (photo_path is null or split_part(photo_path, '/', 1) = user_id::text)
);

create index memories_place_created_idx on public.memories (place_id, created_at desc);
create index memories_user_id_idx on public.memories (user_id);

grant select on public.memories to anon, authenticated;
grant insert, update, delete on public.memories to authenticated;

alter table public.memories enable row level security;

create policy "Memories are readable by everyone"
  on public.memories for select to anon, authenticated
  using (true);

create policy "Users can add their own memories"
  on public.memories for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own memories"
  on public.memories for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own memories"
  on public.memories for delete to authenticated
  using ((select auth.uid()) = user_id);

alter table public.memories replica identity full;
alter publication supabase_realtime add table public.memories;

-- ---------------------------------------------------------------------------
-- Photo storage: public bucket, 5 MB images, one folder per user
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memories', 'memories', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

create policy "Memory photos are readable by everyone"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'memories');

create policy "Users can upload memory photos to their own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'memories' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can delete their own memory photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'memories' and (storage.foldername(name))[1] = (select auth.uid())::text);
