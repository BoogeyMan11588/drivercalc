'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import InvoicePricingSettings from '@/components/invoice-pricing-settings';

type OrganizationProfile = {
  name: string; logoDataUrl: string; address: string; phone: string; email: string;
  website: string; taxId: string; invoicePrefix: string; paymentTerms: string; footer: string;
};
const KEY = 'drivercalc-organization-profile';
const defaults: OrganizationProfile = { name: '', logoDataUrl: '', address: '', phone: '', email: '', website: '', taxId: '', invoicePrefix: 'INV-', paymentTerms: 'Net 30', footer: '' };
const fieldClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring';

export default function OrganizationSettings() {
  const [profile, setProfile] = useState(defaults);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setProfile({ ...defaults, ...JSON.parse(saved) });
    } catch { toast.error('Could not load organization settings.'); }
    finally { setLoaded(true); }
  }, []);
  function update<K extends keyof OrganizationProfile>(key: K, value: OrganizationProfile[K]) {
    setProfile(current => ({ ...current, [key]: value }));
  }
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const existing = JSON.parse(localStorage.getItem(KEY) || '{}');
    localStorage.setItem(KEY, JSON.stringify({ ...existing, ...profile }));
    toast.success('Organization and invoice defaults saved.');
  }
  function uploadLogo(file?: File) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) { toast.error('Use a PNG, JPG, WebP, or SVG logo.'); return; }
    if (file.size > 1024 * 1024) { toast.error('Logo must be 1 MB or smaller.'); return; }
    const reader = new FileReader();
    reader.onload = () => update('logoDataUrl', String(reader.result));
    reader.readAsDataURL(file);
  }
  return <section className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
    <div><h2 className="font-semibold">Organization & invoicing</h2><p className="text-sm text-muted-foreground">Reusable branding and defaults automatically applied to future invoices. Changes do not rewrite previously issued invoices.</p></div>
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">Organization logo
        <div className="flex flex-wrap items-center gap-3"><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={e => uploadLogo(e.target.files?.[0])} className="block text-sm"/>{profile.logoDataUrl && <><img src={profile.logoDataUrl} alt="Organization logo preview" className="h-14 max-w-40 rounded border border-border object-contain p-1"/><button type="button" onClick={() => update('logoDataUrl', '')} className="text-xs text-destructive underline">Remove logo</button></>}</div>
      </label>
      <Field label="Organization name"><input required value={profile.name} onChange={e => update('name', e.target.value)} className={fieldClass}/></Field>
      <Field label="Invoice prefix"><input value={profile.invoicePrefix} onChange={e => update('invoicePrefix', e.target.value)} placeholder="INV-" className={fieldClass}/></Field>
      <Field label="Address"><input value={profile.address} onChange={e => update('address', e.target.value)} className={fieldClass}/></Field>
      <Field label="Phone"><input value={profile.phone} onChange={e => update('phone', e.target.value)} className={fieldClass}/></Field>
      <Field label="Email"><input type="email" value={profile.email} onChange={e => update('email', e.target.value)} className={fieldClass}/></Field>
      <Field label="Website"><input value={profile.website} onChange={e => update('website', e.target.value)} className={fieldClass}/></Field>
      <Field label="Tax ID (optional)"><input value={profile.taxId} onChange={e => update('taxId', e.target.value)} className={fieldClass}/></Field>
      <Field label="Default payment terms"><select value={profile.paymentTerms} onChange={e => update('paymentTerms', e.target.value)} className={fieldClass}><option>Due on receipt</option><option>Net 15</option><option>Net 30</option><option>Net 45</option><option>Net 60</option></select></Field>
      <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">Default invoice footer / payment instructions<textarea rows={3} value={profile.footer} onChange={e => update('footer', e.target.value)} className="w-full rounded-md border border-input bg-background p-3 text-sm"/></label>
      <div className="sm:col-span-2"><button disabled={!loaded} className="h-9 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">Save organization settings</button></div>
    </form>
    <InvoicePricingSettings />
    <p className="text-xs text-muted-foreground">Stored in this browser for now. Logo files are embedded as data; keep the image under 1 MB. Shared, multi-user storage will be added with the database migration.</p>
  </section>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block space-y-1"><span>{label}</span>{children}</label>; }
