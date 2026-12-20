'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ClipboardList,
  Clock3,
  MapPinned,
  Plus,
  Truck,
  Users,
  X,
} from 'lucide-react';

type Priority = 'low' | 'normal' | 'high' | 'urgent';
type JobStatus = 'planned' | 'ready' | 'in_progress' | 'completed' | 'on_hold';

type MovementJob = {
  id: string;
  reference: string;
  vesselOrYard: string;
  pickupLocation: string;
  dropoffLocation: string;
  vehicleCount: number;
  priority: Priority;
  targetDeadline: string;
  status: JobStatus;
  createdAt: string;
};

const STORAGE_KEY = 'drivercalc-port-movement-jobs';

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
  pickupLocation: '',
  dropoffLocation: '',
  vehicleCount: '1',
  priority: 'normal' as Priority,
  targetDeadline: '',
};

function makeId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `job-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function OperationsDashboard() {
  const [jobs, setJobs] = useState<MovementJob[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MovementJob[];
        // Browser storage is only available after mount; restore persisted jobs once.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (Array.isArray(parsed)) setJobs(parsed);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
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

    setJobs((current) => [{
      id: makeId(),
      reference: form.reference.trim(),
      vesselOrYard: form.vesselOrYard.trim(),
      pickupLocation: form.pickupLocation.trim(),
      dropoffLocation: form.dropoffLocation.trim(),
      vehicleCount: count,
      priority: form.priority,
      targetDeadline: form.targetDeadline,
      status: 'planned',
      createdAt: new Date().toISOString(),
    }, ...current]);
    setForm(emptyForm);
    setError('');
    setShowForm(false);
  }

  function updateStatus(id: string, status: JobStatus) {
    setJobs((current) => current.map((job) => job.id === id ? { ...job, status } : job));
  }

  function deleteJob(id: string) {
    setJobs((current) => current.filter((job) => job.id !== id));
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
        <div className="flex flex-wrap gap-2">\n          <Link href="/fleet" className="inline-flex h-10 items-center gap-2 rounded-md border border-input px-4 text-sm font-medium hover:bg-muted">Fleet & staffing <Users className="h-4 w-4" /></Link>
          <Link href="/calculator" className="inline-flex h-10 items-center gap-2 rounded-md border border-input px-4 text-sm font-medium hover:bg-muted">
            Driver calculator <ArrowRight className="h-4 w-4" />
          </Link>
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
            <Field label="Vehicle count">
              <input required type="number" min="1" max="100000" step="1" value={form.vehicleCount} onChange={(e) => updateForm('vehicleCount', e.target.value)} className={fieldClass} />
            </Field>
            <Field label="Pickup location">
              <input required value={form.pickupLocation} onChange={(e) => updateForm('pickupLocation', e.target.value)} placeholder="e.g. Vessel / lot / row" className={fieldClass} />
            </Field>
            <Field label="Drop-off location">
              <input required value={form.dropoffLocation} onChange={(e) => updateForm('dropoffLocation', e.target.value)} placeholder="e.g. Storage lot B" className={fieldClass} />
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
            {jobs.map((job) => (
              <article key={job.id} className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_180px_160px_36px] lg:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{job.reference}</h3>
                    <span className={`rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${priorityStyles[job.priority]}`}>{job.priority}</span>
                    {job.vesselOrYard && <span className="text-xs text-muted-foreground">{job.vesselOrYard}</span>}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{job.pickupLocation} <ArrowRight className="mx-1 inline h-3 w-3" /> {job.dropoffLocation}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{job.vehicleCount.toLocaleString()} vehicles{job.targetDeadline ? ` · Due ${new Date(job.targetDeadline).toLocaleString()}` : ''}</p>
                </div>
                <div>
                  <label htmlFor={`status-${job.id}`} className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">Job status</label>
                  <select id={`status-${job.id}`} value={job.status} onChange={(e) => updateStatus(job.id, e.target.value as JobStatus)} className={`h-9 w-full rounded-md border bg-background px-2 text-sm ${statusStyles[job.status]}`}>
                    {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground"><Users className="h-4 w-4" /> Staffing not assigned</div>
                <button onClick={() => deleteJob(job.id)} aria-label={`Delete ${job.reference}`} className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><X className="h-4 w-4" /></button>
              </article>
            ))}
          </div>
        )}
      </section>

      <p className="text-xs text-muted-foreground">
        Initial operations module: job records are stored in this browser only. Shared users, server-side persistence, driver assignments, and live port-system integrations are later phases.
      </p>
    </main>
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
