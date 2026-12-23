'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import ClearBrowserDataButton from '@/components/clear-browser-data';
import { MoreHorizontal, Settings } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import {
  Activity,
  ArrowRight,
  Check,
  Clock3,
  ClipboardList,
  MapPinned,
  Plus,
  Truck,
  Users,
  X,
  Trash2,
} from 'lucide-react';
import MovementCloseout from '@/components/operations/movement-closeout';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { DEFAULT_STAFF_ROLES, defaultCrewForAssets, staffHasRole, STAFF_ROLES_STORAGE_KEY, type FleetAsset, type StaffMember, type StaffRole } from '@/lib/operations/fleet';

type Priority = 'low' | 'normal' | 'high' | 'urgent';
type JobStatus = 'planned' | 'ready' | 'in_progress' | 'completed' | 'on_hold';

type MovementJob = {
  id: string;
  reference: string;
  vesselOrYard: string;
  workType?: string;
  pickupLocation: string;
  dropoffLocation: string;
  vehicleCount: number;
  billingMethod?: 'labor' | 'vehicle';
  priority: Priority;
  targetDeadline: string;
  plannedStart?: string;
  plannedEnd?: string;
  status: JobStatus;
  createdAt: string;
  assignedStaffIds?: string[];
  assignedAssetIds?: string[];
  staffingPositions?: StaffingPosition[];
};

type StaffingPosition = {
  id: string;
  roleId: string;
  requiredCount: number;
  assignedStaffIds: string[];
};
type ResourceAssignment = { assetId: string; staffId: string };

const STORAGE_KEY = 'drivercalc-port-movement-jobs';
const STAFF_KEY = 'drivercalc-staff-roster';
const ASSET_KEY = 'drivercalc-fleet-assets';
const ROLES_KEY = STAFF_ROLES_STORAGE_KEY;
const RESOURCE_ASSIGNMENT_KEY = 'drivercalc-resource-assignments';
const DAILY_SCHEDULE_KEY = 'drivercalc-daily-labor-schedules';
const OVERTIME_KEY = 'drivercalc-overtime-records';
type OvertimeRecord = { date: string; staffId: string; duration: 2 | 4; status: 'volunteered' | 'assigned' | 'completed' | 'declined' };

function windowsOverlap(a: MovementJob, b: MovementJob) {
  if (!a.plannedStart || !a.plannedEnd || !b.plannedStart || !b.plannedEnd) return true;
  const aStart = Date.parse(a.plannedStart);
  const aEnd = Date.parse(a.plannedEnd);
  const bStart = Date.parse(b.plannedStart);
  const bEnd = Date.parse(b.plannedEnd);
  if (![aStart, aEnd, bStart, bEnd].every(Number.isFinite)) return true;
  return aStart < bEnd && bStart < aEnd;
}

function movementOverlapsOvertime(job: MovementJob, record: OvertimeRecord) {
  if (!job.plannedStart || !job.plannedEnd || record.status === 'declined' || record.status === 'volunteered') return false;
  const start = Date.parse(job.plannedStart);
  const end = Date.parse(job.plannedEnd);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
  const otStart = Date.parse(record.date + 'T14:45:00');
  const otEnd = Date.parse(record.date + (record.duration === 2 ? 'T16:45:00' : 'T18:45:00'));
  return start < otEnd && otStart < end;
}

function formatWindow(job: MovementJob) {
  if (!job.plannedStart || !job.plannedEnd) return 'Time not set';
  const start = new Date(job.plannedStart);
  const end = new Date(job.plannedEnd);
  return Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) ? 'Invalid time window' : start.toLocaleString() + ' – ' + end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const statusLabels: Record<JobStatus, string> = {
  planned: 'Planned',
  ready: 'Ready',
  in_progress: 'In progress',
  completed: 'Completed',
  on_hold: 'On hold',
};

const priorityStyles: Record<Priority, string> = {
  low: 'bg-muted text-muted-foreground',
  normal: 'bg-blue-500/10 text-blue-700 dark:text-blue-300',
  high: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  urgent: 'bg-red-500/10 text-red-700 dark:text-red-300',
};

const statusStyles: Record<JobStatus, string> = {
  planned: 'border-border text-muted-foreground',
  ready: 'border-blue-500/40 text-blue-700 dark:text-blue-300',
  in_progress: 'border-primary/50 text-primary',
  completed: 'border-green-600/40 text-green-700 dark:text-green-300',
  on_hold: 'border-amber-500/40 text-amber-700 dark:text-amber-300',
};

