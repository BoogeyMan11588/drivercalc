export type Facility = {
  id: string;
  name: string;
  formatted_address: string | null;
  latitude: number | null;
  longitude: number | null;
  external_place_id: string | null;
  description: string | null;
  boundary: GeoJSON.Polygon | null;
  is_active: boolean;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type FacilityInput = Pick<Facility, 'name'> &
  Partial<Pick<Facility, 'formatted_address' | 'latitude' | 'longitude' | 'external_place_id' | 'description' | 'boundary' | 'is_default'>>;

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) throw new Error('Supabase is not configured. Add the project URL and publishable key to .env.local.');
  return { url: url.replace(/\/$/, ''), key };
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

export function listFacilities() {
  return request<Facility[]>('facilities?select=*&order=is_default.desc,name.asc');
}

export async function saveFacility(input: FacilityInput, id?: string) {
  if (input.is_default) {
    await request<unknown>('facilities?is_default=eq.true', {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ is_default: false }),
    });
  }
  const path = id ? `facilities?id=eq.${encodeURIComponent(id)}&select=*` : 'facilities?select=*';
  const rows = await request<Facility[]>(path, {
    method: id ? 'PATCH' : 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(input),
  });
  if (!rows[0]) throw new Error('Supabase did not return the saved facility.');
  return rows[0];
}

export async function deleteFacility(id: string) {
  const childTables = ['map_areas', 'map_markers'];
  for (const table of childTables) {
    const { url, key } = config();
    const response = await fetch(`${url}/rest/v1/${table}?facility_id=eq.${encodeURIComponent(id)}&select=id`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: 'count=exact', Range: '0-0' },
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`Could not verify facility dependencies in ${table}.`);
    const count = Number(response.headers.get('content-range')?.split('/')[1] ?? 0);
    if (count > 0) throw new Error(`This facility still has ${count} saved ${table === 'map_areas' ? 'areas' : 'markers'}. Reassign or remove them before deleting the facility.`);
  }
  await request<unknown>(`facilities?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  });
}
