'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bus, CarFront, HardHat, Plus, Trash2, Users, Wrench, ChevronDown } from 'lucide-react';
import { availableStaffCount, capacitySummary, DEFAULT_STAFF_ROLES, normalizeStaffMember, STAFF_ROLES_STORAGE_KEY, type AssetStatus, type CapacityType, type FleetAsset, type StaffMember, type StaffRole } from '@/lib/operations/fleet';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const ASSET_KEY = 'drivercalc-fleet-assets';
const STAFF_KEY = 'drivercalc-staff-roster';
const capacityLabels: Record<CapacityType, string> = {
  vehicle_transport: 'Vehicles moved',
  employee_transport: 'Passengers',
  workforce_equipment: 'Workforce / work units',
};
const capacityUnits: Record<CapacityType, string> = {
  vehicle_transport: 'vehicle slots',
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
  const [roles, setRoles] = useState<StaffRole[]>(DEFAULT_STAFF_ROLES);
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<'fleet' | 'staff'>('fleet');
  const [assetForm, setAssetForm] = useState({ name: '', category: 'Shuttle van', capacityType: 'employee_transport' as CapacityType, capacity: '12', status: 'available' as AssetStatus, assignedStaff: '1', notes: '' });
  const [staffForm, setStaffForm] = useState({ name: '', qualifications: '', department: '', seniorityDate: '' });

  useEffect(() => {
    try {
      const savedAssets = localStorage.getItem(ASSET_KEY);
      const savedStaff = localStorage.getItem(STAFF_KEY);
      const savedRoles = localStorage.getItem(STAFF_ROLES_STORAGE_KEY);
      const configuredRoles = savedRoles ? JSON.parse(savedRoles) as StaffRole[] : DEFAULT_STAFF_ROLES;
      const safeRoles = Array.isArray(configuredRoles) ? configuredRoles : DEFAULT_STAFF_ROLES;
      setRoles(safeRoles);
      if (savedAssets) setAssets(JSON.parse(savedAssets) as FleetAsset[]);
      if (savedStaff) {
        const parsedStaff = JSON.parse(savedStaff) as StaffMember[];
        if (Array.isArray(parsedStaff)) setStaff(parsedStaff.map(person => normalizeStaffMember(person, safeRoles)));
      }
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
    const assignedStaff = Number(assetForm.assignedStaff);
    if (!assetForm.name.trim() || !Number.isFinite(capacity) || capacity <= 0 || !Number.isInteger(assignedStaff) || assignedStaff < 0) return;
    setAssets((current) => [{ id: makeId(), ...assetForm, name: assetForm.name.trim(), capacity, capacityUnit: capacityUnits[assetForm.capacityType], assignedStaff, notes: assetForm.notes.trim() }, ...current]);
    setAssetForm({ name: '', category: 'Shuttle van', capacityType: 'employee_transport', capacity: '12', status: 'available', assignedStaff: '1', notes: '' });
  }

  function addStaff(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!staffForm.name.trim()) return;
    const assignedRoles = roles.filter(role => role.active && selectedRoleIds.includes(role.id));
    setStaff((current) => [{ id: makeId(), name: staffForm.name.trim(), role: assignedRoles[0]?.name ?? '', roleIds: assignedRoles.map(role => role.id), shift: 'Regular', qualifications: staffForm.qualifications.trim(), department: staffForm.department.trim(), seniorityDate: staffForm.seniorityDate, status: 'available' }, ...current]);
    setSelectedRoleIds([]);
    setStaffForm({ name: '', qualifications: '', department: '', seniorityDate: '' });
  }

  return (
    <main className="mx-auto max-w-[1200px] space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/" className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Operations overview</Link>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Resource planning</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">Fleet & staffing</h1>
          <p className="mt-2 text-sm text-muted-foreground">Maintain fleet assets, configurable capacity, and the employee roster.</p>
          <div className="mt-3 flex flex-wrap gap-2"><Link href="/assignments" className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">Manage staff assignments <Users className="h-4 w-4" /></Link><Link href="/roles" className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">Role manager</Link></div>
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
            <CapacityCard icon={<CarFront className="h-5 w-5" />} title="Vehicle transport" value={summary.capacity.vehicle_transport ?? 0} unit="vehicle slots" />
            <CapacityCard icon={<Bus className="h-5 w-5" />} title="Employee transport" value={summary.capacity.employee_transport ?? 0} unit="passenger seats" />
            <CapacityCard icon={<HardHat className="h-5 w-5" />} title="Workforce equipment" value={summary.capacity.workforce_equipment ?? 0} unit="workers / jobs per shift" />
          </section>
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Register fleet asset</h2>
            <p className="mb-4 text-sm text-muted-foreground">Record each asset's physical capacity, availability, and staffing. Route times and work-cycle assumptions belong in Operations Planning.</p>
            <form onSubmit={addAsset} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Asset name / ID"><input required value={assetForm.name} onChange={e => setAssetForm(v => ({ ...v, name: e.target.value }))} placeholder="Shuttle 01" className={inputClass} /></Field>
              <Field label="Asset category"><input value={assetForm.category} onChange={e => setAssetForm(v => ({ ...v, category: e.target.value }))} placeholder="Shuttle van, car hauler, crew..." className={inputClass} /></Field>
              <Field label="Capacity type"><select value={assetForm.capacityType} onChange={e => setAssetForm(v => ({ ...v, capacityType: e.target.value as CapacityType }))} className={inputClass}><option value="vehicle_transport">Vehicle transport</option><option value="employee_transport">Employee transport</option><option value="workforce_equipment">Workforce equipment</option></select></Field>
              <Field label={capacityLabels[assetForm.capacityType]}><input required type="number" min="1" step="1" value={assetForm.capacity} onChange={e => setAssetForm(v => ({ ...v, capacity: e.target.value }))} className={inputClass} /></Field>
              <Field label="Assigned staff"><input type="number" min="0" step="1" value={assetForm.assignedStaff} onChange={e => setAssetForm(v => ({ ...v, assignedStaff: e.target.value }))} className={inputClass} /></Field>
              <Field label="Asset status"><select value={assetForm.status} onChange={e => setAssetForm(v => ({ ...v, status: e.target.value as AssetStatus }))} className={inputClass}>{Object.entries(assetStatusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field>
              <Field label="Notes"><input value={assetForm.notes} onChange={e => setAssetForm(v => ({ ...v, notes: e.target.value }))} placeholder="Restrictions, location, etc." className={inputClass} /></Field>
              <div className="flex items-end sm:col-span-2 lg:col-span-4"><button className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" /> Add asset</button></div>
            </form>
          </section>
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="border-b border-border p-4"><h2 className="font-display text-lg font-semibold">Fleet register</h2><p className="text-xs text-muted-foreground">{assets.length} configured assets · saved in this browser</p></div>
            {!loaded ? <p className="p-6 text-sm text-muted-foreground">Loading…</p> : assets.length === 0 ? <Empty text="No fleet assets registered. Add a shuttle, vehicle transporter, or piece of workforce equipment above." /> : <div className="divide-y divide-border">{assets.map(asset => <article key={asset.id} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_190px_190px_40px] md:items-center"><div><div className="font-semibold">{asset.name} <span className="ml-2 text-xs font-normal text-muted-foreground">{asset.category}</span></div><p className="mt-1 text-xs text-muted-foreground">{capacityLabels[asset.capacityType]}: {asset.capacity} · {asset.assignedStaff} staff</p>{asset.notes && <p className="mt-1 text-xs text-muted-foreground">{asset.notes}</p>}</div><div className="text-sm"><span className="text-muted-foreground">Operational capacity</span><p className="font-semibold tabular-nums">{asset.status === 'maintenance' || asset.status === 'out_of_service' ? 0 : asset.capacity} {asset.capacityUnit}</p></div><select aria-label={'Status for ' + asset.name} value={asset.status} onChange={e => setAssets(current => current.map(item => item.id === asset.id ? { ...item, status: e.target.value as AssetStatus } : item))} className={inputClass}>{Object.entries(assetStatusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><button aria-label={'Delete ' + asset.name} onClick={() => setAssets(current => current.filter(item => item.id !== asset.id))} className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4" /></button></article>)}</div>}
          </section>
        </>
      ) : (
        <>
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Add employee</h2>
            <p className="mb-4 text-sm text-muted-foreground">Track availability and configurable employee qualifications. All employees are scheduled on the regular 06:00–14:45 shift. Avoid storing sensitive employee information here.</p>
            <form onSubmit={addStaff} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Employee name / ID"><input required value={staffForm.name} onChange={e => setStaffForm(v => ({ ...v, name: e.target.value }))} placeholder="Name or employee ID" className={inputClass} /></Field>
              <div className="space-y-1.5"><span className="text-xs font-medium text-muted-foreground">Employee qualifications</span>{roles.some(role => role.active) ? <RoleMultiSelect roles={roles.filter(role => role.active)} selectedRoleIds={selectedRoleIds} onChange={setSelectedRoleIds} /> : <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">No active roles. Add or reactivate roles in Role Manager.</p>}</div>
              <Field label="Department"><input value={staffForm.department} onChange={e => setStaffForm(v => ({ ...v, department: e.target.value }))} placeholder="e.g. Shuttle, Battery, Yard" className={inputClass} /></Field><Field label="Seniority date"><input type="date" value={staffForm.seniorityDate} onChange={e => setStaffForm(v => ({ ...v, seniorityDate: e.target.value }))} className={inputClass} /></Field><Field label="Other qualifications / notes"><input value={staffForm.qualifications} onChange={e => setStaffForm(v => ({ ...v, qualifications: e.target.value }))} placeholder="CDL, equipment, team lead..." className={inputClass} /></Field>
              <div className="flex items-end sm:col-span-2 lg:col-span-4"><button className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" /> Add employee</button></div>
            </form>
          </section>
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="border-b border-border p-4"><h2 className="font-display text-lg font-semibold">Staff roster</h2><p className="text-xs text-muted-foreground">{staff.length} people · {availableStaff} available · local browser storage</p></div>
            {!loaded ? <p className="p-6 text-sm text-muted-foreground">Loading…</p> : staff.length === 0 ? <Empty text="No employees on the roster yet. Add staff to begin planning coverage." /> : <div className="divide-y divide-border">{staff.map(person => <article key={person.id} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_150px_150px_40px] md:items-center"><div><p className="font-semibold">{person.name}</p><p className="text-xs text-muted-foreground">{(person.roleIds ?? []).map(id => roles.find(role => role.id === id)?.name ?? 'Inactive / unavailable role').join(', ') || person.role || 'No roles assigned'} · Regular shift · 06:00–14:45{person.department ? ' · ' + person.department : ''}{person.seniorityDate ? ' · Seniority date: ' + person.seniorityDate : ''}{person.qualifications ? ' · ' + person.qualifications : ''}</p>
                <details className="mt-2"><summary className="w-fit cursor-pointer text-xs font-medium text-primary">Edit department and seniority</summary><div className="mt-2 grid max-w-xl gap-2 rounded-md border border-border p-3 sm:grid-cols-2"><Field label="Department"><input value={person.department ?? ""} onChange={event => setStaff(current => current.map(item => item.id === person.id ? { ...item, department: event.target.value } : item))} placeholder="Department" className={inputClass} /></Field><Field label="Seniority date"><input type="date" value={person.seniorityDate ?? ""} onChange={event => setStaff(current => current.map(item => item.id === person.id ? { ...item, seniorityDate: event.target.value } : item))} className={inputClass} /></Field></div></details><details className="mt-2"><summary className="w-fit cursor-pointer text-xs font-medium text-primary">Edit qualifications</summary><div className="mt-2 max-w-md"><RoleMultiSelect roles={roles} selectedRoleIds={person.roleIds ?? []} disabledRoleIds={roles.filter(role => !role.active).map(role => role.id)} placeholder="Select qualifications" onChange={nextRoleIds => setStaff(current => current.map(item => item.id === person.id ? { ...item, roleIds: nextRoleIds, role: roles.find(candidate => candidate.id === nextRoleIds[0])?.name ?? '' } : item))} /></div></details></div><select aria-label={'Availability for ' + person.name} value={person.status} onChange={e => setStaff(current => current.map(item => item.id === person.id ? { ...item, status: e.target.value as StaffMember['status'] } : item))} className={inputClass}><option value="available">Available</option><option value="assigned">Assigned</option><option value="off_duty">Off duty</option></select><span className="text-xs text-muted-foreground">Roster member</span><button aria-label={'Delete ' + person.name} onClick={() => setStaff(current => current.filter(item => item.id !== person.id))} className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4" /></button></article>)}</div>}
          </section>
        </>
      )}
      <p className="text-xs text-muted-foreground">Prototype storage is browser-local and not shared between devices. Do not enter confidential personnel records. Assignments, certifications validation, and database synchronization are planned follow-on work.</p>
    </main>
  );
}


function RoleMultiSelect({
  roles,
  selectedRoleIds,
  onChange,
  disabledRoleIds = [],
  placeholder = 'Select qualifications',
}: {
  roles: StaffRole[];
  selectedRoleIds: string[];
  onChange: (roleIds: string[]) => void;
  disabledRoleIds?: string[];
  placeholder?: string;
}) {
  const selectedNames = roles.filter(role => selectedRoleIds.includes(role.id)).map(role => role.name);
  const summary = selectedNames.length === 0
    ? placeholder
    : selectedNames.length <= 2
      ? selectedNames.join(', ')
      : selectedNames.length + ' qualifications selected';

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Select employee qualifications" className={inputClass + ' flex items-center justify-between gap-2 text-left'}>
          <span className="min-w-0 truncate">{summary}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-2">
        {roles.length === 0 ? <p className="p-2 text-xs text-muted-foreground">No qualifications available.</p> : (
          <div role="group" aria-label="Employee qualifications" className="max-h-60 space-y-1 overflow-y-auto">
            {roles.map(role => {
              const checked = selectedRoleIds.includes(role.id);
              const disabled = disabledRoleIds.includes(role.id);
              return (
                <label key={role.id} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-muted has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={event => onChange(event.target.checked ? [...selectedRoleIds, role.id] : selectedRoleIds.filter(id => id !== role.id))}
                    className="h-4 w-4 accent-primary"
                  />
                  <span className="min-w-0 flex-1">{role.name}</span>
                  {!role.active && <span className="text-xs text-muted-foreground">Inactive</span>}
                </label>
              );
            })}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function Metric({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return <div className="rounded-xl border border-border bg-card p-4"><div className="flex items-center justify-between text-xs text-muted-foreground">{label}<span className="text-primary">{icon}</span></div><p className="mt-3 font-mono text-3xl font-bold tabular-nums">{value}</p></div>;
}
function CapacityCard({ icon, title, value, unit }: { icon: React.ReactNode; title: string; value: number; unit: string }) {
  return <div className="rounded-xl border border-border bg-card p-4"><div className="flex items-center gap-2 text-sm font-medium">{icon}{title}</div><p className="mt-3 font-mono text-3xl font-bold tabular-nums">{value.toLocaleString()}</p><p className="text-xs text-muted-foreground">{unit} · configured fleet capacity</p></div>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block space-y-1.5"><span className="text-xs font-medium text-muted-foreground">{label}</span>{children}</label>; }
function Empty({ text }: { text: string }) { return <div className="p-8 text-center text-sm text-muted-foreground">{text}</div>; }