const emptyForm = {
  reference: '',
  vesselOrYard: '',
  workType: '',
  pickupLocation: '',
  dropoffLocation: '',
  vehicleCount: '1',
  billingMethod: 'labor' as 'labor' | 'vehicle',
  priority: 'normal' as Priority,
  targetDeadline: '',
  plannedStart: '',
  plannedEnd: '',
};

function makeId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `job-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isResourceReserved(job: MovementJob) {
  return job.status !== 'completed' && job.status !== 'on_hold';
}

export default function OperationsDashboard() {
  const [jobs, setJobs] = useState<MovementJob[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [assets, setAssets] = useState<FleetAsset[]>([]);
  const [roles, setRoles] = useState<StaffRole[]>(DEFAULT_STAFF_ROLES);
  const [resourceAssignments, setResourceAssignments] = useState<ResourceAssignment[]>([]);
  const [overtimeRecords, setOvertimeRecords] = useState<OvertimeRecord[]>([]);
  const [scheduledStaffIds, setScheduledStaffIds] = useState<string[] | null>(null);
  const [scheduleStaffByDate, setScheduleStaffByDate] = useState<Record<string, string[]>>({});
  const [loaded, setLoaded] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [closeoutJobId, setCloseoutJobId] = useState<string | null>(null);
  const [deleteJobId, setDeleteJobId] = useState<string | null>(null);
  const [draftStaffIds, setDraftStaffIds] = useState<string[]>([]);
  const [draftAssetIds, setDraftAssetIds] = useState<string[]>([]);
  const [draftPositions, setDraftPositions] = useState<StaffingPosition[]>([]);
  const [positionRoleId, setPositionRoleId] = useState('driver');
  const [positionRequiredCount, setPositionRequiredCount] = useState('1');

  useEffect(() => {
    try {
      const rawJobs = localStorage.getItem(STORAGE_KEY);
      const rawStaff = localStorage.getItem(STAFF_KEY);
      const rawAssets = localStorage.getItem(ASSET_KEY);
      const rawRoles = localStorage.getItem(ROLES_KEY);
      const rawResourceAssignments = localStorage.getItem(RESOURCE_ASSIGNMENT_KEY);
      const rawDailySchedules = localStorage.getItem(DAILY_SCHEDULE_KEY);
      const rawOvertime = localStorage.getItem(OVERTIME_KEY);
      if (rawJobs) {
        const parsed = JSON.parse(rawJobs) as MovementJob[];
        // Browser storage is only available after mount; restore persisted jobs once.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (Array.isArray(parsed)) setJobs(parsed);
      }
      if (rawStaff) {
        const parsed = JSON.parse(rawStaff) as StaffMember[];
        if (Array.isArray(parsed)) setStaff(parsed);
      }
      if (rawAssets) {
        const parsed = JSON.parse(rawAssets) as FleetAsset[];
        if (Array.isArray(parsed)) setAssets(parsed);
      }
      if (rawRoles) {
        const parsed = JSON.parse(rawRoles) as StaffRole[];
        if (Array.isArray(parsed)) setRoles(parsed);
      }
      if (rawResourceAssignments) {
        const parsed = JSON.parse(rawResourceAssignments) as ResourceAssignment[];
        if (Array.isArray(parsed)) setResourceAssignments(parsed);
      }
      if (rawOvertime) {
        const parsed = JSON.parse(rawOvertime) as OvertimeRecord[];
        if (Array.isArray(parsed)) setOvertimeRecords(parsed);
      }
      if (rawDailySchedules) {
        const parsed = JSON.parse(rawDailySchedules) as { date: string; entries: { staffId: string }[] }[];
        const schedules = Array.isArray(parsed) ? parsed : [];
        const scheduleMap = Object.fromEntries(schedules.map(item => [item.date, item.entries.map(entry => entry.staffId)]));
        setScheduleStaffByDate(scheduleMap);
        const currentDate = new Date();
        const today = [currentDate.getFullYear(), String(currentDate.getMonth() + 1).padStart(2, '0'), String(currentDate.getDate()).padStart(2, '0')].join('-');
        const todaySchedule = scheduleMap[today];
        if (todaySchedule) setScheduledStaffIds(todaySchedule);
      }
    } catch {
      // Keep the dashboard usable if one browser-local record is malformed.
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
  }, [jobs, loaded]);

  const totals = useMemo(() => ({
    vehicles: jobs.filter((job) => job.status !== 'completed').reduce((sum, job) => sum + job.vehicleCount, 0),
    active: jobs.filter((job) => job.status === 'in_progress').length,
    ready: jobs.filter((job) => job.status === 'ready').length,
    completed: jobs.filter((job) => job.status === 'completed').length,
    urgent: jobs.filter((job) => job.priority === 'urgent' && job.status !== 'completed').length,
  }), [jobs]);

  function updateForm<K extends keyof typeof emptyForm>(key: K, value: (typeof emptyForm)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function addJob(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const count = Number(form.vehicleCount);
    if (!form.reference.trim() || !form.pickupLocation.trim() || !form.dropoffLocation.trim()) {
      setError('Enter a job reference, pickup location, and drop-off location.');
      return;
    }
    if (!Number.isInteger(count) || count < 1 || count > 100000) {
      setError('Vehicle count must be a whole number between 1 and 100,000.');
      return;
    }
    if (form.targetDeadline && Number.isNaN(Date.parse(form.targetDeadline))) {
      setError('Enter a valid target deadline.');
      return;
    }
    if (Boolean(form.plannedStart) !== Boolean(form.plannedEnd)) {
      setError('Enter both a planned start and planned finish, or leave both blank.');
      return;
    }
    if (form.plannedStart && form.plannedEnd && Date.parse(form.plannedEnd) <= Date.parse(form.plannedStart)) {
      setError('Planned finish must be later than planned start.');
      return;
    }

    setJobs((current) => [{
      id: makeId(),
      reference: form.reference.trim(),
      vesselOrYard: form.vesselOrYard.trim(),
      workType: form.workType.trim(),
      pickupLocation: form.pickupLocation.trim(),
      dropoffLocation: form.dropoffLocation.trim(),
      vehicleCount: count,
      billingMethod: form.billingMethod,
      priority: form.priority,
      targetDeadline: form.targetDeadline,
      plannedStart: form.plannedStart,
      plannedEnd: form.plannedEnd,
      status: 'planned',
      createdAt: new Date().toISOString(),
      assignedStaffIds: [],
      assignedAssetIds: [],
      staffingPositions: [],
    }, ...current]);
    setForm(emptyForm);
    setError('');
    setShowForm(false);
  }

  function updateStatus(id: string, status: JobStatus) {
    setJobs((current) => current.map((job) => job.id === id
      ? { ...job, status, ...(status === 'on_hold' ? { assignedStaffIds: [], assignedAssetIds: [] } : {}) }
      : job));
    if (status === 'completed' || status === 'on_hold') setEditingJobId((current) => current === id ? null : current);
  }

  function deleteJob(id: string) {
    setJobs((current) => current.filter((job) => job.id !== id));
    setEditingJobId((current) => current === id ? null : current);
  }

  function openAssignments(job: MovementJob) {
    const assetIds = job.assignedAssetIds ?? [];
    const defaultCrew = defaultCrewForAssets(assetIds, resourceAssignments);
    setDraftStaffIds([...new Set([...(job.assignedStaffIds ?? []), ...defaultCrew])]);
    setDraftAssetIds(assetIds);
    setDraftPositions(job.staffingPositions ?? []);
    setEditingJobId(job.id);
  }

  function toggleAssetSelection(assetId: string) {
    const nextAssetIds = draftAssetIds.includes(assetId)
      ? draftAssetIds.filter((id) => id !== assetId)
      : [...draftAssetIds, assetId];
    const previousCrew = defaultCrewForAssets(draftAssetIds, resourceAssignments);
    const nextCrew = defaultCrewForAssets(nextAssetIds, resourceAssignments);
    const positionCrew = draftPositions.flatMap((position) => position.assignedStaffIds);
    const manuallySelected = draftStaffIds.filter((id) => !previousCrew.includes(id) || positionCrew.includes(id));
    setDraftAssetIds(nextAssetIds);
    setDraftStaffIds([...new Set([...manuallySelected, ...nextCrew])]);
  }

  function addStaffingPosition() {
    const count = Number(positionRequiredCount);
    if (!positionRoleId || !Number.isInteger(count) || count < 1 || count > 100) return;
    if (draftPositions.some((position) => position.roleId === positionRoleId)) return;
    setDraftPositions((current) => [...current, { id: makeId(), roleId: positionRoleId, requiredCount: count, assignedStaffIds: [] }]);
  }

  function togglePositionStaff(positionId: string, staffId: string) {
    const targetPosition = draftPositions.find((position) => position.id === positionId);
    if (!targetPosition) return;
    if (!targetPosition.assignedStaffIds.includes(staffId) && targetPosition.assignedStaffIds.length >= targetPosition.requiredCount) return;
    setDraftPositions((current) => current.map((position) => position.id !== positionId ? position : {
      ...position,
      assignedStaffIds: position.assignedStaffIds.includes(staffId)
        ? position.assignedStaffIds.filter((id) => id !== staffId)
        : [...position.assignedStaffIds, staffId],
    }));
    const currentlyAssignedElsewhere = draftPositions.some((position) => position.id !== positionId && position.assignedStaffIds.includes(staffId));
    const isDefaultCrew = defaultCrewForAssets(draftAssetIds, resourceAssignments).includes(staffId);
    setDraftStaffIds((current) => current.includes(staffId)
      ? (currentlyAssignedElsewhere || isDefaultCrew ? current : current.filter((id) => id !== staffId))
      : [...current, staffId]);
  }

  function saveAssignments(jobId: string) {
    const positionStaffIds = draftPositions.flatMap((position) => position.assignedStaffIds);
    setJobs((current) => current.map((job) => job.id === jobId
      ? { ...job, assignedStaffIds: [...new Set([...draftStaffIds, ...positionStaffIds])], assignedAssetIds: draftAssetIds, staffingPositions: draftPositions }
      : job));
    setEditingJobId(null);
  }

  function toggleId(id: string, selected: string[], setSelected: (value: string[]) => void) {
    setSelected(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  }

  function availableForJob(job: MovementJob) {
    const otherActiveJobs = jobs.filter((item) => item.id !== job.id && isResourceReserved(item) && windowsOverlap(job, item));
    const reservedStaffIds = new Set(otherActiveJobs.flatMap((item) => item.assignedStaffIds ?? []));
    const reservedAssetIds = new Set(otherActiveJobs.flatMap((item) => item.assignedAssetIds ?? []));
    const overtimeStaffIds = new Set(overtimeRecords.filter(record => movementOverlapsOvertime(job, record)).map(record => record.staffId));
    const scheduleDate = job.plannedStart ? job.plannedStart.slice(0, 10) : new Date().toLocaleDateString('en-CA');
    const dayScheduledStaffIds = Object.prototype.hasOwnProperty.call(scheduleStaffByDate, scheduleDate) ? scheduleStaffByDate[scheduleDate] : (job.plannedStart ? null : scheduledStaffIds);
    return {
      // Assignment status is derived from movement reservations, not the
      // roster's legacy global "assigned" flag. Off-duty staff remain unavailable.
      staff: staff.filter((person) =>
        person.status !== 'off_duty'
        && (dayScheduledStaffIds === null || dayScheduledStaffIds.includes(person.id))
        && (!reservedStaffIds.has(person.id) || (job.assignedStaffIds ?? []).includes(person.id))
        && (!overtimeStaffIds.has(person.id) || (job.assignedStaffIds ?? []).includes(person.id))),
      assets: assets.filter((asset) =>
        asset.status !== 'maintenance'
        && asset.status !== 'out_of_service'
        && (!reservedAssetIds.has(asset.id) || (job.assignedAssetIds ?? []).includes(asset.id))),
    };
  }

  return (
    <main className="mx-auto max-w-[1200px] space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Port operations</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">Operations overview</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Plan vehicle movements, monitor work in progress, and coordinate yard activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="More operations actions" className="inline-flex h-10 items-center gap-2 rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">
                <MoreHorizontal className="h-4 w-4" /> Tools
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Workspace</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link href="/settings"><Settings className="mr-2 h-4 w-4" /> Settings</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Data management</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <ClearBrowserDataButton compact />
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button onClick={() => { setShowForm((value) => !value); setError(''); }} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90">
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showForm ? 'Close form' : 'New movement job'}
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric icon={<Truck className="h-5 w-5" />} label="Vehicles outstanding" value={totals.vehicles.toLocaleString()} detail="Across open movement jobs" />
        <Metric icon={<Activity className="h-5 w-5" />} label="Active jobs" value={totals.active.toString()} detail="Currently in progress" />
        <Metric icon={<ClipboardList className="h-5 w-5" />} label="Ready to start" value={totals.ready.toString()} detail="Awaiting assignment" />
        <Metric icon={<Clock3 className="h-5 w-5" />} label="Urgent jobs" value={totals.urgent.toString()} detail="Require priority review" />
      </div>

      {showForm && (
        <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="font-display text-lg font-semibold">Create vehicle movement job</h2>
            <p className="text-sm text-muted-foreground">Start with the movement reference, vehicle count, and yard locations.</p>
          </div>
          <form onSubmit={addJob} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Job / movement reference">
              <input required value={form.reference} onChange={(e) => updateForm('reference', e.target.value)} placeholder="e.g. MV-2048" className={fieldClass} />
            </Field>
            <Field label="Vessel / yard / work area">
              <input value={form.vesselOrYard} onChange={(e) => updateForm('vesselOrYard', e.target.value)} placeholder="e.g. North yard" className={fieldClass} />
            </Field>
            <Field label="Work type (optional)">
              <input value={form.workType} onChange={(e) => updateForm('workType', e.target.value)} placeholder="e.g. Import, Export, Survey" className={fieldClass} />
            </Field>
            <Field label="Vehicle count">
              <input required type="number" min="1" max="100000" step="1" value={form.vehicleCount} onChange={(e) => updateForm('vehicleCount', e.target.value)} className={fieldClass} />
            </Field>
            <Field label="Billing method">
              <select value={form.billingMethod} onChange={(e) => updateForm('billingMethod', e.target.value as 'labor' | 'vehicle')} className={fieldClass}>
                <option value="labor">Labor hours</option>
                <option value="vehicle">Per vehicle</option>
              </select>
            </Field>
            <Field label="Pickup location">
              <input required value={form.pickupLocation} onChange={(e) => updateForm('pickupLocation', e.target.value)} placeholder="e.g. Vessel / lot / row" className={fieldClass} />
            </Field>
            <Field label="Drop-off location">
              <input required value={form.dropoffLocation} onChange={(e) => updateForm('dropoffLocation', e.target.value)} placeholder="e.g. Storage lot B" className={fieldClass} />
            </Field>
            <Field label="Planned start (optional)">
              <input type="datetime-local" value={form.plannedStart} onChange={(e) => updateForm('plannedStart', e.target.value)} className={fieldClass} />
            </Field>
            <Field label="Planned finish (optional)">
              <input type="datetime-local" min={form.plannedStart || undefined} value={form.plannedEnd} onChange={(e) => updateForm('plannedEnd', e.target.value)} className={fieldClass} />
            </Field>
            <Field label="Target completion">
              <input type="datetime-local" value={form.targetDeadline} onChange={(e) => updateForm('targetDeadline', e.target.value)} className={fieldClass} />
            </Field>
            <Field label="Priority">
              <select value={form.priority} onChange={(e) => updateForm('priority', e.target.value as Priority)} className={fieldClass}>
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </Field>
            <div className="flex items-end gap-2 lg:col-span-2">
              <button type="submit" className="h-10 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground">Save movement job</button>
              <button type="button" onClick={() => setShowForm(false)} className="h-10 rounded-md border border-input px-4 text-sm hover:bg-muted">Cancel</button>
            </div>
            {error && <p role="alert" className="text-sm text-destructive sm:col-span-2 lg:col-span-3">{error}</p>}
          </form>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b border-border p-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-semibold">Vehicle movement jobs</h2>
            <p className="text-xs text-muted-foreground">{jobs.length} total jobs · {totals.completed} completed</p>
          </div>
          <span className="text-xs text-muted-foreground">Local prototype storage · this browser only</span>
        </div>
        {!loaded ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Loading saved jobs…</div>
        ) : jobs.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-12 text-center">
            <div className="rounded-full bg-muted p-3"><MapPinned className="h-6 w-6 text-muted-foreground" /></div>
            <h3 className="mt-3 font-semibold">No movement jobs yet</h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">Create a job to start tracking vehicle counts, pickup and drop-off locations, priorities, and completion status.</p>
            <button onClick={() => setShowForm(true)} className="mt-4 inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" /> Create first job</button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {jobs.map((job) => {
              const assignedStaff = (job.assignedStaffIds ?? []).map((id) => staff.find((person) => person.id === id)).filter((person): person is StaffMember => Boolean(person));
              const assignedAssets = (job.assignedAssetIds ?? []).map((id) => assets.find((asset) => asset.id === id)).filter((asset): asset is FleetAsset => Boolean(asset));
              const isEditing = editingJobId === job.id;
              const options = availableForJob(job);
              return (
                <article key={job.id} className="space-y-3 p-4">
                  <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_170px_360px] lg:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{job.reference}</h3>
                        <span className={`rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${priorityStyles[job.priority]}`}>{job.priority}</span>
                        {job.vesselOrYard && <span className="text-xs text-muted-foreground">{job.vesselOrYard}</span>}
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{job.pickupLocation} <ArrowRight className="mx-1 inline h-3 w-3" /> {job.dropoffLocation}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{job.vehicleCount.toLocaleString()} vehicles{job.targetDeadline ? ` · Due ${new Date(job.targetDeadline).toLocaleString()}` : ''}</p>
                      <p className="mt-1 text-xs text-muted-foreground">Billing: {(job.billingMethod ?? 'labor') === 'vehicle' ? 'Per vehicle' : 'Labor hours'} · Planned: {formatWindow(job)}</p>
                    </div>
                    <div>
                      <label htmlFor={`status-${job.id}`} className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Job status</label>
                      <select id={`status-${job.id}`} value={job.status} onChange={(e) => { const next = e.target.value as JobStatus; if (next === 'completed' && job.status !== 'completed') { if ((job.billingMethod ?? 'labor') === 'vehicle') updateStatus(job.id, 'completed'); else setCloseoutJobId(job.id); } else updateStatus(job.id, next); }} className={`h-9 w-full rounded-md border bg-background px-2 text-sm ${statusStyles[job.status]}`}>
                        {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </div>
                    <div className="flex min-w-0 flex-wrap items-center gap-2 lg:justify-end">
                      <button onClick={() => isEditing ? setEditingJobId(null) : openAssignments(job)} className="inline-flex h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">
                        <Users className="h-4 w-4" /> {isEditing ? 'Close assignments' : 'Assign resources'}
                      </button>
                      {job.status === 'completed' && (job.billingMethod ?? 'labor') === 'labor' && <button onClick={() => setCloseoutJobId(job.id)} className="h-9 shrink-0 whitespace-nowrap rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">Edit actual labor</button>}
                      <AlertDialog open={deleteJobId === job.id} onOpenChange={(open) => setDeleteJobId(open ? job.id : null)}>
                        <AlertDialogTrigger asChild>
                          <button type="button" aria-label={`Delete movement ${job.reference}`} title="Delete movement" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40 text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete movement?</AlertDialogTitle>
                            <AlertDialogDescription>Delete movement <strong>{job.reference}</strong>? This removes the job and its saved resource assignments from this browser. This action cannot be undone.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => { deleteJob(job.id); setDeleteJobId(null); }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete movement</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>

                  {(() => {
                    const staffIds = job.assignedStaffIds ?? [];
                    const overlappingJobs = jobs.filter(other => other.id !== job.id && isResourceReserved(other) && isResourceReserved(job) && windowsOverlap(job, other) && (other.assignedStaffIds ?? []).some(id => staffIds.includes(id)));
                    const assetIds = job.assignedAssetIds ?? [];
                    const overlappingFleetJobs = jobs.filter(other => other.id !== job.id && isResourceReserved(other) && isResourceReserved(job) && windowsOverlap(job, other) && (other.assignedAssetIds ?? []).some(id => assetIds.includes(id)));
                    const overtimeConflicts = overtimeRecords.filter(record => staffIds.includes(record.staffId) && movementOverlapsOvertime(job, record));
                    const unfilled = (job.staffingPositions ?? []).reduce((sum, position) => sum + Math.max(0, position.requiredCount - position.assignedStaffIds.length), 0);
                    const alerts = overlappingJobs.length + overlappingFleetJobs.length + overtimeConflicts.length + unfilled;
                    return alerts > 0 ? <div className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-amber-800 dark:text-amber-200">
                      <p className="font-semibold">Scheduling review · {alerts} item{alerts === 1 ? '' : 's'}</p>
                      {overlappingJobs.map(other => <p key={'staff-' + other.id}>Staff overlap with {other.reference} ({formatWindow(other)}).</p>)}
                      {overlappingFleetJobs.map(other => <p key={'fleet-' + other.id}>Fleet overlap with {other.reference} ({formatWindow(other)}).</p>)}
                      {overtimeConflicts.map(record => <p key={record.staffId + record.date}>OT overlap: {staff.find(person => person.id === record.staffId)?.name ?? 'Assigned employee'} has {record.duration}-hour OT on {record.date}.</p>)}
                      {unfilled > 0 && <p>{unfilled} required staffing position(s) remain unfilled.</p>}
                    </div> : null;
                  })()}
                  <div className="grid gap-2 text-xs sm:grid-cols-2">
                    <div className="min-w-0 rounded-md border border-border/70 bg-muted/20 px-3 py-2">
                      <div className="mb-1 flex items-center gap-1.5 font-medium text-foreground"><Users className="h-3.5 w-3.5 text-muted-foreground" /> Staff <span className="font-normal text-muted-foreground">· {assignedStaff.length} assigned</span></div>
                      <p className="break-words leading-relaxed text-muted-foreground">{assignedStaff.length > 0 ? assignedStaff.map((person) => person.name).join(', ') : 'No staff assigned'}</p>
                    </div>
                    <div className="min-w-0 rounded-md border border-border/70 bg-muted/20 px-3 py-2">
                      <div className="mb-1 flex items-center gap-1.5 font-medium text-foreground"><Truck className="h-3.5 w-3.5 text-muted-foreground" /> Fleet <span className="font-normal text-muted-foreground">· {assignedAssets.length} assigned</span></div>
                      <p className="break-words leading-relaxed text-muted-foreground">{assignedAssets.length > 0 ? assignedAssets.map((asset) => asset.name).join(', ') : 'No fleet assets assigned'}</p>
                    </div>
                  </div>

                  {isEditing && (
                    <section className="rounded-lg border border-border bg-muted/20 p-4">
                      <div className="mb-3">
                        <h4 className="font-semibold">Assign resources to {job.reference}</h4>
                        <p className="text-xs text-muted-foreground">Choose available roster members and fleet assets. Resources assigned to another planned or active movement are unavailable here.</p>
                      </div>
                      <div className="mb-4 grid gap-3 sm:grid-cols-2">
                        <Field label="Planned start"><input type="datetime-local" value={job.plannedStart ?? ''} onChange={event => setJobs(current => current.map(item => item.id === job.id ? { ...item, plannedStart: event.target.value } : item))} className={fieldClass} /></Field>
                        <Field label="Planned finish"><input type="datetime-local" min={job.plannedStart || undefined} value={job.plannedEnd ?? ''} onChange={event => setJobs(current => current.map(item => item.id === job.id ? { ...item, plannedEnd: event.target.value } : item))} className={fieldClass} /></Field>
                        {Boolean(job.plannedStart) !== Boolean(job.plannedEnd) && <p className="text-xs text-amber-700 dark:text-amber-300 sm:col-span-2">Set both times to enable reliable conflict checks.</p>}
                      </div>
                      <div className="grid gap-5 md:grid-cols-2">
                        <ResourceChoices
                          title="Staff"
                          emptyMessage="No available staff. Add employees in Fleet & Staffing or release them from another assignment."
                          items={options.staff.map((person) => ({ id: person.id, label: person.name, detail: 'Regular shift · 06:00–14:45' }))}
                          selected={draftStaffIds}
                          onToggle={(id) => toggleId(id, draftStaffIds, setDraftStaffIds)}
                        />
                        <ResourceChoices
                          title="Fleet"
                          emptyMessage="No available fleet assets. Add assets in Fleet & Staffing or release them from another movement."
                          items={options.assets.map((asset) => ({ id: asset.id, label: asset.name, detail: `${asset.category} · ${asset.capacity} ${asset.capacityUnit}` }))}
                          selected={draftAssetIds}
                          onToggle={toggleAssetSelection}
                        />
                      </div>
                      <section className="mt-5 space-y-3 rounded-md border border-border p-3">
                        <div>
                          <h5 className="text-sm font-semibold">Required staffing positions</h5>
                          <p className="text-xs text-muted-foreground">Add the qualifications and headcount this movement needs. Employees can only fill positions matching their qualifications.</p>
                        </div>
                        <div className="flex flex-wrap items-end gap-2">
                          <label className="min-w-44 flex-1 space-y-1"><span className="text-xs text-muted-foreground">Position / qualification</span><select value={positionRoleId} onChange={(event) => setPositionRoleId(event.target.value)} className={fieldClass}>{roles.filter((role) => role.active && !draftPositions.some((position) => position.roleId === role.id)).map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>
                          <label className="w-24 space-y-1"><span className="text-xs text-muted-foreground">People needed</span><input type="number" min="1" max="100" value={positionRequiredCount} onChange={(event) => setPositionRequiredCount(event.target.value)} className={fieldClass} /></label>
                          <button type="button" onClick={addStaffingPosition} disabled={!roles.some((role) => role.active && role.id === positionRoleId && !draftPositions.some((position) => position.roleId === role.id))} className="h-10 rounded-md border border-input px-3 text-sm font-medium disabled:opacity-50">Add position</button>
                        </div>
                        {draftPositions.length === 0 ? <p className="text-xs text-muted-foreground">No required positions configured for this movement.</p> : draftPositions.map((position) => {
                          const role = roles.find((item) => item.id === position.roleId);
                          const qualified = options.staff.filter((person) => staffHasRole(person, position.roleId, roles) && (!draftPositions.some((other) => other.id !== position.id && other.assignedStaffIds.includes(person.id)) || position.assignedStaffIds.includes(person.id)));
                          const unfilled = Math.max(0, position.requiredCount - position.assignedStaffIds.length);
                          return <div key={position.id} className="space-y-2 rounded-md bg-muted/30 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold">{role?.name ?? 'Inactive qualification'} · {position.assignedStaffIds.length}/{position.requiredCount} assigned</p><p className={`text-xs ${unfilled ? 'text-amber-700 dark:text-amber-300' : 'text-muted-foreground'}`}>{unfilled ? `${unfilled} position${unfilled === 1 ? '' : 's'} unfilled` : 'Position covered'}</p></div><button type="button" onClick={() => setDraftPositions((current) => current.filter((item) => item.id !== position.id))} className="text-xs text-muted-foreground hover:text-destructive">Remove</button></div>
                            <ResourceChoices title={`Qualified ${role?.name ?? 'staff'}`} emptyMessage="No available employees have this qualification." items={qualified.map((person) => ({ id: person.id, label: person.name, detail: 'Regular shift · 06:00–14:45' }))} selected={position.assignedStaffIds} onToggle={(id) => togglePositionStaff(position.id, id)} />
                          </div>;
                        })}
                      </section>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button onClick={() => saveAssignments(job.id)} className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground"><Check className="h-4 w-4" /> Save assignments</button>
                        <button onClick={() => setEditingJobId(null)} className="h-9 rounded-md border border-input px-3 text-sm hover:bg-muted">Cancel</button>
                      </div>
                      {(!staff.length || !assets.length) && <p className="mt-3 text-xs text-muted-foreground">Register staff and fleet assets first. This uses the same browser-local roster as Fleet & Staffing.</p>}
                    </section>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {closeoutJobId && (() => {
        const job = jobs.find(item => item.id === closeoutJobId);
        return job ? <MovementCloseout
          movementId={job.id}
          movementReference={job.reference}
          staff={staff}
          roles={roles}
          assignedStaffIds={job.assignedStaffIds ?? []}
          staffingPositions={job.staffingPositions ?? []}
          onClose={() => setCloseoutJobId(null)}
          onComplete={() => { updateStatus(job.id, 'completed'); setCloseoutJobId(null); }}
        /> : null;
      })()}
      <p className="text-xs text-muted-foreground">
        Movement assignments are saved with each job in this browser. Completing or putting a job on hold releases its resources for other movements. Shared users and cross-device synchronization require a later persistence phase.
      </p>
    </main>
  );
}

function ResourceChoices({
  title,
  items,
  selected,
  onToggle,
  emptyMessage,
}: {
  title: string;
  items: { id: string; label: string; detail: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  emptyMessage: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h5 className="text-sm font-semibold">{title}</h5>
        <span className="text-xs text-muted-foreground">{selected.length} selected</span>
      </div>
      {items.length === 0 ? <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">{emptyMessage}</p> : (
        <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border border-border p-2">
          {items.map((item) => (
            <label key={item.id} className="flex cursor-pointer items-center gap-3 rounded-md p-2 hover:bg-muted">
              <input type="checkbox" checked={selected.includes(item.id)} onChange={() => onToggle(item.id)} className="h-4 w-4 accent-primary" />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{item.label}</span>
                <span className="block text-xs text-muted-foreground">{item.detail}</span>
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function Metric({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between text-muted-foreground"><span className="text-xs font-medium">{label}</span><span className="text-primary">{icon}</span></div>
      <p className="mt-3 font-mono text-3xl font-bold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1.5"><span className="text-xs font-medium text-muted-foreground">{label}</span>{children}</label>;
}

const fieldClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring';
