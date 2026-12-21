'use client';

import { useEffect, useState } from 'react';
import { Plus, Pencil, Check, X, Power } from 'lucide-react';

export type StaffRole = { id: string; name: string; active: boolean };
const STORAGE_KEY = 'drivercalc-staff-roles';
const DEFAULT_ROLES: StaffRole[] = [
  { id: 'driver', name: 'Driver', active: true },
  { id: 'lead', name: 'Lead', active: true },
  { id: 'battery-technician', name: 'Battery Technician', active: true },
  { id: 'shuttle-driver', name: 'Shuttle Driver', active: true },
  { id: 'yard-coordinator', name: 'Yard Coordinator', active: true },
  { id: 'supervisor', name: 'Supervisor', active: true },
  { id: 'general-labor', name: 'General Labor', active: true },
];
const inputClass = 'h-10 rounded-md border border-input bg-background px-3 text-sm';

function makeId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `role-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function StaffRoleManager() {
  const [roles, setRoles] = useState<StaffRole[]>(DEFAULT_ROLES);
  const [loaded, setLoaded] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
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
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(roles));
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

  return (
    <main className="mx-auto max-w-[900px] space-y-6 px-4 py-8 sm:px-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Resource planning</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Role manager</h1>
        <p className="mt-2 text-sm text-muted-foreground">Configure employee qualifications independently from the position someone fills on a movement.</p>
      </div>
      <section className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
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
                    <input value={editingName} onChange={event => setEditingName(event.target.value)} className={inputClass + ' min-w-0 flex-1'} aria-label={`Rename ${role.name}`} />
                    <button onClick={() => saveRename(role.id)} className="rounded-md border border-input p-2" aria-label="Save role name"><Check className="h-4 w-4" /></button>
                    <button onClick={() => setEditingId(null)} className="rounded-md border border-input p-2" aria-label="Cancel rename"><X className="h-4 w-4" /></button>
                  </>
                ) : (
                  <>
                    <span className="min-w-0 flex-1 text-sm font-medium">{role.name}</span>
                    <span className="text-xs text-muted-foreground">{role.active ? 'Active' : 'Inactive'}</span>
                    <button onClick={() => { setEditingId(role.id); setEditingName(role.name); }} className="rounded-md border border-input p-2" aria-label={`Rename ${role.name}`}><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => setRoles(current => current.map(item => item.id === role.id ? { ...item, active: !item.active } : item))} className="rounded-md border border-input p-2" aria-label={role.active ? `Deactivate ${role.name}` : `Reactivate ${role.name}`}><Power className="h-4 w-4" /></button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      <p className="text-xs text-muted-foreground">Roles are saved in this browser only. Deactivating a role preserves its record so existing employee references are not lost.</p>
    </main>
  );
}
