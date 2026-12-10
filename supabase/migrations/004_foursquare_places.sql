-- Places picked from restaurant search keep their Foursquare id, so the same
-- restaurant is never added twice (two people searching for it share one place).

alter table public.places
  add column if not exists fsq_place_id text;

alter table public.places
  drop constraint if exists places_fsq_place_id_key,
  add constraint places_fsq_place_id_key unique (fsq_place_id),
  drop constraint if exists places_fsq_place_id_format,
  add constraint places_fsq_place_id_format check (fsq_place_id is null or fsq_place_id ~ '^[A-Za-z0-9]{8,40}$');

comment on column public.places.fsq_place_id is 'Foursquare place id when the place came from restaurant search.';
