'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Plus, UserCheck, X } from 'lucide-react';
import {
  DEFAULT_STAFF_ROLES,
  isVanAsset,
  normalizeStaffMember,
  staffCanFillAssetPosition,
  STAFF_ROLES_STORAGE_KEY,
  type AssetStaffPosition,
  type FleetAsset,
  type StaffMember,
  type StaffRole,
} from '@/lib/operations/fleet';

type Assignment = { id: string; assetId: string; staffId: string; shift: string; assignedAt: string; position?: AssetStaffPosition };
const ASSET_KEY = 'drivercalc-fleet-assets';
const STAFF_KEY = 'drivercalc-staff-roster';
const ASSIGNMENT_KEY = 'drivercalc-resource-assignments';
const inputClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
const makeId = () => typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now() + Math.random());

export default function ResourceAssignments() {
  const [assets, setAssets] = useState<FleetAsset[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [roles, setRoles] = useState<StaffRole[]>(DEFAULT_STAFF_ROLES);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [assetId, setAssetId] = useState('');
  const [position, setPosition] = useState<AssetStaffPosition>('crew');
  const [staffId, setStaffId] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const a = localStorage.getItem(ASSET_KEY);
      const s = localStorage.getItem(STAFF_KEY);
      const x = localStorage.getItem(ASSIGNMENT_KEY);
      const savedRoles = localStorage.getItem(STAFF_ROLES_STORAGE_KEY);
      const configuredRoles = savedRoles ? JSON.parse(savedRoles) as StaffRole[] : DEFAULT_STAFF_ROLES;
      const safeRoles = Array.isArray(configuredRoles) ? configuredRoles : DEFAULT_STAFF_ROLES;
      setRoles(safeRoles);
      if (a) setAssets(JSON.parse(a) as FleetAsset[]);
      if (s) {
        const parsed = JSON.parse(s) as StaffMember[];
        if (Array.isArray(parsed)) setStaff(parsed.map(person => normalizeStaffMember(person, safeRoles)));
      }
      if (x) setAssignments(JSON.parse(x) as Assignment[]);
    } catch {
      localStorage.removeItem(ASSIGNMENT_KEY);
    } finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(ASSET_KEY, JSON.stringify(assets));
    localStorage.setItem(STAFF_KEY, JSON.stringify(staff));
    localStorage.setItem(ASSIGNMENT_KEY, JSON.stringify(assignments));
  }, [assets, staff, assignments, loaded]);

  const selectedAsset = assets.find(asset => asset.id === assetId);
  const vanSelected = Boolean(selectedAsset && isVanAsset(selectedAsset));
  const effectivePosition: AssetStaffPosition = vanSelected ? position : 'crew';
  const availableAssets = assets.filter(asset => asset.status !== 'maintenance' && asset.status !== 'out_of_service');
  const occupiedSlot = vanSelected && assignments.some(item => item.assetId === assetId && (item.position ?? 'crew') === effectivePosition);
  const availableStaff = useMemo(() => staff.filter(person =>
    person.status === 'available'
    && !assignments.some(item => item.staffId === person.id)
    && staffCanFillAssetPosition(person, effectivePosition, roles)
  ), [staff, assignments, effectivePosition, roles]);

  function selectAsset(nextAssetId: string) {
    const nextAsset = assets.find(asset => asset.id === nextAssetId);
    setAssetId(nextAssetId);
    setStaffId('');
    setPosition(nextAsset && isVanAsset(nextAsset) ? 'driver' : 'crew');
  }

  function assign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const asset = assets.find(item => item.id === assetId);
    const person = staff.find(item => item.id === staffId);
    const assignmentPosition: AssetStaffPosition = asset && isVanAsset(asset) ? position : 'crew';
    if (!asset || !person || person.status !== 'available') return;
    if (assignments.some(item => item.staffId === person.id)) return;
    if (!staffCanFillAssetPosition(person, assignmentPosition, roles)) return;
    if (asset.status === 'maintenance' || asset.status === 'out_of_service') return;
    if (assignmentPosition !== 'crew' && assignments.some(item => item.assetId === asset.id && (item.position ?? 'crew') === assignmentPosition)) return;

    setAssignments(current => [{ id: makeId(), assetId: asset.id, staffId: person.id, shift: person.shift, assignedAt: new Date().toISOString(), position: assignmentPosition }, ...current]);
    setStaff(current => current.map(item => item.id === person.id ? { ...item, status: 'assigned' } : item));
    setAssets(current => current.map(item => item.id === asset.id ? { ...item, status: 'assigned', assignedStaff: item.assignedStaff + 1 } : item));
    setStaffId('');
  }

  function unassign(item: Assignment) {
    setAssignments(current => current.filter(assignment => assignment.id !== item.id));
    setStaff(current => current.map(person => person.id === item.staffId ? { ...person, status: 'available' } : person));
    setAssets(current => current.map(asset => asset.id === item.assetId ? { ...asset, assignedStaff: Math.max(0, asset.assignedStaff - 1), status: asset.assignedStaff <= 1 ? 'available' : 'assigned' } : asset));
  }

  const positionLabel = (item: Assignment) => {
    const value = item.position ?? 'crew';
    return value === 'driver' ? 'Driver' : value === 'lead' ? 'Lead' : 'Crew';
  };

  return <main className="mx-auto max-w-[1100px] space-y-6 px-4 py-8 sm:px-6">
    <div>
      <Link href="/fleet" className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Fleet & staffing</Link>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Resource planning</p>
      <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Staff assignments</h1>
      <p className="mt-2 text-sm text-muted-foreground">Assign van Drivers and Leads to their dedicated positions. Employees must hold the matching qualification.</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      <Metric label="Assets available for assignment" value={availableAssets.length} />
      <Metric label="Available staff" value={availableStaff.length} />
      <Metric label="Active assignments" value={assignments.length} />
    </div>
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <h2 className="font-display text-lg font-semibold">Create assignment</h2>
      <form onSubmit={assign} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:items-end">
        <Field label="Fleet asset"><select required value={assetId} onChange={event => selectAsset(event.target.value)} className={inputClass}><option value="">Select asset</option>{availableAssets.map(asset => <option key={asset.id} value={asset.id}>{asset.name} · {asset.category}</option>)}</select></Field>
        {vanSelected ? <Field label="Van position"><select value={position} onChange={event => { setPosition(event.target.value as AssetStaffPosition); setStaffId(''); }} className={inputClass}><option value="driver">Driver</option><option value="lead">Lead</option></select></Field> : <Field label="Assignment position"><input readOnly value="General crew" className={inputClass} /></Field>}
        <Field label="Qualified available employee"><select required value={staffId} onChange={event => setStaffId(event.target.value)} className={inputClass}><option value="">Select employee</option>{availableStaff.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select></Field>
        <button disabled={!loaded || !assetId || !staffId || Boolean(occupiedSlot)} className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"><Plus className="h-4 w-4" /> Assign</button>
      </form>
      {occupiedSlot && <p role="status" className="mt-3 text-xs text-amber-700 dark:text-amber-300">This van already has an assigned {position}.</p>}
      {vanSelected && <p className="mt-3 text-xs text-muted-foreground">Each van has one Driver slot and one Lead slot. The employee must have the matching qualification in the staff roster.</p>}
      {(!assets.length || !staff.length) && <p className="mt-3 text-xs text-muted-foreground">Register fleet assets and employees first. This page reads the same browser-local records as Fleet & Staffing.</p>}
    </section>
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="border-b border-border p-4"><h2 className="font-display text-lg font-semibold">Current assignments</h2><p className="text-xs text-muted-foreground">{assignments.length} assignments · one active assignment per employee</p></div>
      {!loaded ? <p className="p-6 text-sm text-muted-foreground">Loading…</p> : assignments.length === 0 ? <div className="p-8 text-center text-sm text-muted-foreground">No active assignments. Create one above.</div> : <div className="divide-y divide-border">{assignments.map(item => {
        const person = staff.find(member => member.id === item.staffId);
        const asset = assets.find(member => member.id === item.assetId);
        return <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><UserCheck className="h-4 w-4" /></span><div><p className="font-semibold">{person?.name ?? 'Employee record missing'} <span className="ml-2 text-xs font-medium text-primary">{positionLabel(item)}</span></p><p className="text-xs text-muted-foreground">{asset?.name ?? 'Asset record missing'} · Regular shift (06:00–14:45)</p></div></div><button onClick={() => unassign(item)} className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm hover:bg-muted"><X className="h-4 w-4" /> Unassign</button></article>;
      })}</div>}
    </section>
    <p className="text-xs text-muted-foreground">Existing assignments without a saved position remain visible as general crew. Assignments are stored locally in this browser; overlapping shift times and cross-device changes are not yet validated.</p>
  </main>;
}

function Metric({ label, value }: { label: string; value: number }) { return <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 font-mono text-3xl font-bold tabular-nums">{value}</p></div>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block space-y-1.5"><span className="text-xs font-medium text-muted-foreground">{label}</span>{children}</label>; }
