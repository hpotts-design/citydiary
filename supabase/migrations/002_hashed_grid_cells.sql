-- 002_hashed_grid_cells.sql
--
-- Spots added in the app have a name but no coordinates yet. The app gives
-- them a deterministic grid cell from a hash of the name, moving to the next
-- open cell if that one is taken (lib/gridHash.ts). So grid_x / grid_z stop
-- being generated columns and become plain columns:
--   * a place WITH lat/lng still gets its cell from the same formula (trigger)
--   * a place WITHOUT lat/lng must be given grid_x / grid_z

alter table public.places alter column grid_x drop expression;
alter table public.places alter column grid_z drop expression;

alter table public.places
  alter column grid_x set not null,
  alter column grid_z set not null,
  alter column lat drop not null,
  alter column lng drop not null;

alter table public.places
  add constraint places_lat_lng_together check ((lat is null) = (lng is null)),
  add constraint places_grid_in_bounds check (grid_x between 0 and 280 and grid_z between 0 and 286);

create or replace function public.places_fill_grid()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.lat is not null and new.lng is not null then
    new.grid_x := floor((new.lng - (-74.26)) / 0.002)::integer;
    new.grid_z := floor((40.92 - new.lat) / 0.0015)::integer;
  end if;
  return new;
end;
$$;

create trigger places_fill_grid
  before insert or update of lat, lng, grid_x, grid_z on public.places
  for each row execute function public.places_fill_grid();
