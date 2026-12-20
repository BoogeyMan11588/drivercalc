'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bus, CarFront, HardHat, Plus, Trash2, Users, Wrench } from 'lucide-react';
import { availableStaffCount, capacitySummary, type AssetStatus, type CapacityType, type FleetAsset, type StaffMember } from '@/lib/operations/fleet';

const ASSET_KEY = 'drivercalc-fleet-assets';
const STAFF_KEY = 'drivercalc-staff-roster';
const capacityLabels: Record<CapacityType, string> = {
  vehicle_transport: 'Vehicles moved',
  employee_transport: 'Passengers',
  workforce_equipment: 'Workforce / work units',
};
const capacityUnits: Record<CapacityType, string> = {
  vehicle_transport: 'vehicles / cycle',
  employee_transport: 'seats',
  workforce_equipment: 'workers / jobs per shift',
};
const assetStatusLabels: Record<AssetStatus, string> = {
  available: 'Available', assigned: 'Assigned', maintenance: 'Maintenance', out_of_service: 'Out of service',
};
const inputClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

function makeId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now() + Math.random());
}

export default function FleetStaffing() {
  const [assets, setAssets] = useState<FleetAsset[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<'fleet' | 'staff'>('fleet');
  const [assetForm, setAssetForm] = useState({ name: '', category: 'Shuttle van', capacityType: 'employee_transport' as CapacityType, capacity: '12', cycleMinutes: '30', status: 'available' as AssetStatus, assignedStaff: '1', notes: '' });
  const [staffForm, setStaffForm] = useState({ name: '', role: 'Driver', shift: 'Day', qualifications: '' });

  useEffect(() => {
    try {
      const savedAssets = localStorage.getItem(ASSET_KEY);
      const savedStaff = localStorage.getItem(STAFF_KEY);
      if (savedAssets) setAssets(JSON.parse(savedAssets) as FleetAsset[]);
      if (savedStaff) setStaff(JSON.parse(savedStaff) as StaffMember[]);
    } catch {
      localStorage.removeItem(ASSET_KEY);
      localStorage.removeItem(STAFF_KEY);
    } finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem(ASSET_KEY, JSON.stringify(assets));
      localStorage.setItem(STAFF_KEY, JSON.stringify(staff));
    }
  }, [assets, staff, loaded]);

  const summary = useMemo(() => capacitySummary(assets), [assets]);
  const availableStaff = availableStaffCount(staff);

  function addAsset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const capacity = Number(assetForm.capacity);
    const cycleMinutes = Number(assetForm.cycleMinutes);
    const assignedStaff = Number(assetForm.assignedStaff);
    if (!assetForm.name.trim() || !Number.isFinite(capacity) || capacity <= 0 || !Number.isFinite(cycleMinutes) || cycleMinutes < 0 || !Number.isInteger(assignedStaff) || assignedStaff < 0) return;
    setAssets((current) => [{ id: makeId(), ...assetForm, name: assetForm.name.trim(), capacity, capacityUnit: capacityUnits[assetForm.capacityType], cycleMinutes, assignedStaff, notes: assetForm.notes.trim() }, ...current]);
    setAssetForm({ name: '', category: 'Shuttle van', capacityType: 'employee_transport', capacity: '12', cycleMinutes: '30', status: 'available', assignedStaff: '1', notes: '' });
  }

  function addStaff(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!staffForm.name.trim()) return;
    setStaff((current) => [{ id: makeId(), name: staffForm.name.trim(), role: staffForm.role.trim(), shift: staffForm.shift, qualifications: staffForm.qualifications.trim(), status: 'available' }, ...current]);
    setStaffForm({ name: '', role: 'Driver', shift: 'Day', qualifications: '' });
  }

  return (
    <main className="mx-auto max-w-[1200px] space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/" className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Operations overview</Link>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Resource planning</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">Fleet & staffing</h1>
          <p className="mt-2 text-sm text-muted-foreground">Maintain fleet assets, configurable capacity, and the employee roster.</p>\n          <Link href="/assignments" className="mt-3 inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">Manage staff assignments <Users className="h-4 w-4" /></Link>
        </div>
        <div className="flex gap-2 rounded-lg border border-border p-1">
          <button onClick={() => setTab('fleet')} className={tab === 'fleet' ? 'rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground' : 'rounded-md px-4 py-2 text-sm'}>Fleet</button>
          <button onClick={() => setTab('staff')} className={tab === 'staff' ? 'rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground' : 'rounded-md px-4 py-2 text-sm'}>Staff roster</button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Fleet assets" value={summary.totalAssets} icon={<Wrench className="h-5 w-5" />} />
        <Metric label="Available assets" value={summary.availableAssets} icon={<Bus className="h-5 w-5" />} />
        <Metric label="Staff on roster" value={staff.length} icon={<Users className="h-5 w-5" />} />
        <Metric label="Available staff" value={availableStaff} icon={<HardHat className="h-5 w-5" />} />
      </div>

      {tab === 'fleet' ? (
        <>
          <section className="grid gap-3 md:grid-cols-3">
            <CapacityCard icon={<CarFront className="h-5 w-5" />} title="Vehicle transport" value={summary.capacity.vehicle_transport ?? 0} unit="vehicles / cycle" />
            <CapacityCard icon={<Bus className="h-5 w-5" />} title="Employee transport" value={summary.capacity.employee_transport ?? 0} unit="passenger seats" />
            <CapacityCard icon={<HardHat className="h-5 w-5" />} title="Workforce equipment" value={summary.capacity.workforce_equipment ?? 0} unit="workers / jobs per shift" />
          </section>
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Register fleet asset</h2>
            <p className="mb-4 text-sm text-muted-foreground">Set physical capacity once. Operational capacity is reduced to zero when an asset is in maintenance or out of service.</p>
            <form onSubmit={addAsset} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Asset name / ID"><input required value={assetForm.name} onChange={e => setAssetForm(v => ({ ...v, name: e.target.value }))} placeholder="Shuttle 01" className={inputClass} /></Field>
              <Field label="Asset category"><input value={assetForm.category} onChange={e => setAssetForm(v => ({ ...v, category: e.target.value }))} placeholder="Shuttle van, car hauler, crew..." className={inputClass} /></Field>
              <Field label="Capacity type"><select value={assetForm.capacityType} onChange={e => setAssetForm(v => ({ ...v, capacityType: e.target.value as CapacityType }))} className={inputClass}><option value="vehicle_transport">Vehicle transport</option><option value="employee_transport">Employee transport</option><option value="workforce_equipment">Workforce equipment</option></select></Field>
              <Field label={capacityLabels[assetForm.capacityType]}><input required type="number" min="1" step="1" value={assetForm.capacity} onChange={e => setAssetForm(v => ({ ...v, capacity: e.target.value }))} className={inputClass} /></Field>
              <Field label="Cycle time (minutes)"><input type="number" min="0" step="1" value={assetForm.cycleMinutes} onChange={e => setAssetForm(v => ({ ...v, cycleMinutes: e.target.value }))} className={inputClass} /><span className="block text-xs leading-relaxed text-muted-foreground">{assetForm.capacityType === "vehicle_transport" ? "Average time to move a vehicle and have the asset ready for its next movement." : assetForm.capacityType === "employee_transport" ? "Average time for a complete shuttle loop: pickup, drop-off, and return ready for the next pickup." : "Average time to complete one work cycle before the equipment or crew can begin the next task."} Used to estimate potential hourly throughput (60 ÷ cycle minutes × capacity).</span></Field>
              <Field label="Assigned staff"><input type="number" min="0" step="1" value={assetForm.assignedStaff} onChange={e => setAssetForm(v => ({ ...v, assignedStaff: e.target.value }))} className={inputClass} /></Field>
              <Field label="Asset status"><select value={assetForm.status} onChange={e => setAssetForm(v => ({ ...v, status: e.target.value as AssetStatus }))} className={inputClass}>{Object.entries(assetStatusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field>
              <Field label="Notes"><input value={assetForm.notes} onChange={e => setAssetForm(v => ({ ...v, notes: e.target.value }))} placeholder="Restrictions, location, etc." className={inputClass} /></Field>
              <div className="flex items-end sm:col-span-2 lg:col-span-4"><button className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" /> Add asset</button></div>
            </form>
          </section>
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="border-b border-border p-4"><h2 className="font-display text-lg font-semibold">Fleet register</h2><p className="text-xs text-muted-foreground">{assets.length} configured assets · saved in this browser</p></div>
            {!loaded ? <p className="p-6 text-sm text-muted-foreground">Loading…</p> : assets.length === 0 ? <Empty text="No fleet assets registered. Add a shuttle, vehicle transporter, or piece of workforce equipment above." /> : <div className="divide-y divide-border">{assets.map(asset => <article key={asset.id} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_190px_190px_40px] md:items-center"><div><div className="font-semibold">{asset.name} <span className="ml-2 text-xs font-normal text-muted-foreground">{asset.category}</span></div><p className="mt-1 text-xs text-muted-foreground">{capacityLabels[asset.capacityType]}: {asset.capacity} · {asset.cycleMinutes || '—'} min cycle · {asset.assignedStaff} staff</p>{asset.notes && <p className="mt-1 text-xs text-muted-foreground">{asset.notes}</p>}</div><div className="text-sm"><span className="text-muted-foreground">Operational capacity</span><p className="font-semibold tabular-nums">{asset.status === 'maintenance' || asset.status === 'out_of_service' ? 0 : asset.capacity} {asset.capacityUnit}</p></div><select aria-label={'Status for ' + asset.name} value={asset.status} onChange={e => setAssets(current => current.map(item => item.id === asset.id ? { ...item, status: e.target.value as AssetStatus } : item))} className={inputClass}>{Object.entries(assetStatusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><button aria-label={'Delete ' + asset.name} onClick={() => setAssets(current => current.filter(item => item.id !== asset.id))} className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4" /></button></article>)}</div>}
          </section>
        </>
      ) : (
        <>
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Add employee</h2>
            <p className="mb-4 text-sm text-muted-foreground">Track availability, shift, role, and qualifications. Avoid storing sensitive employee information here.</p>
            <form onSubmit={addStaff} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Employee name / ID"><input required value={staffForm.name} onChange={e => setStaffForm(v => ({ ...v, name: e.target.value }))} placeholder="Name or employee ID" className={inputClass} /></Field>
              <Field label="Role"><input value={staffForm.role} onChange={e => setStaffForm(v => ({ ...v, role: e.target.value }))} className={inputClass} /></Field>
              <Field label="Shift"><select value={staffForm.shift} onChange={e => setStaffForm(v => ({ ...v, shift: e.target.value }))} className={inputClass}><option>Day</option><option>Evening</option><option>Overnight</option><option>Flexible</option></select></Field>
              <Field label="Qualifications"><input value={staffForm.qualifications} onChange={e => setStaffForm(v => ({ ...v, qualifications: e.target.value }))} placeholder="CDL, equipment, team lead..." className={inputClass} /></Field>
              <div className="flex items-end sm:col-span-2 lg:col-span-4"><button className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" /> Add employee</button></div>
            </form>
          </section>
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="border-b border-border p-4"><h2 className="font-display text-lg font-semibold">Staff roster</h2><p className="text-xs text-muted-foreground">{staff.length} people · {availableStaff} available · local browser storage</p></div>
            {!loaded ? <p className="p-6 text-sm text-muted-foreground">Loading…</p> : staff.length === 0 ? <Empty text="No employees on the roster yet. Add staff to begin planning coverage." /> : <div className="divide-y divide-border">{staff.map(person => <article key={person.id} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_150px_150px_40px] md:items-center"><div><p className="font-semibold">{person.name}</p><p className="text-xs text-muted-foreground">{person.role} · {person.shift} shift{person.qualifications ? ' · ' + person.qualifications : ''}</p></div><select aria-label={'Availability for ' + person.name} value={person.status} onChange={e => setStaff(current => current.map(item => item.id === person.id ? { ...item, status: e.target.value as StaffMember['status'] } : item))} className={inputClass}><option value="available">Available</option><option value="assigned">Assigned</option><option value="off_duty">Off duty</option></select><span className="text-xs text-muted-foreground">Roster member</span><button aria-label={'Delete ' + person.name} onClick={() => setStaff(current => current.filter(item => item.id !== person.id))} className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4" /></button></article>)}</div>}
          </section>
        </>
      )}
      <p className="text-xs text-muted-foreground">Prototype storage is browser-local and not shared between devices. Do not enter confidential personnel records. Assignments, certifications validation, and database synchronization are planned follow-on work.</p>
    </main>
  );
}

function Metric({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return <div className="rounded-xl border border-border bg-card p-4"><div className="flex items-center justify-between text-xs text-muted-foreground">{label}<span className="text-primary">{icon}</span></div><p className="mt-3 font-mono text-3xl font-bold tabular-nums">{value}</p></div>;
}
function CapacityCard({ icon, title, value, unit }: { icon: React.ReactNode; title: string; value: number; unit: string }) {
  return <div className="rounded-xl border border-border bg-card p-4"><div className="flex items-center gap-2 text-sm font-medium">{icon}{title}</div><p className="mt-3 font-mono text-3xl font-bold tabular-nums">{value.toLocaleString()}</p><p className="text-xs text-muted-foreground">{unit} · available operational capacity</p></div>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block space-y-1.5"><span className="text-xs font-medium text-muted-foreground">{label}</span>{children}</label>; }
function Empty({ text }: { text: string }) { return <div className="p-8 text-center text-sm text-muted-foreground">{text}</div>; }
