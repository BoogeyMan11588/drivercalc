-- Facility-scoped map categories. Existing area and marker category slugs remain unchanged.
create table if not exists public.map_categories (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities(id) on delete cascade,
  kind text not null check (kind in ('area','marker')),
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9_-]{0,39}$'),
  name text not null check (length(trim(name)) between 1 and 60),
  color text not null default '#f59e0b' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  icon text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (facility_id, kind, slug)
);
create index if not exists map_categories_facility_kind_idx on public.map_categories(facility_id,kind);
drop trigger if exists map_categories_set_updated_at on public.map_categories;
create trigger map_categories_set_updated_at before update on public.map_categories
for each row execute function public.set_updated_at();
alter table public.map_categories enable row level security;
drop policy if exists "map_dev_categories_access" on public.map_categories;
create policy "map_dev_categories_access" on public.map_categories for all to anon, authenticated using (true) with check (true);
grant select, insert, update, delete on public.map_categories to anon, authenticated;

-- Seed defaults for every existing facility; ON CONFLICT preserves user customization.
insert into public.map_categories (facility_id,kind,slug,name,color,sort_order)
select f.id,v.kind,v.slug,v.name,v.color,v.sort_order
from public.facilities f
cross join (values
 ('area','general','General','#3b82f6',0),
 ('area','staging','Staging','#0ea5e9',1),
 ('area','parking','Parking','#22c55e',2),
 ('area','storage','Storage','#a855f7',3),
 ('area','loading','Loading','#f97316',4),
 ('area','restricted','Restricted','#ef4444',5),
 ('area','maintenance','Maintenance','#eab308',6),
 ('marker','general','General','#f59e0b',0),
 ('marker','gate','Gate','#ef4444',1),
 ('marker','office','Office','#8b5cf6',2),
 ('marker','battery','Battery','#06b6d4',3),
 ('marker','charger','Charger','#14b8a6',4),
 ('marker','checkpoint','Checkpoint','#f97316',5),
 ('marker','entrance','Entrance','#22c55e',6),
 ('marker','exit','Exit','#64748b',7)
) as v(kind,slug,name,color,sort_order)
on conflict (facility_id,kind,slug) do nothing;

-- New facilities receive the same starter catalog automatically.
create or replace function public.seed_default_map_categories()
returns trigger language plpgsql as $$
begin
  insert into public.map_categories (facility_id,kind,slug,name,color,sort_order) values
    (new.id,'area','general','General','#3b82f6',0),
    (new.id,'area','staging','Staging','#0ea5e9',1),
    (new.id,'area','parking','Parking','#22c55e',2),
    (new.id,'area','storage','Storage','#a855f7',3),
    (new.id,'area','loading','Loading','#f97316',4),
    (new.id,'area','restricted','Restricted','#ef4444',5),
    (new.id,'area','maintenance','Maintenance','#eab308',6),
    (new.id,'marker','general','General','#f59e0b',0),
    (new.id,'marker','gate','Gate','#ef4444',1),
    (new.id,'marker','office','Office','#8b5cf6',2),
    (new.id,'marker','battery','Battery','#06b6d4',3),
    (new.id,'marker','charger','Charger','#14b8a6',4),
    (new.id,'marker','checkpoint','Checkpoint','#f97316',5),
    (new.id,'marker','entrance','Entrance','#22c55e',6),
    (new.id,'marker','exit','Exit','#64748b',7);
  return new;
end;
$$;
drop trigger if exists facilities_seed_map_categories on public.facilities;
create trigger facilities_seed_map_categories after insert on public.facilities
for each row execute function public.seed_default_map_categories();
