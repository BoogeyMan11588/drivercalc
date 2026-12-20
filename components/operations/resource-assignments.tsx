'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Trash2, UserCheck, X } from 'lucide-react';
import type { FleetAsset, StaffMember } from '@/lib/operations/fleet';

type Assignment = { id: string; assetId: string; staffId: string; shift: string; assignedAt: string };
const ASSET_KEY = 'drivercalc-fleet-assets';
const STAFF_KEY = 'drivercalc-staff-roster';
const ASSIGNMENT_KEY = 'drivercalc-resource-assignments';
const inputClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
const makeId = () => typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now() + Math.random());

export default function ResourceAssignments() {
  const [assets, setAssets] = useState<FleetAsset[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [assetId, setAssetId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const a = localStorage.getItem(ASSET_KEY);
      const s = localStorage.getItem(STAFF_KEY);
      const x = localStorage.getItem(ASSIGNMENT_KEY);
      if (a) setAssets(JSON.parse(a) as FleetAsset[]);
      if (s) setStaff(JSON.parse(s) as StaffMember[]);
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

  const availableAssets = assets.filter(a => a.status !== 'maintenance' && a.status !== 'out_of_service');
  const availableStaff = staff.filter(s => s.status === 'available' && !assignments.some(a => a.staffId === s.id));

  function assign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const asset = assets.find(a => a.id === assetId);
    const person = staff.find(s => s.id === staffId);
    if (!asset || !person || person.status !== 'available' || assignments.some(a => a.staffId === person.id) || asset.status === 'maintenance' || asset.status === 'out_of_service') return;
    setAssignments(current => [{ id: makeId(), assetId: asset.id, staffId: person.id, shift: person.shift, assignedAt: new Date().toISOString() }, ...current]);
    setStaff(current => current.map(s => s.id === person.id ? { ...s, status: 'assigned' } : s));
    setAssets(current => current.map(a => a.id === asset.id ? { ...a, status: 'assigned', assignedStaff: a.assignedStaff + 1 } : a));
    setStaffId('');
  }

  function unassign(item: Assignment) {
    setAssignments(current => current.filter(a => a.id !== item.id));
    setStaff(current => current.map(s => s.id === item.staffId ? { ...s, status: 'available' } : s));
    setAssets(current => current.map(a => a.id === item.assetId ? { ...a, assignedStaff: Math.max(0, a.assignedStaff - 1), status: a.assignedStaff <= 1 ? 'available' : 'assigned' } : a));
  }

  return <main className="mx-auto max-w-[1100px] space-y-6 px-4 py-8 sm:px-6">
    <div>
      <Link href="/fleet" className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Fleet & staffing</Link>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Resource planning</p>
      <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Staff assignments</h1>
      <p className="mt-2 text-sm text-muted-foreground">Allocate available employees to active fleet assets without double-booking staff.</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      <Metric label="Assets available for assignment" value={availableAssets.length} />
      <Metric label="Available staff" value={availableStaff.length} />
      <Metric label="Active assignments" value={assignments.length} />
    </div>
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <h2 className="font-display text-lg font-semibold">Create assignment</h2>
      <form onSubmit={assign} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Fleet asset"><select required value={assetId} onChange={e => setAssetId(e.target.value)} className={inputClass}><option value="">Select asset</option>{availableAssets.map(a => <option key={a.id} value={a.id}>{a.name} · {a.category}</option>)}</select></Field>
        <Field label="Available employee"><select required value={staffId} onChange={e => setStaffId(e.target.value)} className={inputClass}><option value="">Select employee</option>{availableStaff.map(s => <option key={s.id} value={s.id}>{s.name} · {s.role} · {s.shift}</option>)}</select></Field>
        <button disabled={!loaded || !assetId || !staffId} className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"><Plus className="h-4 w-4" /> Assign</button>
      </form>
      {(!assets.length || !staff.length) && <p className="mt-3 text-xs text-muted-foreground">Register fleet assets and employees first. This page reads the same browser-local records as Fleet & Staffing.</p>}
    </section>
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="border-b border-border p-4"><h2 className="font-display text-lg font-semibold">Current assignments</h2><p className="text-xs text-muted-foreground">{assignments.length} assignments · one active assignment per employee</p></div>
      {!loaded ? <p className="p-6 text-sm text-muted-foreground">Loading…</p> : assignments.length === 0 ? <div className="p-8 text-center text-sm text-muted-foreground">No active assignments. Create one above.</div> : <div className="divide-y divide-border">{assignments.map(item => {
        const person = staff.find(s => s.id === item.staffId);
        const asset = assets.find(a => a.id === item.assetId);
        return <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><UserCheck className="h-4 w-4" /></span><div><p className="font-semibold">{person?.name ?? 'Employee record missing'}</p><p className="text-xs text-muted-foreground">{asset?.name ?? 'Asset record missing'} · {item.shift} shift</p></div></div><button onClick={() => unassign(item)} className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm hover:bg-muted"><X className="h-4 w-4" /> Unassign</button></article>;
      })}</div>}
    </section>
    <p className="text-xs text-muted-foreground">Assignments are stored locally in this browser. This prototype does not yet validate certifications, overlapping shift times, or cross-device changes.</p>
  </main>;
}
function Metric({ label, value }: { label: string; value: number }) { return <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 font-mono text-3xl font-bold tabular-nums">{value}</p></div>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block space-y-1.5"><span className="text-xs font-medium text-muted-foreground">{label}</span>{children}</label>; }
