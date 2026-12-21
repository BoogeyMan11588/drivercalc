'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Clock3, Plus, Users, CheckCircle2, XCircle } from 'lucide-react';
import { DEFAULT_STAFF_ROLES, normalizeStaffMember, STAFF_ROLES_STORAGE_KEY, type StaffMember, type StaffRole } from '@/lib/operations/fleet';

type Duration = 2 | 4;
type OvertimeKind = 'volunteer' | 'mandatory';
type OvertimeStatus = 'volunteered' | 'assigned' | 'completed' | 'declined';
type OvertimeEntry = { id: string; date: string; staffId: string; duration: Duration; kind: OvertimeKind; status: OvertimeStatus; notes: string; createdAt: string };
const STAFF_KEY = 'drivercalc-staff-roster';
const OT_KEY = 'drivercalc-overtime-records';
const SCHEDULE_KEY = 'drivercalc-daily-labor-schedules';
const inputClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); };
const makeId = () => typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now()+Math.random());
const times: Record<Duration, string> = { 2: '14:45–16:45', 4: '14:45–18:45' };
const statusLabel: Record<OvertimeStatus, string> = { volunteered: 'Volunteer', assigned: 'Assigned', completed: 'Completed', declined: 'Declined' };

export default function OvertimePlanning() {
  const [date,setDate] = useState(today);
  const [staff,setStaff] = useState<StaffMember[]>([]);
  const [roles,setRoles] = useState<StaffRole[]>(DEFAULT_STAFF_ROLES);
  const [records,setRecords] = useState<OvertimeEntry[]>([]);
  const [schedules,setSchedules] = useState<{date:string;entries:{staffId:string}[]}[]>([]);
  const [staffId,setStaffId] = useState('');
  const [duration,setDuration] = useState<Duration>(2);
  const [kind,setKind] = useState<OvertimeKind>('volunteer');
  const [notes,setNotes] = useState('');
  const [departmentFilter,setDepartmentFilter] = useState('all');
  const [loaded,setLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedStaff = localStorage.getItem(STAFF_KEY);
      const savedRoles = localStorage.getItem(STAFF_ROLES_STORAGE_KEY);
      const savedRecords = localStorage.getItem(OT_KEY);
      const savedSchedules = localStorage.getItem(SCHEDULE_KEY);
      const parsedRoles = savedRoles ? JSON.parse(savedRoles) as StaffRole[] : DEFAULT_STAFF_ROLES;
      const safeRoles = Array.isArray(parsedRoles) ? parsedRoles : DEFAULT_STAFF_ROLES;
      setRoles(safeRoles);
      if (savedStaff) { const parsed = JSON.parse(savedStaff) as StaffMember[]; if (Array.isArray(parsed)) setStaff(parsed.map(person => normalizeStaffMember(person,safeRoles))); }
      if (savedRecords) { const parsed = JSON.parse(savedRecords) as OvertimeEntry[]; if (Array.isArray(parsed)) setRecords(parsed); }
      if (savedSchedules) { const parsed = JSON.parse(savedSchedules) as {date:string;entries:{staffId:string}[]}[]; if (Array.isArray(parsed)) setSchedules(parsed); }
    } catch { /* Preserve the screen if older browser data is malformed. */ }
    finally { setLoaded(true); }
  }, []);
  useEffect(() => { if (loaded) localStorage.setItem(OT_KEY,JSON.stringify(records)); },[records,loaded]);

  const dayRecords = records.filter(item => item.date === date);
  const activeIds = new Set(dayRecords.filter(item => item.status !== 'declined').map(item => item.staffId));
  const scheduledIds = new Set(schedules.find(item => item.date === date)?.entries.map(item => item.staffId) ?? []);
  const hasRegularSchedule = schedules.some(item => item.date === date);
  const departments = [...new Set(staff.map(person => person.department?.trim()).filter((value): value is string => Boolean(value)))].sort();
  const candidates = staff.filter(person => person.status !== 'off_duty' && !activeIds.has(person.id) && (departmentFilter === 'all' || (person.department ?? '') === departmentFilter));
  const selected = staff.find(person => person.id === staffId);
  const volunteers = dayRecords.filter(item => item.kind === 'volunteer' && item.status === 'volunteered');
  const assigned = dayRecords.filter(item => item.status === 'assigned' || item.status === 'completed');
  const totals = useMemo(() => dayRecords.reduce((sum,item) => { if (item.status === 'assigned' || item.status === 'completed') sum.hours += item.duration; if (item.status === 'assigned') sum.assigned += 1; if (item.status === 'volunteered') sum.volunteers += 1; return sum; },{hours:0,assigned:0,volunteers:0}),[dayRecords]);

  function addRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!staffId || activeIds.has(staffId)) return;
    if (kind === 'mandatory' && hasRegularSchedule && !scheduledIds.has(staffId)) return;
    const entry: OvertimeEntry = { id:makeId(),date,staffId,duration,kind,status:kind === 'volunteer' ? 'volunteered' : 'assigned',notes:notes.trim(),createdAt:new Date().toISOString() };
    setRecords(current => [...current,entry]);
    setStaffId(''); setNotes('');
  }
  function updateStatus(id:string,status:OvertimeStatus) { setRecords(current => current.map(item => item.id === id ? {...item,status} : item)); }
  function assignVolunteer(id:string) { updateStatus(id,'assigned'); }
  const sorted = [...dayRecords].sort((a,b) => {
    const an = staff.find(person => person.id === a.staffId)?.name ?? '';
    const bn = staff.find(person => person.id === b.staffId)?.name ?? '';
    return an.localeCompare(bn);
  });
  const inputOptions = candidates.map(person => <option key={person.id} value={person.id}>{person.name}{person.department ? ' · '+person.department : ''}</option>);

  return <main className="mx-auto max-w-[1100px] space-y-6 px-4 py-8 sm:px-6">
    <div><Link href="/" className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Operations overview</Link><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Workforce planning</p><h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Overtime planning</h1><p className="mt-2 text-sm text-muted-foreground">Record volunteer interest and manually assign mandatory overtime. The operations meeting and supervisors retain assignment authority.</p></div>

    <section className="grid gap-3 sm:grid-cols-3"><Metric label="Volunteer responses" value={totals.volunteers}/><Metric label="Assigned employees" value={totals.assigned}/><Metric label="Assigned OT hours" value={totals.hours}/></section>

    <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-lg font-semibold">Overtime date</h2><p className="text-xs text-muted-foreground">2-hour: 14:45–16:45 · 4-hour: 14:45–18:45 · continuous, no additional breaks</p></div><label className="flex items-center gap-2 text-sm"><Clock3 className="h-4 w-4 text-muted-foreground"/><input aria-label="Overtime date" type="date" value={date} onChange={event=>setDate(event.target.value)} className={inputClass+' w-auto'}/></label></div>
      <form onSubmit={addRecord} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:items-end">
        <Field label="Employee"><select required value={staffId} onChange={event=>setStaffId(event.target.value)} className={inputClass}><option value="">Select employee</option>{inputOptions}</select></Field>
        <Field label="OT duration"><select value={duration} onChange={event=>setDuration(Number(event.target.value) as Duration)} className={inputClass}><option value={2}>2 hours · 14:45–16:45</option><option value={4}>4 hours · 14:45–18:45</option></select></Field>
        <Field label="Assignment path"><select value={kind} onChange={event=>setKind(event.target.value as OvertimeKind)} className={inputClass}><option value="volunteer">Record volunteer</option><option value="mandatory">Mandatory assignment</option></select></Field>
        <button disabled={!loaded || !staffId || activeIds.has(staffId) || (kind === 'mandatory' && hasRegularSchedule && !scheduledIds.has(staffId))} className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"><Plus className="h-4 w-4"/>{kind === 'volunteer' ? 'Record volunteer' : 'Assign mandatory OT'}</button>
        <Field label="Notes (optional)"><input value={notes} onChange={event=>setNotes(event.target.value)} placeholder="Operational reason / assignment note" className={inputClass}/></Field>
        <Field label="Department filter"><select value={departmentFilter} onChange={event=>setDepartmentFilter(event.target.value)} className={inputClass}><option value="all">All departments</option>{departments.map(item=><option key={item} value={item}>{item}</option>)}</select></Field>
      </form>
      {hasRegularSchedule && <p className="mt-3 text-xs text-muted-foreground">A regular schedule exists for this date. Mandatory OT is limited to employees on that day's regular schedule; volunteers can still be recorded for review.</p>}
      {!hasRegularSchedule && <p className="mt-3 text-xs text-muted-foreground">No daily labor schedule exists for this date. The roster is used as the candidate pool.</p>}
      {staff.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Add employees in Fleet & Staffing first.</p>}
    </section>

    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border p-4"><div><h2 className="font-display text-lg font-semibold">OT roster</h2><p className="text-xs text-muted-foreground">{dayRecords.length} records · one active OT record per employee per date</p></div><Users className="h-5 w-5 text-muted-foreground"/></div>
      {!loaded ? <p className="p-6 text-sm text-muted-foreground">Loading overtime records…</p> : sorted.length === 0 ? <div className="p-8 text-center text-sm text-muted-foreground">No overtime recorded for this date.</div> : <div className="divide-y divide-border">{sorted.map(entry => {
        const person = staff.find(item=>item.id===entry.staffId);
        const qualificationNames = (person?.roleIds ?? []).map(id=>roles.find(role=>role.id===id)?.name).filter(Boolean);
        return <article key={entry.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{person?.name ?? 'Employee record missing'}</p><span className="rounded bg-muted px-2 py-0.5 text-xs">{entry.kind === 'mandatory' ? 'Mandatory' : 'Volunteer'}</span><span className="rounded bg-muted px-2 py-0.5 text-xs">{entry.duration} hours · {times[entry.duration]}</span><span className="rounded bg-muted px-2 py-0.5 text-xs">{statusLabel[entry.status]}</span></div><p className="mt-1 text-xs text-muted-foreground">{person?.department || 'Department not set'}{person?.seniorityDate ? ' · Seniority date '+person.seniorityDate : ' · Seniority date not set'}{qualificationNames.length ? ' · '+qualificationNames.join(', ') : ''}{person?.qualifications ? ' · '+person.qualifications : ''}</p>{entry.notes && <p className="mt-1 text-xs text-muted-foreground">{entry.notes}</p>}</div><div className="flex flex-wrap gap-2">
          {entry.status === 'volunteered' && <button onClick={()=>assignVolunteer(entry.id)} className="h-9 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground">Assign volunteer</button>}
          {entry.status === 'assigned' && <button onClick={()=>updateStatus(entry.id,'completed')} className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm"><CheckCircle2 className="h-4 w-4"/> Mark completed</button>}
          {(entry.status === 'volunteered' || entry.status === 'assigned') && <button onClick={()=>updateStatus(entry.id,'declined')} className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm"><XCircle className="h-4 w-4"/> Declined / remove</button>}
          {entry.status === 'declined' && <button onClick={()=>setRecords(current=>current.filter(item=>item.id!==entry.id))} className="h-9 rounded-md border border-input px-3 text-sm">Delete record</button>}
        </div></article>;
      })}</div>}
    </section>
    <p className="text-xs text-muted-foreground">Overtime records are saved in this browser and tracked separately from the regular shift. Department, seniority date, qualifications, and notes are decision-support information only; DriverCalc does not rank employees or determine mandatory OT. No union rules are automated.</p>
  </main>;
}
function Metric({label,value}:{label:string;value:number}) { return <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 font-mono text-3xl font-bold tabular-nums">{value}</p></div>; }
function Field({label,children}:{label:string;children:React.ReactNode}) { return <label className="block space-y-1.5"><span className="text-xs font-medium text-muted-foreground">{label}</span>{children}</label>; }
