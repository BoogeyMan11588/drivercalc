'use client';

import { useEffect, useMemo, useState } from 'react';
import type { StaffMember, StaffRole } from '@/lib/operations/fleet';

export type ActualLaborEntry = {
  id: string;
  movementId: string;
  employeeId: string;
  employeeName: string;
  positionId: string;
  positionName: string;
  payTier: string;
  regularHours: number;
  overtimeHours: number;
  regularRate: number;
  overtimeRate: number;
  recordedAt: string;
  updatedAt: string;
};

type AuditEntry = {
  id: string;
  movementId: string;
  movementReference: string;
  employeeId: string;
  employeeName: string;
  field: string;
  previousValue: string | number;
  newValue: string | number;
  reason: string;
  changedAt: string;
  changedBy: string;
};

type Props = {
  movementId: string;
  movementReference: string;
  staff: StaffMember[];
  roles: StaffRole[];
  assignedStaffIds: string[];
  staffingPositions: { roleId: string; assignedStaffIds: string[] }[];
  onClose: () => void;
  onComplete: () => void;
};

const RECORDS_KEY = 'drivercalc-actual-labor-records';
const AUDIT_KEY = 'drivercalc-labor-audit-log';
const inputClass = 'h-9 w-full rounded-md border border-input bg-background px-2 text-sm';

function makeId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now() + Math.random());
}

