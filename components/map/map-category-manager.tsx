'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { listFacilities, type Facility } from '@/lib/supabase/facilities';
import { deleteMapCategory, listMapCategories, saveMapCategory, setMapCategoryActive, type MapCategory } from '@/lib/supabase/map-locations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const defaults = [
  {kind:'area' as const,slug:'general',name:'General',color:'#3b82f6'},
  {kind:'area' as const,slug:'staging',name:'Staging',color:'#0ea5e9'},
  {kind:'area' as const,slug:'parking',name:'Parking',color:'#22c55e'},
  {kind:'area' as const,slug:'storage',name:'Storage',color:'#a855f7'},
  {kind:'area' as const,slug:'loading',name:'Loading',color:'#f97316'},
  {kind:'area' as const,slug:'restricted',name:'Restricted',color:'#ef4444'},
  {kind:'area' as const,slug:'maintenance',name:'Maintenance',color:'#eab308'},
  {kind:'marker' as const,slug:'general',name:'General',color:'#f59e0b'},
  {kind:'marker' as const,slug:'gate',name:'Gate',color:'#ef4444'},
  {kind:'marker' as const,slug:'office',name:'Office',color:'#8b5cf6'},
  {kind:'marker' as const,slug:'battery',name:'Battery',color:'#06b6d4'},
  {kind:'marker' as const,slug:'charger',name:'Charger',color:'#14b8a6'},
  {kind:'marker' as const,slug:'checkpoint',name:'Checkpoint',color:'#f97316'},
  {kind:'marker' as const,slug:'entrance',name:'Entrance',color:'#22c55e'},
  {kind:'marker' as const,slug:'exit',name:'Exit',color:'#64748b'},
];

export default function MapCategoryManager() {
  const [facilities,setFacilities]=useState<Facility[]>([]);
  const [facilityId,setFacilityId]=useState('');
  const [categories,setCategories]=useState<MapCategory[]>([]);
  const [kind,setKind]=useState<'area'|'marker'>('area');
  const [name,setName]=useState('');
  const [color,setColor]=useState('#3b82f6');
  const [busy,setBusy]=useState(false);
  const slug=useMemo(()=>name.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40),[name]);
  async function refresh(id=facilityId) { if(!id)return; setCategories(await listMapCategories(id, undefined, true)); }
  useEffect(()=>{ void listFacilities().then(rows=>{setFacilities(rows);const id=rows[0]?.id??'';setFacilityId(id);if(id)void listMapCategories(id, undefined, true).then(setCategories).catch(e=>toast.error(e.message));}).catch(e=>toast.error(e.message)); },[]);
  async function add() {
    if(!facilityId||!name.trim()||!slug)return;
    setBusy(true);
    try {
      const saved=await saveMapCategory({facility_id:facilityId,kind,slug,name:name.trim(),color,icon:null});
      setCategories(rows=>[...rows.filter(row=>row.id!==saved.id),saved].sort((a,b)=>a.sort_order-b.sort_order||a.name.localeCompare(b.name)));
      setName(''); toast.success('Category saved.');
    } catch(e) { toast.error(e instanceof Error?e.message:'Could not save category.'); }
    finally {setBusy(false);}
  }
  async function toggle(row:MapCategory) {
    try {await setMapCategoryActive(row.id,!row.is_active);await refresh();} catch(e){toast.error(e instanceof Error?e.message:'Could not update category.');}
  }
  async function remove(row:MapCategory) {
    if(!window.confirm(`Delete category "${row.name}"? Existing map locations keep their category value and will display as uncategorized.`))return;
    try {await deleteMapCategory(row.id);await refresh();} catch(e){toast.error(e instanceof Error?e.message:'Could not delete category.');}
  }
  return <section className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
    <div><h1 className="text-2xl font-semibold">Map categories</h1><p className="mt-1 text-sm text-muted-foreground">Manage the labels and colors used for operational areas and internal pins at each facility.</p></div>
    <label className="block space-y-1 text-sm font-medium">Facility<select className="flex h-10 w-full rounded-md border border-input bg-background px-3" value={facilityId} onChange={e=>{setFacilityId(e.target.value);void refresh(e.target.value).catch(err=>toast.error(err.message));}}>{facilities.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
    <div className="flex gap-2"><Button variant={kind==='area'?'default':'outline'} onClick={()=>{setKind('area');setColor('#3b82f6');}}>Area categories</Button><Button variant={kind==='marker'?'default':'outline'} onClick={()=>{setKind('marker');setColor('#f59e0b');}}>Pin categories</Button></div>
    <div className="grid gap-2 rounded-xl border border-border p-4 sm:grid-cols-[1fr_90px_auto]">
      <label className="space-y-1 text-xs font-medium">Category name<Input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. EV inspection" /></label>
      <label className="space-y-1 text-xs font-medium">Color<input aria-label="Category color" type="color" value={color} onChange={e=>setColor(e.target.value)} className="h-10 w-full cursor-pointer rounded-md border border-input bg-background p-1"/></label>
      <div className="flex items-end"><Button disabled={!name.trim()||busy||!facilityId} onClick={()=>void add()} loading={busy}>Add category</Button></div>
      {name.trim()&&<p className="text-xs text-muted-foreground sm:col-span-3">Category key: {slug}</p>}
    </div>
    <div className="space-y-2">{categories.filter(row=>row.kind===kind).map(row=><div key={row.id} className="flex items-center gap-3 rounded-lg border border-border p-3"><span className="size-4 shrink-0 rounded-full" style={{backgroundColor:row.color}}/><div className="min-w-0 flex-1"><p className="text-sm font-medium">{row.name}</p><p className="text-xs text-muted-foreground">{row.slug}</p></div><Button size="sm" variant="outline" onClick={()=>void toggle(row)}>{row.is_active?'Disable':'Enable'}</Button><Button size="sm" variant="ghost" onClick={()=>void remove(row)}>Delete</Button></div>)}</div>
    <p className="text-xs text-muted-foreground">Categories are stored in Supabase per facility. Existing areas and pins are not deleted when a category is disabled or removed.</p>
  </section>;
}
