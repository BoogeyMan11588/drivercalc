'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import mapboxgl, { type Map as MapboxMap, type GeoJSONSource } from 'mapbox-gl';
import { toast } from 'sonner';
import {
  Building2, Check, Crosshair, Map as MapIcon,
  MapPinned, Pencil, Plus, Search, Star, Trash2, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { deleteFacility, listFacilities, saveFacility, type Facility } from '@/lib/supabase/facilities';

type Basemap = 'street' | 'satellite' | 'hybrid';
type PlaceResult = { id: string; place_name: string; center: [number, number] };

const styles: Record<Basemap, string> = {
  street: 'mapbox://styles/mapbox/streets-v11',
  satellite: 'mapbox://styles/mapbox/satellite-v9',
  hybrid: 'mapbox://styles/mapbox/satellite-streets-v11',
};

function ensureBoundaryLayers(map: MapboxMap) {
  if (!map.getSource('facility-boundary')) {
    map.addSource('facility-boundary', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'facility-boundary-fill', type: 'fill', source: 'facility-boundary', paint: { 'fill-color': '#00b894', 'fill-opacity': 0.12 } });
    map.addLayer({ id: 'facility-boundary-line', type: 'line', source: 'facility-boundary', paint: { 'line-color': '#00b894', 'line-width': 3, 'line-dasharray': [2, 1] } });
  }
  if (!map.getSource('facility-boundary-draft')) {
    map.addSource('facility-boundary-draft', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'facility-boundary-draft-line', type: 'line', source: 'facility-boundary-draft', paint: { 'line-color': '#f59e0b', 'line-width': 3, 'line-dasharray': [1, 1] } });
    map.addLayer({ id: 'facility-boundary-draft-fill', type: 'fill', source: 'facility-boundary-draft', paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.15 } });
  }
}

const emptyForm = { name: '', formatted_address: '', description: '', latitude: null as number | null, longitude: null as number | null, external_place_id: null as string | null };

