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
