'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';

type Tier = { id: string; label: string; positionMatch: string; hourlyRate: number };
type Pricing = { laborTiers: Tier[]; vehicleUnitRate: number };
const KEY = 'drivercalc-organization-profile';
const defaults: Pricing = {
  laborTiers: [
    { id: 't1', label: 'T1', positionMatch: 'Driver', hourlyRate: 0 },
    { id: 't4', label: 'T4', positionMatch: 'Survey', hourlyRate: 0 },
  ],
  vehicleUnitRate: 0,
};
const input = 'h-9 w-full rounded-md border border-input bg-background px-2 text-sm';

export default function InvoicePricingSettings() {
  const [pricing, setPricing] = useState<Pricing>(defaults);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
      setPricing({
        laborTiers: Array.isArray(saved.laborTiers) && saved.laborTiers.length
          ? saved.laborTiers : defaults.laborTiers,
        vehicleUnitRate: Number.isFinite(Number(saved.vehicleUnitRate)) ? Number(saved.vehicleUnitRate) : 0,
      });
    } catch { toast.error('Could not load invoice pricing settings.'); }
    finally { setLoaded(true); }
  }, []);
  function save() {
    try {
      const profile = JSON.parse(localStorage.getItem(KEY) || '{}');
      localStorage.setItem(KEY, JSON.stringify({ ...profile, ...pricing }));
      toast.success('Invoice pricing rates saved. New invoices will use these rates.');
    } catch { toast.error('Could not save invoice pricing rates.'); }
  }
  function updateTier(id: string, field: keyof Tier, value: string | number) {
    setPricing(current => ({ ...current, laborTiers: current.laborTiers.map(t => t.id === id ? { ...t, [field]: value } : t) }));
  }
  return <section className="space-y-3 rounded-lg border border-border p-4">
    <div><h3 className="font-semibold">Billing rates</h3><p className="text-xs text-muted-foreground">These are customer billing rates, separate from employee CBA pay rates recorded at movement closeout. Position matching assigns the invoice tier.</p></div>
    <div className="space-y-2">
      {pricing.laborTiers.map(tier => <div key={tier.id} className="grid gap-2 rounded-md border border-border p-2 sm:grid-cols-[.7fr_1.3fr_1fr_auto]">
        <label className="text-xs text-muted-foreground">Invoice tier<input value={tier.label} onChange={e => updateTier(tier.id, 'label', e.target.value)} className={input}/></label>
        <label className="text-xs text-muted-foreground">Position contains<input value={tier.positionMatch} onChange={e => updateTier(tier.id, 'positionMatch', e.target.value)} placeholder="e.g. Survey" className={input}/></label>
        <label className="text-xs text-muted-foreground">Bill rate / labor hour<input type="number" min="0" step="0.01" value={tier.hourlyRate} onChange={e => updateTier(tier.id, 'hourlyRate', Number(e.target.value))} className={input}/></label>
        <button type="button" onClick={() => setPricing(p => ({ ...p, laborTiers: p.laborTiers.filter(x => x.id !== tier.id) }))} className="self-end rounded border px-2 py-1.5 text-xs">Remove</button>
      </div>)}
      <button type="button" onClick={() => setPricing(p => ({ ...p, laborTiers: [...p.laborTiers, { id: crypto.randomUUID(), label: '', positionMatch: '', hourlyRate: 0 }] }))} className="rounded border px-3 py-2 text-sm">Add labor tier</button>
    </div>
    <label className="block max-w-xs text-xs text-muted-foreground">Per-vehicle billing rate<input type="number" min="0" step="0.01" value={pricing.vehicleUnitRate} onChange={e => setPricing(p => ({ ...p, vehicleUnitRate: Number(e.target.value) }))} className={input}/><span className="mt-1 block">Applied to the movement's vehicle count when Per vehicle is selected.</span></label>
    <button type="button" disabled={!loaded} onClick={save} className="h-9 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">Save billing rates</button>
  </section>;
}