export function MapWorkspace() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const facilityMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const boundaryPoints = useRef<[number, number][]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [basemap, setBasemap] = useState<Basemap>('street');
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [pickingLocation, setPickingLocation] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [showFacilityForm, setShowFacilityForm] = useState(false);

  const selected = useMemo(() => facilities.find(item => item.id === selectedId) ?? null, [facilities, selectedId]);

  const refreshFacilities = useCallback(async (preferredId?: string) => {
    setLoading(true);
    try {
      const rows = await listFacilities();
      setFacilities(rows);
      const remembered = typeof window !== 'undefined' ? window.localStorage.getItem('drivercalc-map-last-facility') : null;
      const nextId = [preferredId, remembered, rows.find(row => row.is_default)?.id, rows[0]?.id].find(id => id && rows.some(row => row.id === id)) ?? '';
      setSelectedId(nextId);
      if (nextId && typeof window !== 'undefined') window.localStorage.setItem('drivercalc-map-last-facility', nextId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load facilities.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setToken(process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN?.trim() ?? '');
    const storedStyle = window.localStorage.getItem('drivercalc-map-basemap') as Basemap | null;
    if (storedStyle && styles[storedStyle]) setBasemap(storedStyle);
    void refreshFacilities();
  }, [refreshFacilities]);

  useEffect(() => {
    if (!token || !mapContainer.current || mapRef.current) return;
    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: styles[basemap],
      center: [0, 20],
      zoom: 1.5,
      attributionControl: true,
    });
    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), 'top-right');
    mapRef.current = map;
    map.on('style.load', () => ensureBoundaryLayers(map));
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (map.isStyleLoaded()) map.setStyle(styles[basemap]);
    else map.once('load', () => map.setStyle(styles[basemap]));
    window.localStorage.setItem('drivercalc-map-basemap', basemap);
  }, [basemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;
    facilityMarkerRef.current?.remove();
    facilityMarkerRef.current = null;
    if (selected.latitude !== null && selected.longitude !== null) {
      const center: [number, number] = [selected.longitude, selected.latitude];
      map.flyTo({ center, zoom: Math.max(map.getZoom(), 14), essential: true });
      facilityMarkerRef.current = new mapboxgl.Marker({ color: '#00b894', draggable: false }).setLngLat(center).addTo(map);
    }
    const applyBoundary = () => {
      ensureBoundaryLayers(map);
      const source = map.getSource('facility-boundary') as GeoJSONSource | undefined;
      if (!source) return;
      source.setData(selected.boundary
        ? { type: 'Feature', properties: {}, geometry: selected.boundary }
        : { type: 'FeatureCollection', features: [] });
    };
    map.on('style.load', applyBoundary);
    if (map.isStyleLoaded()) applyBoundary();
    if (typeof window !== 'undefined') window.localStorage.setItem('drivercalc-map-last-facility', selected.id);
    return () => { map.off('style.load', applyBoundary); facilityMarkerRef.current?.remove(); facilityMarkerRef.current = null; };
  }, [selected]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onClick = (event: mapboxgl.MapMouseEvent) => {
      if (pickingLocation) {
        setForm(current => ({ ...current, longitude: event.lngLat.lng, latitude: event.lngLat.lat }));
        setPickingLocation(false);
        map.getCanvas().style.removeProperty('cursor');
        toast.success('Facility map position selected. Save the facility to apply it.');
        return;
      }
      if (!drawing) return;
      boundaryPoints.current = [...boundaryPoints.current, [event.lngLat.lng, event.lngLat.lat]];
      renderDraftBoundary();
    };
    const renderDraftBoundary = () => {
      const source = map.getSource('facility-boundary-draft') as GeoJSONSource | undefined;
      if (!source) return;
      const points = boundaryPoints.current;
      if (points.length < 2) {
        source.setData({ type: 'FeatureCollection', features: [] });
        return;
      }
      const ring = points.length >= 3 ? [...points, points[0]] : points;
      source.setData({
        type: 'Feature',
        properties: {},
        geometry: points.length >= 3
          ? { type: 'Polygon', coordinates: [ring] }
          : { type: 'LineString', coordinates: ring },
      } as GeoJSON.Feature);
    };
    map.on('click', onClick);
    if (map.isStyleLoaded()) ensureBoundaryLayers(map);
    return () => map.off('click', onClick);
  }, [drawing, pickingLocation]);

  const startEditing = (facility?: Facility) => {
    setForm(facility ? {
      name: facility.name,
      formatted_address: facility.formatted_address ?? '',
      description: facility.description ?? '',
      latitude: facility.latitude,
      longitude: facility.longitude,
      external_place_id: facility.external_place_id,
    } : emptyForm);
    setEditing(true);
    setShowFacilityForm(true);
  };

  const handleSaveFacility = async () => {
    if (!form.name.trim()) return toast.error('Enter a facility name.');
    setSaving(true);
    try {
      const saved = await saveFacility({
        name: form.name.trim(),
        formatted_address: form.formatted_address || null,
        description: form.description || null,
        latitude: form.latitude,
        longitude: form.longitude,
        external_place_id: form.external_place_id,
        is_default: editing ? Boolean(selected?.is_default) : facilities.length === 0,
      }, editing ? selected?.id : undefined);
      await refreshFacilities(saved.id);
      setShowFacilityForm(false);
      setEditing(false);
      toast.success('Facility saved.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save facility.');
    } finally {
      setSaving(false);
    }
  };

  const searchPlaces = async () => {
    if (!search.trim()) return;
    if (!token) return toast.error('Add a Mapbox public token to enable address search.');
    try {
      const response = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(search)}.json?limit=5&access_token=${encodeURIComponent(token)}`);
      if (!response.ok) throw new Error('Address search is unavailable. Check the Mapbox token and allowed URLs.');
      const data = await response.json();
      setResults((data.features ?? []) as PlaceResult[]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Address search failed.');
    }
  };

  const choosePlace = (place: PlaceResult) => {
    setForm(current => ({ ...current, formatted_address: place.place_name, longitude: place.center[0], latitude: place.center[1], external_place_id: place.id }));
    setResults([]);
    setShowFacilityForm(true);
    setEditing(false);
    mapRef.current?.flyTo({ center: place.center, zoom: 15, essential: true });
  };

  const beginBoundary = () => {
    if (!selected) return toast.error('Select or create a facility first.');
    boundaryPoints.current = [];
    setDrawing(true);
    mapRef.current?.getCanvas().style.setProperty('cursor', 'crosshair');
    toast.message('Click around the facility perimeter. Add at least three points.');
  };

  const cancelBoundary = () => {
    setDrawing(false);
    boundaryPoints.current = [];
    mapRef.current?.getCanvas().style.removeProperty('cursor');
    const source = mapRef.current?.getSource('facility-boundary-draft') as GeoJSONSource | undefined;
    source?.setData({ type: 'FeatureCollection', features: [] });
  };

  const saveBoundary = async () => {
    if (!selected || boundaryPoints.current.length < 3) return toast.error('Add at least three boundary points.');
    const coordinates = [...boundaryPoints.current, boundaryPoints.current[0]];
    setSaving(true);
    try {
      const saved = await saveFacility({ name: selected.name, boundary: { type: 'Polygon', coordinates: [coordinates] } as GeoJSON.Polygon }, selected.id);
      await refreshFacilities(saved.id);
      cancelBoundary();
      toast.success('Facility boundary saved.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save boundary.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selected || !window.confirm(`Permanently delete ${selected.name}? This cannot be undone.`)) return;
    try {
      await deleteFacility(selected.id);
      await refreshFacilities();
      toast.success('Facility deleted.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete facility.');
    }
  };

  const fitFacility = () => {
    if (!selected || !mapRef.current) return;
    if (selected.boundary?.coordinates?.[0]?.length) {
      const bounds = new mapboxgl.LngLatBounds();
      selected.boundary.coordinates[0].forEach(point => bounds.extend(point as [number, number]));
      mapRef.current.fitBounds(bounds, { padding: 70, maxZoom: 16 });
    } else if (selected.longitude !== null && selected.latitude !== null) {
      mapRef.current.flyTo({ center: [selected.longitude, selected.latitude], zoom: 15 });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Operations workspace</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">Facility map</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage port facilities and establish their operating boundaries.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => startEditing()}><Plus /> Add facility</Button>
          <Button onClick={beginBoundary} disabled={!selected || drawing}><Pencil /> Draw boundary</Button>
        </div>
      </div>

      {!token && (
        <Card className="border-amber-500/40 bg-amber-500/5 p-4">
          <div className="flex items-start gap-3">
            <MapPinned className="mt-0.5 h-5 w-5 text-amber-600" />
            <div className="min-w-0">
              <p className="font-semibold">Mapbox token required</p>
              <p className="mt-1 text-sm text-muted-foreground">Add NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN to .env.local. Use a public token restricted to your application’s allowed URLs. The facility list and setup form remain available without it.</p>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <div className="border-b border-border p-4">
            <div className="flex items-center justify-between gap-2">
              <div><h2 className="font-semibold">Facilities</h2><p className="text-xs text-muted-foreground">{facilities.length} configured</p></div>
              <Button size="sm" variant="outline" onClick={() => void refreshFacilities()} disabled={loading}>Refresh</Button>
            </div>
            <div className="relative mt-4">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search address or place" value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => event.key === 'Enter' && void searchPlaces()} />
              <Button size="icon-sm" variant="ghost" className="absolute right-1 top-1" onClick={() => void searchPlaces()} aria-label="Search places"><Search /></Button>
            </div>
            {results.length > 0 && <div className="mt-2 divide-y divide-border rounded-lg border border-border">{results.map(place => <button key={place.id} type="button" onClick={() => choosePlace(place)} className="block w-full px-3 py-2 text-left text-sm hover:bg-muted">{place.place_name}</button>)}</div>}
          </div>
          <div className="max-h-[420px] space-y-1 overflow-y-auto p-2">
            {loading ? <p className="p-4 text-sm text-muted-foreground">Loading facilities…</p> : facilities.length === 0 ? (
              <div className="p-5 text-center"><Building2 className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-2 text-sm font-medium">No facilities yet</p><p className="mt-1 text-xs text-muted-foreground">Add a facility or search for its address to get started.</p><Button className="mt-3" size="sm" onClick={() => startEditing()}><Plus /> Create facility</Button></div>
            ) : facilities.map(facility => (
              <button key={facility.id} type="button" onClick={() => setSelectedId(facility.id)} className={`w-full rounded-lg border p-3 text-left transition-colors ${selectedId === facility.id ? 'border-primary/50 bg-primary/5' : 'border-transparent hover:bg-muted'}`}>
                <span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{facility.name}</span>{facility.is_default && <span title="Workspace default"><Star className="h-3.5 w-3.5 shrink-0 fill-primary text-primary" /></span>}</span>
                <span className="mt-1 block truncate text-xs text-muted-foreground">{facility.formatted_address || 'Address not set'}</span>
                <span className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">{facility.boundary ? <><Check className="h-3 w-3 text-emerald-600" /> Boundary configured</> : 'Boundary not drawn'}</span>
              </button>
            ))}
          </div>
          {selected && <div className="border-t border-border p-3">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => startEditing(selected)}><Pencil /> Edit</Button>
              <Button size="sm" variant="outline" onClick={async () => { try { const saved = await saveFacility({ name: selected.name, is_default: true }, selected.id); await refreshFacilities(saved.id); toast.success('Default facility updated.'); } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not set default.'); } }} disabled={selected.is_default}><Star /> Set default</Button>
              <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => void handleDelete()}><Trash2 /> Delete</Button>
            </div>
          </div>}
        </Card>

        <Card className="min-h-[560px] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3">
            <div className="min-w-0"><p className="text-xs text-muted-foreground">CURRENT FACILITY</p><p className="truncate font-semibold">{selected?.name ?? 'Select a facility'}</p></div>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1">
              {(['street', 'satellite', 'hybrid'] as Basemap[]).map(style => <Button key={style} size="xs" variant={basemap === style ? 'default' : 'ghost'} onClick={() => setBasemap(style)} className="capitalize">{style}</Button>)}
            </div>
          </div>
          <div className="relative h-[560px] bg-muted sm:h-[680px]">
            {token ? <div ref={mapContainer} className="absolute inset-0" /> : <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground"><MapIcon className="h-12 w-12 opacity-40" /><p className="font-medium">Map preview unavailable</p><p className="max-w-sm text-sm">Configure a Mapbox public token to load the interactive map, search addresses, and draw facility boundaries.</p></div>}
            {drawing && <div className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card/95 p-2 shadow-lg backdrop-blur"><span className="px-2 text-xs font-medium">{boundaryPoints.current.length} points</span><Button size="sm" onClick={() => void saveBoundary()} disabled={saving || boundaryPoints.current.length < 3}><Check /> Save boundary</Button><Button size="sm" variant="outline" onClick={cancelBoundary}><X /> Cancel</Button></div>}
            {selected && !drawing && <div className="absolute bottom-3 left-3 z-10 flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={fitFacility}><Crosshair /> Fit facility</Button><Button size="sm" variant="secondary" onClick={beginBoundary}><Pencil /> {selected.boundary ? 'Redraw boundary' : 'Draw boundary'}</Button></div>}
          </div>
          {showFacilityForm && <div className="border-t border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between"><div><h3 className="font-semibold">{editing ? 'Edit facility' : 'New facility'}</h3><p className="text-xs text-muted-foreground">Facility address and map position can be adjusted later.</p></div><Button size="icon-sm" variant="ghost" onClick={() => setShowFacilityForm(false)} aria-label="Close facility form"><X /></Button></div>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1 text-xs font-medium">Facility name<Input value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} placeholder="Port / terminal name" /></label>
              <label className="space-y-1 text-xs font-medium">Address<Input value={form.formatted_address} onChange={event => setForm(current => ({ ...current, formatted_address: event.target.value }))} placeholder="Street address" /></label>
              <label className="space-y-1 text-xs font-medium md:col-span-2">Description (optional)<Textarea rows={2} value={form.description} onChange={event => setForm(current => ({ ...current, description: event.target.value }))} placeholder="Optional facility details" /></label>
            </div>
            {form.latitude !== null && form.longitude !== null && <p className="mt-2 text-xs text-muted-foreground">Map position: {form.latitude.toFixed(5)}, {form.longitude.toFixed(5)}</p>}
            {token && <Button className="mt-2" size="sm" variant="outline" onClick={() => { setPickingLocation(true); mapRef.current?.getCanvas().style.setProperty('cursor', 'crosshair'); toast.message('Click the facility center on the map, then save the facility.'); }}><Crosshair /> Pick position on map</Button>}
            <div className="mt-3 flex justify-end gap-2"><Button variant="outline" onClick={() => setShowFacilityForm(false)}>Cancel</Button><Button onClick={() => void handleSaveFacility()} loading={saving}>Save facility</Button></div>
          </div>}
        </Card>
      </div>
    </div>
  );
}
