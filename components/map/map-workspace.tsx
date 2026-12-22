'use client';

import Link from 'next/link';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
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
import { deleteMapLocation, listMapLocations, listMapCategories, saveMapArea, saveMapMarker, type MapArea, type MapMarker, type MapCategory } from '@/lib/supabase/map-locations';

type MapboxMap = any;
type GeoJSONSource = any;
type Basemap = 'street';
type PlaceResult = { id: string; place_name: string; center: [number, number] };

const styles: Record<Basemap, string> = {
  street: 'mapbox://styles/mapbox/streets-v11',
};

function ensureBoundaryLayers(map: MapboxMap) {
  if (!map.getSource('facility-boundary')) {
    map.addSource('facility-boundary', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'facility-boundary-fill', type: 'fill', source: 'facility-boundary', paint: { 'fill-color': '#00b894', 'fill-opacity': 0.12 } });
    map.addLayer({ id: 'facility-boundary-line', type: 'line', source: 'facility-boundary', paint: { 'line-color': '#00b894', 'line-width': 3, 'line-dasharray': [2, 1] } });
  }
  if (!map.getSource('operational-areas')) {
    map.addSource('operational-areas', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'operational-areas-fill', type: 'fill', source: 'operational-areas', paint: { 'fill-color': ['case', ['get', 'selected'], '#f59e0b', '#3b82f6'], 'fill-opacity': ['case', ['get', 'selected'], 0.3, 0.16] } });
    map.addLayer({ id: 'operational-areas-line', type: 'line', source: 'operational-areas', paint: { 'line-color': ['case', ['get', 'selected'], '#d97706', '#3b82f6'], 'line-width': ['case', ['get', 'selected'], 4, 2] } });
  }
  if (!map.getSource('internal-markers')) {
    map.addSource('internal-markers', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'internal-markers-circles', type: 'circle', source: 'internal-markers', paint: { 'circle-radius': ['case', ['get', 'selected'], 11, 7], 'circle-color': ['case', ['get', 'selected'], '#ffffff', ['match', ['get', 'category'], 'gate', '#ef4444', 'office', '#8b5cf6', 'battery', '#06b6d4', 'charger', '#14b8a6', 'checkpoint', '#f97316', 'entrance', '#22c55e', 'exit', '#64748b', '#f59e0b']], 'circle-stroke-color': ['case', ['get', 'selected'], '#f59e0b', '#ffffff'], 'circle-stroke-width': ['case', ['get', 'selected'], 4, 2] } });
  }
  if (!map.getSource('area-draft')) {
    map.addSource('area-draft', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'area-draft-fill', type: 'fill', source: 'area-draft', paint: { 'fill-color': '#3b82f6', 'fill-opacity': 0.2 } });
    map.addLayer({ id: 'area-draft-line', type: 'line', source: 'area-draft', paint: { 'line-color': '#3b82f6', 'line-width': 3, 'line-dasharray': [1, 1] } });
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
  const appliedBasemapRef = useRef<Basemap | null>(null);
  const facilityMarkerRef = useRef<any>(null);
  const boundaryPoints = useRef<[number, number][]>([]);
  const areaPoints = useRef<[number, number][]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [areas, setAreas] = useState<MapArea[]>([]);
  const [markers, setMarkers] = useState<MapMarker[]>([]);
  const [categories, setCategories] = useState<MapCategory[]>([]);
  const [showBoundary, setShowBoundary] = useState(true);
  const [drawingArea, setDrawingArea] = useState(false);
  const [boundaryPointCount, setBoundaryPointCount] = useState(0);
  const [areaPointCount, setAreaPointCount] = useState(0);
  const [placingMarker, setPlacingMarker] = useState(false);
  const [locationForm, setLocationForm] = useState<{ kind: 'area' | 'marker'; name: string; category: string; notes: string; coordinates: [number, number][]; geometry?: GeoJSON.Polygon | GeoJSON.MultiPolygon | GeoJSON.Point }>({ kind: 'area', name: '', category: 'general', notes: '', coordinates: [] });
  const [editingLocationId, setEditingLocationId] = useState<string | undefined>();
  const [selectedId, setSelectedId] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<{ kind: 'area' | 'marker'; id: string } | null>(null);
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
    const storedBoundary = window.localStorage.getItem('drivercalc-map-show-boundary');
    if (storedBoundary !== null) setShowBoundary(storedBoundary === 'true');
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
    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    mapRef.current = map;
    appliedBasemapRef.current = basemap;
    map.on('style.load', () => ensureBoundaryLayers(map));
    return () => {
      map.remove();
      mapRef.current = null;
      appliedBasemapRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (appliedBasemapRef.current !== basemap) {
      map.setStyle(styles[basemap]);
      appliedBasemapRef.current = basemap;
    }
    window.localStorage.setItem('drivercalc-map-basemap', basemap);
  }, [basemap]);

  useEffect(() => {
    if (!selectedId) { setCategories([]); return; }
    void listMapCategories(selectedId).then(setCategories).catch(error => toast.error(error instanceof Error ? error.message : 'Could not load map categories.'));
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) { setAreas([]); setMarkers([]); return; }
    let active = true;
    void listMapLocations(selectedId).then(data => { if (active) { setAreas(data.areas); setMarkers(data.markers); } }).catch(error => toast.error(error instanceof Error ? error.message : 'Could not load facility locations.'));
    return () => { active = false; };
  }, [selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const applyCategoryColors = () => {
      const areaColors = categories.filter(item => item.kind === 'area' && item.is_active).flatMap(item => [item.slug, item.color]);
      const markerColors = categories.filter(item => item.kind === 'marker' && item.is_active).flatMap(item => [item.slug, item.color]);
      const areaMatch = areaColors.length > 0
        ? ['match', ['get', 'category'], ...areaColors, '#3b82f6']
        : ['match', ['get', 'category'], 'general', '#3b82f6', '#3b82f6'];
      const markerMatch = markerColors.length > 0
        ? ['match', ['get', 'category'], ...markerColors, '#f59e0b']
        : ['match', ['get', 'category'], 'general', '#f59e0b', '#f59e0b'];
      if (map.getLayer('operational-areas-fill')) map.setPaintProperty('operational-areas-fill', 'fill-color', ['case', ['get', 'selected'], '#f59e0b', areaMatch]);
      if (map.getLayer('internal-markers-circles')) map.setPaintProperty('internal-markers-circles', 'circle-color', ['case', ['get', 'selected'], '#ffffff', markerMatch]);
    };
    if (map.isStyleLoaded()) applyCategoryColors();
    map.on('style.load', applyCategoryColors);
    return () => map.off('style.load', applyCategoryColors);
  }, [categories, token]);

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
      const areaSource = map.getSource('operational-areas') as GeoJSONSource | undefined;
      areaSource?.setData({ type: 'FeatureCollection', features: areas.map(area => ({ type: 'Feature' as const, properties: { id: area.id, name: area.name, category: area.category, selected: selectedLocation?.kind === 'area' && selectedLocation.id === area.id }, geometry: area.geometry })) });
      const markerSource = map.getSource('internal-markers') as GeoJSONSource | undefined;
      markerSource?.setData({ type: 'FeatureCollection', features: markers.map(marker => ({ type: 'Feature' as const, properties: { id: marker.id, name: marker.name, category: marker.category, selected: selectedLocation?.kind === 'marker' && selectedLocation.id === marker.id }, geometry: marker.geometry })) });
      for (const layerId of ['facility-boundary-fill', 'facility-boundary-line']) if (map.getLayer(layerId)) map.setLayoutProperty(layerId, 'visibility', showBoundary ? 'visible' : 'none');
    };
    map.on('style.load', applyBoundary);
    if (map.isStyleLoaded()) applyBoundary();
    if (typeof window !== 'undefined') window.localStorage.setItem('drivercalc-map-last-facility', selected.id);
    return () => { map.off('style.load', applyBoundary); facilityMarkerRef.current?.remove(); facilityMarkerRef.current = null; };
  }, [selected, token, areas, markers, showBoundary, selectedLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onClick = (event: any) => {
      if (pickingLocation) {
        setForm(current => ({ ...current, longitude: event.lngLat.lng, latitude: event.lngLat.lat }));
        setPickingLocation(false);
        map.getCanvas().style.removeProperty('cursor');
        toast.success('Facility map position selected. Save the facility to apply it.');
        return;
      }
      if (placingMarker) {
        setLocationForm({ kind: 'marker', name: '', category: 'general', notes: '', coordinates: [[event.lngLat.lng, event.lngLat.lat]] });
        setPlacingMarker(false);
        map.getCanvas().style.removeProperty('cursor');
        return;
      }
      if (drawingArea) {
        areaPoints.current = [...areaPoints.current, [event.lngLat.lng, event.lngLat.lat]];
        setAreaPointCount(areaPoints.current.length);
        const points = areaPoints.current;
        const source = map.getSource('area-draft') as GeoJSONSource | undefined;
        if (source && points.length >= 2) {
          const ring = points.length >= 3 ? [...points, points[0]] : points;
          source.setData({ type: 'Feature', properties: {}, geometry: points.length >= 3 ? { type: 'Polygon', coordinates: [ring] } : { type: 'LineString', coordinates: ring } } as GeoJSON.Feature);
        }
        return;
      }
      if (!drawing) return;
      boundaryPoints.current = [...boundaryPoints.current, [event.lngLat.lng, event.lngLat.lat]];
      setBoundaryPointCount(boundaryPoints.current.length);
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
  }, [drawing, pickingLocation, drawingArea, placingMarker]);

  const startEditing = (facility?: Facility) => {
    setForm(facility ? {
      name: facility.name,
      formatted_address: facility.formatted_address ?? '',
      description: facility.description ?? '',
      latitude: facility.latitude,
      longitude: facility.longitude,
      external_place_id: facility.external_place_id,
    } : emptyForm);
    setEditing(Boolean(facility));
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

  const beginArea = () => {
    if (!selected) return toast.error('Select or create a facility first.');
    if (drawing || placingMarker) return toast.error('Finish or cancel the current map action first.');
    areaPoints.current = [];
    setAreaPointCount(0);
    setDrawingArea(true);
    mapRef.current?.getCanvas().style.setProperty('cursor', 'crosshair');
    toast.message('Click around the operational area. Add at least three points.');
  };

  const cancelArea = () => {
    setDrawingArea(false); areaPoints.current = []; setAreaPointCount(0);
    mapRef.current?.getCanvas().style.removeProperty('cursor');
    const source = mapRef.current?.getSource('area-draft') as GeoJSONSource | undefined;
    source?.setData({ type: 'FeatureCollection', features: [] });
  };

  const saveArea = async () => {
    if (!selected || areaPoints.current.length < 3) return toast.error('Add at least three points to outline an area.');
    setLocationForm({ kind: 'area', name: '', category: 'general', notes: '', coordinates: [...areaPoints.current, areaPoints.current[0]] });
    setDrawingArea(false);
    setAreaPointCount(0);
    mapRef.current?.getCanvas().style.removeProperty('cursor');
  };

  const beginMarker = () => {
    if (!selected) return toast.error('Select or create a facility first.');
    if (drawing || drawingArea) return toast.error('Finish or cancel the current map action first.');
    setPlacingMarker(true);
    mapRef.current?.getCanvas().style.setProperty('cursor', 'crosshair');
    toast.message('Click the map where the internal marker should be placed.');
  };

  const editLocation = (kind: 'area' | 'marker', item: MapArea | MapMarker) => {
    let coordinates: [number, number][];
    if (kind === 'area') {
      const geometry = (item as MapArea).geometry;
      const ring = geometry.type === 'Polygon' ? geometry.coordinates[0] : geometry.coordinates[0][0];
      coordinates = ring.map(point => [point[0], point[1]] as [number, number]);
    } else {
      const point = (item as MapMarker).geometry.coordinates;
      coordinates = [[point[0], point[1]] as [number, number]];
    }
    setEditingLocationId(item.id);
    setLocationForm({ kind, name: item.name, category: item.category, notes: item.notes ?? '', coordinates: coordinates.map(point => [point[0], point[1]] as [number, number]), geometry: item.geometry });
  };

  const saveLocation = async () => {
    if (!selected || !locationForm.name.trim() || !locationForm.coordinates.length) return toast.error('Enter a name and choose a map location.');
    setSaving(true);
    try {
      if (locationForm.kind === 'area') {
        await saveMapArea({ facility_id: selected.id, name: locationForm.name.trim(), category: locationForm.category, notes: locationForm.notes.trim() || null, geometry: (locationForm.geometry?.type === 'Polygon' || locationForm.geometry?.type === 'MultiPolygon') ? locationForm.geometry : { type: 'Polygon', coordinates: [locationForm.coordinates] } }, editingLocationId);
      } else {
        await saveMapMarker({ facility_id: selected.id, name: locationForm.name.trim(), category: locationForm.category, notes: locationForm.notes.trim() || null, geometry: locationForm.geometry?.type === 'Point' ? locationForm.geometry : { type: 'Point', coordinates: locationForm.coordinates[0] } }, editingLocationId);
      }
      const data = await listMapLocations(selected.id);
      setAreas(data.areas); setMarkers(data.markers);
      const map = mapRef.current;
      if (map?.isStyleLoaded()) {
        const areaSource = map.getSource('operational-areas') as GeoJSONSource | undefined;
        areaSource?.setData({ type: 'FeatureCollection', features: data.areas.map(area => ({ type: 'Feature' as const, properties: { id: area.id, name: area.name, category: area.category, selected: selectedLocation?.kind === 'area' && selectedLocation.id === area.id }, geometry: area.geometry })) });
        const markerSource = map.getSource('internal-markers') as GeoJSONSource | undefined;
        markerSource?.setData({ type: 'FeatureCollection', features: data.markers.map(marker => ({ type: 'Feature' as const, properties: { id: marker.id, name: marker.name, category: marker.category, selected: selectedLocation?.kind === 'marker' && selectedLocation.id === marker.id }, geometry: marker.geometry })) });
        map.triggerRepaint();
      }
      setLocationForm({ kind: 'area', name: '', category: 'general', notes: '', coordinates: [] });
      setEditingLocationId(undefined);
      const source = mapRef.current?.getSource('area-draft') as GeoJSONSource | undefined;
      source?.setData({ type: 'FeatureCollection', features: [] });
      toast.success(locationForm.kind === 'area' ? 'Operational area saved.' : 'Internal marker saved.');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save map location.'); }
    finally { setSaving(false); }
  };

  const removeLocation = async (kind: 'area' | 'marker', id: string, name: string) => {
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return;
    try {
      await deleteMapLocation(kind, id);
      if (selected) { const data = await listMapLocations(selected.id); setAreas(data.areas); setMarkers(data.markers); }
      toast.success(kind === 'area' ? 'Area deleted.' : 'Marker deleted.');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not delete map location.'); }
  };

  const beginBoundary = () => {
    if (!selected) return toast.error('Select or create a facility first.');
    if (drawingArea || placingMarker) return toast.error('Finish or cancel the current map action first.');
    boundaryPoints.current = [];
    setBoundaryPointCount(0);
    setDrawing(true);
    mapRef.current?.getCanvas().style.setProperty('cursor', 'crosshair');
    toast.message('Click around the facility perimeter. Add at least three points.');
  };

  const cancelBoundary = () => {
    setDrawing(false);
    boundaryPoints.current = [];
    setBoundaryPointCount(0);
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

  const clearBoundary = async () => {
    if (!selected || !selected.boundary || !window.confirm('Remove the saved facility boundary?')) return;
    setSaving(true);
    try {
      const saved = await saveFacility({ name: selected.name, boundary: null }, selected.id);
      await refreshFacilities(saved.id);
      toast.success('Facility boundary removed.');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not remove facility boundary.'); }
    finally { setSaving(false); }
  };

  const focusLocation = (kind: 'area' | 'marker', item: MapArea | MapMarker) => {
    setSelectedLocation({ kind, id: item.id });
    const map = mapRef.current;
    if (!map) return;
    if (kind === 'marker') {
      const point = (item as MapMarker).geometry.coordinates;
      map.flyTo({ center: [point[0], point[1]], zoom: Math.max(map.getZoom(), 16), essential: true });
      return;
    }
    const bounds = new mapboxgl.LngLatBounds();
    const addCoordinates = (coordinates: unknown): void => {
      if (!Array.isArray(coordinates)) return;
      if (coordinates.length >= 2 && typeof coordinates[0] === 'number' && typeof coordinates[1] === 'number') {
        bounds.extend([coordinates[0], coordinates[1]]);
        return;
      }
      coordinates.forEach(addCoordinates);
    };
    addCoordinates((item as MapArea).geometry.coordinates);
    if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 90, maxZoom: 17, duration: 700 });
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
          <Button onClick={beginBoundary} disabled={!selected || drawing || drawingArea || placingMarker}><Pencil /> Draw boundary</Button>
          <Button variant="outline" onClick={beginArea} disabled={!selected || drawingArea || drawing || placingMarker}><Plus /> Add area</Button>
          <Button variant="outline" onClick={beginMarker} disabled={!selected || placingMarker || drawing || drawingArea}><MapPinned /> Add marker</Button>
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
          {selected && <div className="border-b border-border bg-muted/20 p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Map features</h2><p className="text-xs text-muted-foreground">Review and manage the operational areas and internal pins for this facility.</p></div><span className="text-xs text-muted-foreground">{areas.length} areas · {markers.length} pins</span></div><div className="grid gap-4 md:grid-cols-2">
            <section className="min-w-0"><div className="mb-2 flex items-center justify-between"><div className="flex items-center justify-between"><h3 className="font-semibold">Operational areas</h3><Link href="/map/categories" className="text-xs font-medium text-primary hover:underline">Manage categories</Link></div><span className="text-xs text-muted-foreground">{areas.length}</span></div>{areas.length === 0 ? <p className="text-sm text-muted-foreground">No operational areas defined.</p> : <div className="max-h-56 space-y-2 overflow-y-auto pr-1">{areas.map(area => <div key={area.id} className="flex items-start justify-between gap-2 rounded-lg border border-border p-3"><button type="button" onClick={() => focusLocation('area', area)} className="min-w-0 flex-1 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><p className={`text-sm font-medium ${selectedLocation?.kind === 'area' && selectedLocation.id === area.id ? 'text-amber-600' : ''}`}>{area.name}</p><p className="text-xs capitalize text-muted-foreground">{area.category}{area.notes ? ` · ${area.notes}` : ''}</p></button><div className="flex shrink-0 gap-1"><Button size="icon-sm" variant="ghost" aria-label={`Edit ${area.name}`} onClick={() => editLocation('area', area)}><Pencil /></Button><Button size="icon-sm" variant="ghost" aria-label={`Delete ${area.name}`} onClick={() => void removeLocation('area', area.id, area.name)}><Trash2 /></Button></div></div>)}</div>}</section>
            <section className="min-w-0"><div className="mb-2 flex items-center justify-between"><h3 className="font-semibold">Internal markers</h3><span className="text-xs text-muted-foreground">{markers.length}</span></div>{markers.length === 0 ? <p className="text-sm text-muted-foreground">No internal markers defined.</p> : <div className="max-h-56 space-y-2 overflow-y-auto pr-1">{markers.map(marker => <div key={marker.id} className="flex items-start justify-between gap-2 rounded-lg border border-border p-3"><button type="button" onClick={() => focusLocation('marker', marker)} className="min-w-0 flex-1 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><p className={`text-sm font-medium ${selectedLocation?.kind === 'marker' && selectedLocation.id === marker.id ? 'text-amber-600' : ''}`}>{marker.name}</p><p className="text-xs capitalize text-muted-foreground">{marker.category}{marker.notes ? ` · ${marker.notes}` : ''}</p></button><div className="flex shrink-0 gap-1"><Button size="icon-sm" variant="ghost" aria-label={`Edit ${marker.name}`} onClick={() => editLocation('marker', marker)}><Pencil /></Button><Button size="icon-sm" variant="ghost" aria-label={`Delete ${marker.name}`} onClick={() => void removeLocation('marker', marker.id, marker.name)}><Trash2 /></Button></div></div>)}</div>}</section>
          </div></div>}
          {locationForm.coordinates.length > 0 && <div className="border-t border-border bg-card p-4"><h3 className="font-semibold">{editingLocationId ? 'Edit' : 'New'} {locationForm.kind === 'area' ? 'operational area' : 'internal marker'}</h3><div className="mt-3 grid gap-3 md:grid-cols-2"><label className="space-y-1 text-xs font-medium">Name<Input value={locationForm.name} onChange={event => setLocationForm(current => ({ ...current, name: event.target.value }))} placeholder={locationForm.kind === 'area' ? 'e.g. Vehicle staging' : 'e.g. Battery station'} /></label><label className="space-y-1 text-xs font-medium">Category<select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={locationForm.category} onChange={event => setLocationForm(current => ({ ...current, category: event.target.value }))}>{categories.filter(category => category.kind === locationForm.kind).map(category => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></label><label className="space-y-1 text-xs font-medium md:col-span-2">Description / notes<Textarea rows={2} value={locationForm.notes} onChange={event => setLocationForm(current => ({ ...current, notes: event.target.value }))} placeholder="Optional details for staff" /></label></div><div className="mt-3 flex justify-end gap-2"><Button variant="outline" onClick={() => { setLocationForm({ kind: 'area', name: '', category: 'general', notes: '', coordinates: [] }); setEditingLocationId(undefined); }}>Cancel</Button><Button onClick={() => void saveLocation()} loading={saving}>Save location</Button></div></div>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3">
            <div className="min-w-0"><p className="text-xs text-muted-foreground">CURRENT FACILITY</p><p className="truncate font-semibold">{selected?.name ?? 'Select a facility'}</p></div>
            <span className="rounded-md border border-border bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">Street basemap</span>
          </div>
          <div className="relative h-[560px] bg-muted sm:h-[680px]">
            {token ? <div ref={mapContainer} className="absolute inset-0" /> : <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground"><MapIcon className="h-12 w-12 opacity-40" /><p className="font-medium">Map preview unavailable</p><p className="max-w-sm text-sm">Configure a Mapbox public token to load the interactive map, search addresses, and draw facility boundaries.</p></div>}
            {drawing && <div className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card/95 p-2 shadow-lg backdrop-blur"><span className="px-2 text-xs font-medium">{boundaryPointCount} points</span><Button size="sm" onClick={() => void saveBoundary()} disabled={saving || boundaryPointCount < 3}><Check /> Save boundary</Button><Button size="sm" variant="outline" onClick={cancelBoundary}><X /> Cancel</Button></div>}
            {drawingArea && <div className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card/95 p-2 shadow-lg backdrop-blur"><span className="px-2 text-xs font-medium">{areaPointCount} points · area</span><Button size="sm" onClick={() => void saveArea()} disabled={areaPointCount < 3}><Check /> Continue</Button><Button size="sm" variant="outline" onClick={cancelArea}><X /> Cancel</Button></div>}
            {placingMarker && <div className="absolute left-3 top-3 z-10 rounded-lg border border-border bg-card/95 px-3 py-2 text-xs shadow-lg">Click map to place marker · <button className="font-semibold text-primary" onClick={() => { setPlacingMarker(false); mapRef.current?.getCanvas().style.removeProperty('cursor'); }}>Cancel</button></div>}
            {token && <div className="absolute bottom-3 right-3 z-10 max-w-[220px] rounded-lg border border-border bg-card/95 p-3 text-xs shadow-lg backdrop-blur">
              <p className="mb-2 font-semibold">Map legend</p>
              <div className="space-y-2">
                <div className="flex items-center gap-2"><span className="h-3 w-5 rounded-sm border-2 border-dashed border-emerald-500 bg-emerald-500/15" /> Facility boundary</div>
                <div className="flex items-center gap-2"><span className="h-3 w-5 rounded-sm border-2 border-blue-500 bg-blue-500/20" /> Operational area</div>
                <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-white bg-amber-500 shadow" /> General marker</div>
                <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-white bg-red-500 shadow" /> Gate</div>
                <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-white bg-cyan-500 shadow" /> Battery / charger</div>
                <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-white bg-violet-500 shadow" /> Office</div>
                <p className="border-t border-border pt-2 text-muted-foreground">Selected items are highlighted in amber.</p>
              </div>
            </div>}
            {selected && !drawing && !drawingArea && <div className="absolute right-3 top-3 z-10 flex gap-2"><Button size="sm" variant="secondary" onClick={() => setShowBoundary(value => { window.localStorage.setItem('drivercalc-map-show-boundary', String(!value)); return !value; })}>{showBoundary ? 'Hide facility boundary' : 'Show facility boundary'}</Button>{selected.boundary && <Button size="sm" variant="secondary" onClick={() => void clearBoundary()} disabled={saving}>Remove boundary</Button>}</div>}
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
