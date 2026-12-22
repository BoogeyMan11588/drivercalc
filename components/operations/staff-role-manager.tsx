'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Pencil, Check, X, Power, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DEFAULT_STAFF_ROLES, STAFF_ROLES_STORAGE_KEY, type StaffMember, type StaffRole } from '@/lib/operations/fleet';

const inputClass = 'h-10 rounded-md border border-input bg-background px-3 text-sm';
const STAFF_KEY = 'drivercalc-staff-roster';
const JOBS_KEY = 'drivercalc-port-movement-jobs';

function makeId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'role-' + Date.now() + '-' + Math.random().toString(36).slice(2);
}

function readStoredArray<T>(key: string): T[] {
  try {
    const value = localStorage.getItem(key);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed as T[] : [];
  } catch {
    return [];
  }
}

export default function StaffRoleManager() {
  const [roles, setRoles] = useState<StaffRole[]>(DEFAULT_STAFF_ROLES);
  const [loaded, setLoaded] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STAFF_ROLES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StaffRole[];
        if (Array.isArray(parsed)) setRoles(parsed);
      }
    } catch {
      // Keep defaults if browser storage is malformed.
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STAFF_ROLES_STORAGE_KEY, JSON.stringify(roles));
  }, [roles, loaded]);

  function addRole(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newName.trim();
    if (!name || roles.some(role => role.name.toLowerCase() === name.toLowerCase())) return;
    setRoles(current => [...current, { id: makeId(), name, active: true }]);
    setNewName('');
  }

  function saveRename(roleId: string) {
    const name = editingName.trim();
    if (!name || roles.some(role => role.id !== roleId && role.name.toLowerCase() === name.toLowerCase())) return;
    setRoles(current => current.map(role => role.id === roleId ? { ...role, name } : role));
    setEditingId(null);
    setEditingName('');
  }

  function deleteRole(role: StaffRole) {
    if (role.id === 'driver' || role.id === 'lead') {
      window.alert('Driver and Lead are required system qualifications and cannot be deleted.');
      return;
    }

    const staff = readStoredArray<StaffMember>(STAFF_KEY);
    const jobs = readStoredArray<{ staffingPositions?: { roleId: string }[] }>(JOBS_KEY);
    const assignedEmployees = staff.filter(person =>
      person.roleIds?.includes(role.id) ||
      person.role?.trim().toLocaleLowerCase() === role.name.trim().toLocaleLowerCase()
    ).length;
    const movementReferences = jobs.reduce((count, job) =>
      count + (job.staffingPositions ?? []).filter(position => position.roleId === role.id).length, 0
    );

    if (assignedEmployees > 0 || movementReferences > 0) {
      window.alert(
        '"' + role.name + '" is still in use by ' + assignedEmployees + ' employee(s) and ' +
        movementReferences + ' movement position(s). Deactivate it to preserve existing records.'
      );
      return;
    }

    if (!window.confirm('Permanently delete the role "' + role.name + '"? This cannot be undone.')) return;
    setRoles(current => current.filter(item => item.id !== role.id));
    toast.success('Deleted role: ' + role.name);
  }

  return (
    <main className="mx-auto max-w-[900px] space-y-6 px-4 py-8 sm:px-6">
      <div>
        <Link href="/fleet" className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to Fleet &amp; Staffing
        </Link>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Resource planning</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Role manager</h1>
        <p className="mt-2 text-sm text-muted-foreground">Configure employee qualifications independently from the position someone fills on a movement.</p>
      </div>
      <section className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
        <form onSubmit={addRole} className="flex flex-col gap-2 sm:flex-row">
          <input value={newName} onChange={event => setNewName(event.target.value)} placeholder="New role name" className={inputClass + ' flex-1'} aria-label="New role name" />
          <button type="submit" className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" /> Add role</button>
        </form>
        {!loaded ? <p className="text-sm text-muted-foreground">Loading roles…</p> : (
          <div className="divide-y divide-border rounded-lg border border-border">
            {roles.map(role => (
              <div key={role.id} className="flex flex-wrap items-center gap-2 p-3">
                {editingId === role.id ? (
                  <>
                    <input value={editingName} onChange={event => setEditingName(event.target.value)} className={inputClass + ' min-w-0 flex-1'} aria-label={'Rename ' + role.name} />
                    <button onClick={() => saveRename(role.id)} className="rounded-md border border-input p-2" aria-label="Save role name"><Check className="h-4 w-4" /></button>
                    <button onClick={() => setEditingId(null)} className="rounded-md border border-input p-2" aria-label="Cancel rename"><X className="h-4 w-4" /></button>
                  </>
                ) : (
                  <>
                    <span className="min-w-0 flex-1 text-sm font-medium">{role.name}</span>
                    <span className="text-xs text-muted-foreground">{role.id === 'driver' || role.id === 'lead' ? 'System role' : role.active ? 'Active' : 'Inactive'}</span>
                    <button onClick={() => { setEditingId(role.id); setEditingName(role.name); }} className="rounded-md border border-input p-2" aria-label={'Rename ' + role.name}><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => setRoles(current => current.map(item => item.id === role.id ? { ...item, active: !item.active } : item))} disabled={role.id === 'driver' || role.id === 'lead'} title={role.id === 'driver' || role.id === 'lead' ? 'Required system qualification' : role.active ? 'Deactivate ' + role.name : 'Reactivate ' + role.name} className="rounded-md border border-input p-2 disabled:cursor-not-allowed disabled:opacity-40" aria-label={role.active ? 'Deactivate ' + role.name : 'Reactivate ' + role.name}><Power className="h-4 w-4" /></button>
                    <button
                      onClick={() => deleteRole(role)}
                      disabled={role.id === 'driver' || role.id === 'lead'}
                      title={role.id === 'driver' || role.id === 'lead' ? 'Required system qualification' : 'Delete ' + role.name}
                      className="rounded-md border border-destructive/40 p-2 text-destructive hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={'Delete ' + role.name}
                    ><Trash2 className="h-4 w-4" /></button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      <p className="text-xs text-muted-foreground">Roles are saved in this browser only. Deactivation preserves existing assignments. Deletion is blocked while a role is used by an employee or movement; Driver and Lead remain protected system qualifications.</p>
    </main>
  );
}
