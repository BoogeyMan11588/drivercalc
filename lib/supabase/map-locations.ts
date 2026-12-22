export type MapArea = {
  id: string;
  facility_id: string;
  name: string;
  category: string;
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type MapMarker = {
  id: string;
  facility_id: string;
  name: string;
  category: string;
  geometry: GeoJSON.Point;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type LocationInput = {
  facility_id: string;
  name: string;
  category: string;
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon | GeoJSON.Point;
  notes?: string | null;
};

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) throw new Error('Supabase is not configured. Add the project URL and publishable key to .env.local.');
  return { url: url.endsWith('/') ? url.slice(0, -1) : url, key };
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { url, key } = config();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Supabase request failed (${response.status}): ${detail.slice(0, 240)}`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function listMapLocations(facilityId: string) {
  const id = encodeURIComponent(facilityId);
  const [areas, markers] = await Promise.all([
    request<MapArea[]>(`map_areas?facility_id=eq.${id}&is_active=eq.true&select=*&order=name.asc`),
    request<MapMarker[]>(`map_markers?facility_id=eq.${id}&is_active=eq.true&select=*&order=name.asc`),
  ]);
  return { areas, markers };
}

export async function saveMapArea(input: LocationInput, id?: string) {
  const path = id ? `map_areas?id=eq.${encodeURIComponent(id)}&select=*` : 'map_areas?select=*';
  const rows = await request<MapArea[]>(path, {
    method: id ? 'PATCH' : 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(input),
  });
  if (!rows[0]) throw new Error('Supabase did not return the saved area.');
  return rows[0];
}

export async function saveMapMarker(input: LocationInput, id?: string) {
  const path = id ? `map_markers?id=eq.${encodeURIComponent(id)}&select=*` : 'map_markers?select=*';
  const rows = await request<MapMarker[]>(path, {
    method: id ? 'PATCH' : 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(input),
  });
  if (!rows[0]) throw new Error('Supabase did not return the saved marker.');
  return rows[0];
}

export async function deleteMapLocation(kind: 'area' | 'marker', id: string) {
  await request<unknown>(`${kind === 'area' ? 'map_areas' : 'map_markers'}?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  });
}

export type MapCategory = {
  id: string; facility_id: string; kind: 'area' | 'marker'; slug: string;
  name: string; color: string; icon: string | null; is_active: boolean; sort_order: number;
};
export async function listMapCategories(facilityId: string, kind?: 'area' | 'marker', includeInactive = false) {
  const filter = kind ? `&kind=eq.${kind}` : '';
  const activeFilter = includeInactive ? '' : '&is_active=eq.true';
  return request<MapCategory[]>(`map_categories?facility_id=eq.${encodeURIComponent(facilityId)}${activeFilter}${filter}&select=*&order=sort_order.asc,name.asc`);
}
export async function saveMapCategory(input: Pick<MapCategory,'facility_id'|'kind'|'slug'|'name'|'color'|'icon'>, id?: string) {
  const path = id ? `map_categories?id=eq.${encodeURIComponent(id)}&select=*` : 'map_categories?select=*';
  const rows = await request<MapCategory[]>(path,{method:id?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(input)});
  if (!rows[0]) throw new Error('Supabase did not return the saved category.');
  return rows[0];
}
export async function setMapCategoryActive(id: string, is_active: boolean) {
  await request<unknown>(`map_categories?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({is_active})});
}
export async function deleteMapCategory(id: string) {
  await request<unknown>(`map_categories?id=eq.${encodeURIComponent(id)}`,{method:'DELETE',headers:{Prefer:'return=minimal'}});
}
