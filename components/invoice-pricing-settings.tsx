'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { CustomerPricingRule, PricingBillingMethod } from '@/lib/operations/pricing';

type Tier = { id: string; label: string; positionMatch: string; hourlyRate: number };
type Pricing = { laborTiers: Tier[]; vehicleUnitRate: number; pricingRules: CustomerPricingRule[] };
const KEY = 'drivercalc-organization-profile';
const defaults: Pricing = {
  laborTiers: [
    { id: 't1', label: 'T1', positionMatch: 'Driver', hourlyRate: 0 },
    { id: 't4', label: 'T4', positionMatch: 'Survey', hourlyRate: 0 },
  ],
  vehicleUnitRate: 0,
  pricingRules: [],
};
const input = 'h-9 w-full rounded-md border border-input bg-background px-2 text-sm';
const emptyRule = (): CustomerPricingRule => ({
  id: crypto.randomUUID(), name: '', customer: '', department: '', workType: '',
  position: '', billingMethod: 'labor', rate: 0, active: true, createdAt: new Date().toISOString(),
});

export default function InvoicePricingSettings() {
  const [pricing, setPricing] = useState<Pricing>(defaults);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
      setPricing({
        laborTiers: Array.isArray(saved.laborTiers) && saved.laborTiers.length ? saved.laborTiers : defaults.laborTiers,
        vehicleUnitRate: Number.isFinite(Number(saved.vehicleUnitRate)) ? Number(saved.vehicleUnitRate) : 0,
        pricingRules: Array.isArray(saved.pricingRules) ? saved.pricingRules : [],
      });
    } catch { toast.error('Could not load invoice pricing settings.'); }
    finally { setLoaded(true); }
  }, []);
  function save() {
    try {
      const profile = JSON.parse(localStorage.getItem(KEY) || '{}');
      localStorage.setItem(KEY, JSON.stringify({ ...profile, ...pricing }));
      toast.success('Billing rates and customer pricing rules saved.');
    } catch { toast.error('Could not save invoice pricing settings.'); }
  }
  function updateTier(id: string, field: keyof Tier, value: string | number) {
    setPricing(current => ({ ...current, laborTiers: current.laborTiers.map(t => t.id === id ? { ...t, [field]: value } : t) }));
  }
  function updateRule(id: string, field: keyof CustomerPricingRule, value: string | number | boolean) {
    setPricing(current => ({ ...current, pricingRules: current.pricingRules.map(rule => rule.id === id ? { ...rule, [field]: value } : rule) }));
  }
  return <section className="space-y-4 rounded-lg border border-border p-4">
    <div><h3 className="font-semibold">Billing rates</h3><p className="text-xs text-muted-foreground">Customer billing rates are separate from employee CBA pay rates recorded at movement closeout.</p></div>
    <div className="space-y-2">
      {pricing.laborTiers.map(tier => <div key={tier.id} className="grid gap-2 rounded-md border border-border p-2 sm:grid-cols-[.7fr_1.3fr_1fr_auto]">
        <label className="text-xs text-muted-foreground">Invoice tier<input value={tier.label} onChange={e => updateTier(tier.id, 'label', e.target.value)} className={input}/></label>
        <label className="text-xs text-muted-foreground">Position contains<input value={tier.positionMatch} onChange={e => updateTier(tier.id, 'positionMatch', e.target.value)} placeholder="e.g. Survey" className={input}/></label>
        <label className="text-xs text-muted-foreground">Bill rate / labor hour<input type="number" min="0" step="0.01" value={tier.hourlyRate} onChange={e => updateTier(tier.id, 'hourlyRate', Number(e.target.value))} className={input}/></label>
        <button type="button" onClick={() => setPricing(p => ({ ...p, laborTiers: p.laborTiers.filter(x => x.id !== tier.id) }))} className="self-end rounded border px-2 py-1.5 text-xs">Remove</button>
      </div>)}
      <button type="button" onClick={() => setPricing(p => ({ ...p, laborTiers: [...p.laborTiers, { id: crypto.randomUUID(), label: '', positionMatch: '', hourlyRate: 0 }] }))} className="rounded border px-3 py-2 text-sm">Add labor tier</button>
    </div>
    <label className="block max-w-xs text-xs text-muted-foreground">Default per-car billing rate<input type="number" min="0" step="0.01" value={pricing.vehicleUnitRate} onChange={e => setPricing(p => ({ ...p, vehicleUnitRate: Number(e.target.value) }))} className={input}/><span className="mt-1 block">Fallback rate when no customer-specific vehicle rule is configured.</span></label>

    <div className="space-y-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Customer pricing rules</h3><p className="text-xs text-muted-foreground">Create rates by account, department, work type, position, and billing method. Leave a dimension blank to match any value.</p></div><button type="button" onClick={() => setPricing(p => ({ ...p, pricingRules: [...p.pricingRules, emptyRule()] }))} className="h-9 rounded-md border px-3 text-sm">Add pricing rule</button></div>
      {!pricing.pricingRules.length && <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">No customer-specific rules yet. Existing organization-wide rates remain available.</p>}
      {pricing.pricingRules.map((rule, index) => <div key={rule.id} className="space-y-3 rounded-md border border-border p-3">
        <div className="flex items-center justify-between gap-2"><b className="text-sm">Rule {index + 1}</b><div className="flex items-center gap-3"><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={rule.active} onChange={e => updateRule(rule.id, 'active', e.target.checked)}/> Active</label><button type="button" onClick={() => setPricing(p => ({ ...p, pricingRules: p.pricingRules.filter(item => item.id !== rule.id) }))} className="text-xs text-destructive underline">Remove</button></div></div>
        <label className="block text-xs text-muted-foreground">Rule name<input value={rule.name} onChange={e => updateRule(rule.id, 'name', e.target.value)} placeholder="e.g. Customer A — Import drivers" className={input}/></label>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-xs text-muted-foreground">Customer / account<input value={rule.customer} onChange={e => updateRule(rule.id, 'customer', e.target.value)} placeholder="Any customer" className={input}/></label>
          <label className="text-xs text-muted-foreground">Department / cost center<input value={rule.department} onChange={e => updateRule(rule.id, 'department', e.target.value)} placeholder="Any department" className={input}/></label>
          <label className="text-xs text-muted-foreground">Work type<input value={rule.workType} onChange={e => updateRule(rule.id, 'workType', e.target.value)} placeholder="e.g. Import, Export, Survey" className={input}/></label>
          <label className="text-xs text-muted-foreground">Position / role contains<input value={rule.position} onChange={e => updateRule(rule.id, 'position', e.target.value)} placeholder="e.g. Driver, Survey" className={input}/></label>
          <label className="text-xs text-muted-foreground">Billing method<select value={rule.billingMethod} onChange={e => updateRule(rule.id, 'billingMethod', e.target.value as PricingBillingMethod)} className={input}><option value="labor">Labor hour</option><option value="vehicle">Per vehicle</option></select></label>
          <label className="text-xs text-muted-foreground">Customer bill rate<input type="number" min="0" step="0.01" value={rule.rate} onChange={e => updateRule(rule.id, 'rate', Math.max(0, Number(e.target.value) || 0))} className={input}/></label>
        </div>
        <p className="text-xs text-muted-foreground">Matching uses exact customer, department, and work type; position uses contains matching. The most specific active rule will take precedence. Ties use the rule order shown here.</p>
      </div>)}
    </div>
    <button type="button" disabled={!loaded} onClick={save} className="h-9 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">Save billing rates & rules</button>
  </section>;
}
