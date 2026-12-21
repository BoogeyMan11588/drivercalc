'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, Plus, Trash2, Users } from 'lucide-react';
import { DEFAULT_STAFF_ROLES, normalizeStaffMember, STAFF_ROLES_STORAGE_KEY, type StaffMember, type StaffRole } from '@/lib/operations/fleet';

type ScheduleEntry = { id: string; date: string; staffId: string; roleId: string; workArea: string; notes: string };
type DaySchedule = { date: string; entries: ScheduleEntry[] };

const STAFF_KEY = 'drivercalc-staff-roster';
const SCHEDULE_KEY = 'drivercalc-daily-labor-schedules';
const inputClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
const today = () => {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
};
const makeId = () => typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now() + Math.random());

export default function DailySchedule() {
  const [date, setDate] = useState(today);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [roles, setRoles] = useState<StaffRole[]>(DEFAULT_STAFF_ROLES);
  const [schedules, setSchedules] = useState<DaySchedule[]>([]);
  const [staffId, setStaffId] = useState('');
  const [roleId, setRoleId] = useState('');
  const [workArea, setWorkArea] = useState('');
  const [notes, setNotes] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedStaff = localStorage.getItem(STAFF_KEY);
      const savedRoles = localStorage.getItem(STAFF_ROLES_STORAGE_KEY);
      const savedSchedules = localStorage.getItem(SCHEDULE_KEY);
      const parsedRoles = savedRoles ? JSON.parse(savedRoles) as StaffRole[] : DEFAULT_STAFF_ROLES;
      const safeRoles = Array.isArray(parsedRoles) ? parsedRoles : DEFAULT_STAFF_ROLES;
      setRoles(safeRoles);
      if (savedStaff) {
        const parsed = JSON.parse(savedStaff) as StaffMember[];
        if (Array.isArray(parsed)) setStaff(parsed.map(person => normalizeStaffMember(person, safeRoles)));
      }
      if (savedSchedules) {
        const parsed = JSON.parse(savedSchedules) as DaySchedule[];
        if (Array.isArray(parsed)) setSchedules(parsed);
      }
      setRoleId(safeRoles.find(role => role.active)?.id ?? '');
    } catch {
      // Keep the schedule usable if stored data is malformed.
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(SCHEDULE_KEY, JSON.stringify(schedules));
  }, [schedules, loaded]);

  const day = schedules.find(item => item.date === date);
  const entries = day?.entries ?? [];
  const assignedIds = new Set(entries.map(entry => entry.staffId));
  const availableStaff = staff.filter(person => person.status !== 'off_duty' && !assignedIds.has(person.id));
  const scheduledCount = assignedIds.size;
  const availableCount = staff.filter(person => person.status !== 'off_duty').length - scheduledCount;
  const activeRoles = roles.filter(role => role.active);

  const sortedEntries = useMemo(() => [...entries].sort((a, b) => {
    const left = staff.find(person => person.id === a.staffId)?.name ?? '';
    const right = staff.find(person => person.id === b.staffId)?.name ?? '';
    return left.localeCompare(right);
  }), [entries, staff]);

  function addEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!staffId || !roleId || !workArea.trim() || assignedIds.has(staffId)) return;
    const entry: ScheduleEntry = { id: makeId(), date, staffId, roleId, workArea: workArea.trim(), notes: notes.trim() };
    setSchedules(current => {
      const existing = current.find(item => item.date === date);
      if (!existing) return [...current, { date, entries: [entry] }];
      return current.map(item => item.date === date ? { ...item, entries: [...item.entries, entry] } : item);
    });
    setStaffId('');
    setNotes('');
  }

  function removeEntry(entryId: string) {
    setSchedules(current => current.map(item => item.date === date ? { ...item, entries: item.entries.filter(entry => entry.id !== entryId) } : item).filter(item => item.entries.length > 0));
  }

  return <main className="mx-auto max-w-[1100px] space-y-6 px-4 py-8 sm:px-6">
    <div>
      <Link href="/fleet" className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Fleet & staffing</Link>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Workforce planning</p>
      <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Daily labor schedule</h1>
      <p className="mt-2 text-sm text-muted-foreground">Plan daily work-area and role assignments. Employee qualifications remain separate from the position assigned for the day.</p>
    </div>

    <section className="grid gap-3 sm:grid-cols-3">
      <Metric label="Scheduled" value={scheduledCount} />
      <Metric label="Available to schedule" value={Math.max(0, availableCount)} />
      <Metric label="On roster" value={staff.length} />
    </section>

    <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-display text-lg font-semibold">Schedule date</h2><p className="text-xs text-muted-foreground">Regular shift: 06:00–14:45 · Breaks: 08:30–08:45 and 11:30–12:15</p></div>
        <label className="flex items-center gap-2 text-sm"><CalendarDays className="h-4 w-4 text-muted-foreground" /><input aria-label="Schedule date" type="date" value={date} onChange={event => setDate(event.target.value)} className={inputClass + ' w-auto'} /></label>
      </div>
      <form onSubmit={addEntry} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:items-end">
        <Field label="Employee"><select required value={staffId} onChange={event => setStaffId(event.target.value)} className={inputClass}><option value="">Select employee</option>{availableStaff.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select></Field>
        <Field label="Assigned position"><select required value={roleId} onChange={event => setRoleId(event.target.value)} className={inputClass}><option value="">Select position</option>{activeRoles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}</select></Field>
        <Field label="Work area"><input required value={workArea} onChange={event => setWorkArea(event.target.value)} placeholder="e.g. Battery shop, shuttle, yard" className={inputClass} /></Field>
        <button disabled={!loaded || !staffId || !roleId || !workArea.trim()} className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"><Plus className="h-4 w-4" /> Schedule employee</button>
        <Field label="Notes (optional)"><input value={notes} onChange={event => setNotes(event.target.value)} placeholder="Assignment details" className={inputClass} /></Field>
      </form>
      {staff.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Add employees in Fleet & Staffing before creating the daily schedule.</p>}
      {availableStaff.length === 0 && staff.length > 0 && <p className="mt-3 text-sm text-muted-foreground">All employees available for this date have been scheduled or marked off duty.</p>}
    </section>

    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border p-4"><div><h2 className="font-display text-lg font-semibold">Daily assignments</h2><p className="text-xs text-muted-foreground">{entries.length} scheduled employees · one daily assignment per employee</p></div><Users className="h-5 w-5 text-muted-foreground" /></div>
      {!loaded ? <p className="p-6 text-sm text-muted-foreground">Loading schedule…</p> : sortedEntries.length === 0 ? <div className="p-8 text-center text-sm text-muted-foreground">No employees scheduled for this date.</div> : <div className="divide-y divide-border">{sortedEntries.map(entry => {
        const person = staff.find(item => item.id === entry.staffId);
        const role = roles.find(item => item.id === entry.roleId);
        return <article key={entry.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">{person?.name ?? 'Employee record missing'} <span className="ml-2 text-xs font-medium text-primary">{role?.name ?? 'Role unavailable'}</span></p><p className="text-xs text-muted-foreground">{entry.workArea} · 06:00–14:45{entry.notes ? ' · ' + entry.notes : ''}</p></div><button onClick={() => removeEntry(entry.id)} aria-label={'Remove schedule entry for ' + (person?.name ?? 'employee')} className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm hover:bg-muted"><Trash2 className="h-4 w-4" /> Remove</button></article>;
      })}</div>}
    </section>
    <p className="text-xs text-muted-foreground">Schedule records are saved in this browser. Overtime is not included; 2-hour and 4-hour continuous overtime will be handled separately. Existing roster and movement records are preserved.</p>
  </main>;
}

function Metric({ label, value }: { label: string; value: number }) { return <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 font-mono text-3xl font-bold tabular-nums">{value}</p></div>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block space-y-1.5"><span className="text-xs font-medium text-muted-foreground">{label}</span>{children}</label>; }
