-- Extend facility records for the first interactive map workspace.
-- Still intended for the isolated development Supabase project until Clerk/workspace RLS is implemented.

alter table public.facilities
  add column if not exists description text,
  add column if not exists boundary jsonb,
  add column if not exists is_default boolean not null default false;

create unique index if not exists facilities_single_default_idx
  on public.facilities ((is_default))
  where is_default = true;

alter table public.facilities
  add constraint facilities_boundary_geojson_type
  check (
    boundary is null or (
      jsonb_typeof(boundary) = 'object'
      and boundary->>'type' = 'Polygon'
      and boundary ? 'coordinates'
    )
  );


-- Keep the UI's dependency checks backed by database-level protection.
-- Prevent a concurrent delete from cascading away areas or markers.
alter table public.map_areas
  drop constraint if exists map_areas_facility_id_fkey,
  add constraint map_areas_facility_id_fkey
    foreign key (facility_id) references public.facilities(id) on delete restrict;

alter table public.map_markers
  drop constraint if exists map_markers_facility_id_fkey,
  add constraint map_markers_facility_id_fkey
    foreign key (facility_id) references public.facilities(id) on delete restrict;
