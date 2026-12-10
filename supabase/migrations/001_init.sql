-- 001_init.sql: CrumbTrail core schema
--
-- profiles  one row per auth user (created automatically on sign-up)
-- places    restaurants pinned to a deterministic NYC grid cell (grid_x, grid_z)
-- rankings  each user's personal order of places, stored as a float8
--           fractional-index score (higher = better)
--
-- Access: everyone can read; only the owner can write their own rows.
-- Realtime: rankings is in the supabase_realtime publication.

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 50),
  avatar_url   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile whenever someone signs up. display_name comes from the
-- sign-up metadata, falling back to the part of the email before the @.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(
      coalesce(
        nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
        nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
        'Diarist'
      ),
      50
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- places
-- ---------------------------------------------------------------------------
-- grid_x / grid_z are generated from lat/lng, so the same coordinates always
-- land in the same cell. Cells are about 170 m x 167 m:
--   grid_x = floor((lng - -74.26) / 0.002)    west -> east  (+x)
--   grid_z = floor((40.92 - lat)  / 0.0015)   north -> south (+z)
-- The bounds checks keep every cell index >= 0 inside the five boroughs.
-- types/crumbtrail.ts (NYC_GRID) mirrors these constants; change both together.

create table public.places (
  id           uuid primary key default gen_random_uuid(),
  created_by   uuid references public.profiles (id) on delete set null,
  name         text not null check (char_length(name) between 1 and 120),
  cuisine      text,
  neighborhood text,
  address      text,
  lat          double precision not null check (lat between 40.49 and 40.92),
  lng          double precision not null check (lng between -74.26 and -73.70),
  grid_x       integer generated always as (floor((lng - (-74.26)) / 0.002)::integer) stored,
  grid_z       integer generated always as (floor((40.92 - lat) / 0.0015)::integer) stored,
  created_at   timestamptz not null default now()
);

create index places_grid_idx on public.places (grid_x, grid_z);
create index places_created_by_idx on public.places (created_by);

-- ---------------------------------------------------------------------------
-- rankings
-- ---------------------------------------------------------------------------
-- score is a fractional index: a new place goes halfway between its two
-- neighbors, or 1 above the best / 1 below the worst. The check rejects
-- NaN and +/-Infinity (Postgres sorts NaN above Infinity).

create table public.rankings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  place_id   uuid not null references public.places (id) on delete cascade,
  score      double precision not null
             check (score > '-Infinity'::double precision and score < 'Infinity'::double precision),
  note       text check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, place_id)
);

create index rankings_user_score_idx on public.rankings (user_id, score desc);
create index rankings_place_id_idx on public.rankings (place_id);

create trigger rankings_set_updated_at
  before update on public.rankings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges and row level security: public read, owner write
-- ---------------------------------------------------------------------------

grant select on public.profiles, public.places, public.rankings to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant insert, update, delete on public.places, public.rankings to authenticated;

alter table public.profiles enable row level security;
alter table public.places   enable row level security;
alter table public.rankings enable row level security;

-- profiles (deleted only through auth.users cascade)
create policy "Profiles are readable by everyone"
  on public.profiles for select to anon, authenticated
  using (true);

create policy "Users can create their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- places
create policy "Places are readable by everyone"
  on public.places for select to anon, authenticated
  using (true);

create policy "Users can add places as themselves"
  on public.places for insert to authenticated
  with check ((select auth.uid()) = created_by);

create policy "Users can update places they added"
  on public.places for update to authenticated
  using ((select auth.uid()) = created_by)
  with check ((select auth.uid()) = created_by);

create policy "Users can delete places they added"
  on public.places for delete to authenticated
  using ((select auth.uid()) = created_by);

-- rankings
create policy "Rankings are readable by everyone"
  on public.rankings for select to anon, authenticated
  using (true);

create policy "Users can add their own rankings"
  on public.rankings for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own rankings"
  on public.rankings for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own rankings"
  on public.rankings for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
-- replica identity full so DELETE events carry user_id/place_id, not just id.

alter table public.rankings replica identity full;

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end;
$$;

alter publication supabase_realtime add table public.rankings;
