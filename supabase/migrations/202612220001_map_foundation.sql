-- DriverCalc map foundation (development only)
-- This migration intentionally permits anonymous CRUD for isolated map testing.
-- Apply ONLY to a dedicated development Supabase project with non-production data.
-- Remove the temporary development policies before production or Clerk integration.

create table if not exists public.facilities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  formatted_address text,
  latitude double precision,
  longitude double precision,
  external_place_id text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint facilities_latitude_range check (latitude is null or latitude between -90 and 90),
  constraint facilities_longitude_range check (longitude is null or longitude between -180 and 180)
);

create table if not exists public.map_areas (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  category text not null default 'general',
  -- GeoJSON Polygon or MultiPolygon; rectangles are stored as Polygon.
  geometry jsonb not null,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint map_areas_geojson_type check (
    jsonb_typeof(geometry) = 'object'
    and geometry->>'type' in ('Polygon', 'MultiPolygon')
    and geometry ? 'coordinates'
  )
);

create table if not exists public.map_markers (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  category text not null default 'general',
  -- GeoJSON Point; coordinates use [longitude, latitude].
  geometry jsonb not null,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint map_markers_geojson_type check (
    jsonb_typeof(geometry) = 'object'
    and geometry->>'type' = 'Point'
    and geometry ? 'coordinates'
  )
);

create index if not exists map_areas_facility_id_idx on public.map_areas(facility_id);
create index if not exists map_markers_facility_id_idx on public.map_markers(facility_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists facilities_set_updated_at on public.facilities;
create trigger facilities_set_updated_at
before update on public.facilities
for each row execute function public.set_updated_at();

drop trigger if exists map_areas_set_updated_at on public.map_areas;
create trigger map_areas_set_updated_at
before update on public.map_areas
for each row execute function public.set_updated_at();

drop trigger if exists map_markers_set_updated_at on public.map_markers;
create trigger map_markers_set_updated_at
before update on public.map_markers
for each row execute function public.set_updated_at();

alter table public.facilities enable row level security;
alter table public.map_areas enable row level security;
alter table public.map_markers enable row level security;

-- TEMPORARY: unrestricted CRUD for the isolated development map project only.
drop policy if exists "map_dev_facilities_access" on public.facilities;
create policy "map_dev_facilities_access"
on public.facilities for all to anon, authenticated
using (true) with check (true);

drop policy if exists "map_dev_areas_access" on public.map_areas;
create policy "map_dev_areas_access"
on public.map_areas for all to anon, authenticated
using (true) with check (true);

drop policy if exists "map_dev_markers_access" on public.map_markers;
create policy "map_dev_markers_access"
on public.map_markers for all to anon, authenticated
using (true) with check (true);

grant select, insert, update, delete on public.facilities to anon, authenticated;
grant select, insert, update, delete on public.map_areas to anon, authenticated;
grant select, insert, update, delete on public.map_markers to anon, authenticated;