export default function MovementCloseout({ movementId, movementReference, staff, roles, assignedStaffIds, staffingPositions, onClose, onComplete }: Props) {
  const assigned = useMemo(() => [...new Set(assignedStaffIds)].map(id => staff.find(person => person.id === id)).filter((person): person is StaffMember => Boolean(person)), [assignedStaffIds, staff]);
  const [rows, setRows] = useState<ActualLaborEntry[]>([]);
  const [history, setHistory] = useState<AuditEntry[]>([]);
  const [reason, setReason] = useState('');
  const [changedBy, setChangedBy] = useState('Supervisor');
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(RECORDS_KEY) || '[]') as ActualLaborEntry[];
      const existing = stored.filter(item => item.movementId === movementId);
      const savedAudit = JSON.parse(localStorage.getItem(AUDIT_KEY) || '[]') as AuditEntry[];
      setHistory(savedAudit.filter(item => item.movementId === movementId).sort((a, b) => b.changedAt.localeCompare(a.changedAt)));
      const next = assigned.map(person => {
        const previous = existing.find(item => item.employeeId === person.id);
        const position = staffingPositions.find(item => item.assignedStaffIds.includes(person.id));
        const role = roles.find(item => item.id === position?.roleId);
        return previous ?? {
          id: makeId(), movementId, employeeId: person.id, employeeName: person.name,
          positionId: position?.roleId ?? '', positionName: role?.name ?? person.role ?? 'Unspecified',
          payTier: '', regularHours: 0, overtimeHours: 0, regularRate: 0, overtimeRate: 0,
          recordedAt: '', updatedAt: '',
        };
      });
      setRows(next);
    } catch {
      setError('Unable to read saved labor records. Export a backup before clearing browser data.');
    } finally {
      setLoaded(true);
    }
  }, [movementId, assigned, staffingPositions, roles]);

  function updateRow(employeeId: string, field: keyof ActualLaborEntry, value: string | number) {
    setRows(current => current.map(row => row.employeeId === employeeId ? { ...row, [field]: value } : row));
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = rows.find(row => [row.regularHours, row.overtimeHours, row.regularRate, row.overtimeRate].some(value => !Number.isFinite(value) || value < 0));
    if (invalid) { setError('Hours and rates must be valid non-negative numbers.'); return; }
    const previous = JSON.parse(localStorage.getItem(RECORDS_KEY) || '[]') as ActualLaborEntry[];
    const audit = JSON.parse(localStorage.getItem(AUDIT_KEY) || '[]') as AuditEntry[];
    const now = new Date().toISOString();
    const nextRows = rows.map(row => {
      const old = previous.find(item => item.movementId === movementId && item.employeeId === row.employeeId);
      const saved = { ...row, recordedAt: old?.recordedAt || now, updatedAt: now };
      if (old) {
        (['regularHours', 'overtimeHours', 'regularRate', 'overtimeRate', 'payTier'] as const).forEach(field => {
          if (old[field] !== saved[field]) audit.push({
            id: makeId(), movementId, movementReference, employeeId: row.employeeId, employeeName: row.employeeName,
            field, previousValue: old[field], newValue: saved[field], reason: reason.trim(),
            changedAt: now, changedBy: changedBy.trim() || 'Supervisor',
          });
        });
      }
      return saved;
    });
    const keep = previous.filter(item => item.movementId !== movementId);
    localStorage.setItem(RECORDS_KEY, JSON.stringify([...keep, ...nextRows]));
    localStorage.setItem(AUDIT_KEY, JSON.stringify(audit));
    onComplete();
  }

  const isEditing = rows.some(row => row.recordedAt);
  return <div role="dialog" aria-modal="true" aria-labelledby="closeout-title" className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
    <section className="my-auto max-h-[92vh] w-full max-w-5xl space-y-4 overflow-y-auto rounded-xl border border-border bg-card p-5 shadow-xl">
      <header className="flex items-start justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Movement closeout</p><h2 id="closeout-title" className="text-xl font-bold">{isEditing ? 'Review / edit actual labor' : 'Enter actual labor'} · {movementReference}</h2><p className="mt-1 text-sm text-muted-foreground">Enter actual hours by assigned employee and position. Planned hours are not used as actuals.</p></div>
        <button type="button" onClick={onClose} className="rounded-md border border-input px-3 py-1.5 text-sm">Close</button>
      </header>
      {!loaded ? <p className="text-sm text-muted-foreground">Loading labor records…</p> : assigned.length === 0 ? <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">No employees are assigned to this movement. Assign staff before recording labor.</p> : <form onSubmit={save} className="space-y-4">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground"><tr>{['Employee / position','CBA pay tier','Regular hrs','OT hrs','Regular $/hr','OT $/hr'].map(label => <th key={label} className="p-2 font-medium">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">{rows.map(row => <tr key={row.employeeId}>
              <td className="p-2"><p className="font-medium">{row.employeeName}</p><p className="text-xs text-muted-foreground">{row.positionName}</p></td>
              <td className="p-2"><input aria-label={row.employeeName + ' pay tier'} value={row.payTier} onChange={e => updateRow(row.employeeId, 'payTier', e.target.value)} placeholder="e.g. Tier 2" className={inputClass}/></td>
              <td className="p-2"><input aria-label={row.employeeName + ' regular hours'} type="number" min="0" step="0.01" value={row.regularHours} onChange={e => updateRow(row.employeeId, 'regularHours', Number(e.target.value))} className={inputClass}/></td>
              <td className="p-2"><input aria-label={row.employeeName + ' overtime hours'} type="number" min="0" step="0.01" value={row.overtimeHours} onChange={e => updateRow(row.employeeId, 'overtimeHours', Number(e.target.value))} className={inputClass}/></td>
              <td className="p-2"><input aria-label={row.employeeName + ' regular hourly rate'} type="number" min="0" step="0.01" value={row.regularRate} onChange={e => updateRow(row.employeeId, 'regularRate', Number(e.target.value))} className={inputClass}/></td>
              <td className="p-2"><input aria-label={row.employeeName + ' overtime hourly rate'} type="number" min="0" step="0.01" value={row.overtimeRate} onChange={e => updateRow(row.employeeId, 'overtimeRate', Number(e.target.value))} className={inputClass}/></td>
            </tr>)}</tbody>
          </table>
        </div>
        {history.length > 0 && <section className="space-y-2 rounded-lg border border-border p-3">
          <h3 className="text-sm font-semibold">Labor adjustment history</h3>
          <div className="max-h-48 space-y-2 overflow-y-auto">{history.map(item => <div key={item.id} className="border-b border-border pb-2 text-xs last:border-0">
            <p className="font-medium">{item.employeeName} · {item.field}: {String(item.previousValue)} → {String(item.newValue)}</p>
            <p className="text-muted-foreground">{new Date(item.changedAt).toLocaleString()} · {item.changedBy} · {item.reason}</p>
          </div>)}</div>
        </section>}
        {isEditing && <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-xs text-muted-foreground">Changed by<input value={changedBy} onChange={e => setChangedBy(e.target.value)} className={inputClass}/></label><label className="space-y-1 text-xs text-muted-foreground">Reason for adjustment (required when editing)<input value={reason} onChange={e => setReason(e.target.value)} placeholder="Explain the correction" className={inputClass}/></label></div>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={onClose} className="h-9 rounded-md border border-input px-3 text-sm">Cancel</button><button type="submit" disabled={!loaded || (isEditing && !reason.trim())} className="h-9 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">{isEditing ? 'Save audited changes' : 'Save actuals & close movement'}</button></div>
      </form>}
      <p className="text-xs text-muted-foreground">Rates are snapshotted with these actuals for historical costing. Configure and maintain CBA rate tables in the next billing stage. This browser-local prototype does not yet provide authenticated supervisor identity.</p>
    </section>
  </div>;
}
