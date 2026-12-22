'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import OrganizationSettings from '@/components/organization-settings';
import ClearBrowserDataButton from '@/components/clear-browser-data';

type Preferences = { accent: string; density: 'comfortable' | 'compact'; defaultView: 'operations' | 'fleet' };
const PREFS_KEY = 'drivercalc-user-preferences';
const WEATHER_KEY = 'drivercalc-weather-location';
const ACCENTS: Record<string, string> = { teal: '169 100% 40%', blue: '213 75% 45%', amber: '38 92% 50%', violet: '263 70% 58%' };
const DEFAULTS: Preferences = { accent: 'teal', density: 'comfortable', defaultView: 'operations' };

function applyPreferences(value: Preferences) {
  const root = document.documentElement;
  const accent = ACCENTS[value.accent] ?? ACCENTS.teal;
  root.style.setProperty('--primary', accent);
  root.style.setProperty('--ring', accent);
  root.dataset.density = value.density;
}

export default function SettingsPanel() {
  const { theme, setTheme } = useTheme();
  const [preferences, setPreferences] = useState<Preferences>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [storageBytes, setStorageBytes] = useState(0);
  const [storageItems, setStorageItems] = useState(0);
  const [weatherConfigured, setWeatherConfigured] = useState(false);
  const [weatherLocationLabel, setWeatherLocationLabel] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PREFS_KEY);
      if (saved) setPreferences({ ...DEFAULTS, ...JSON.parse(saved) });
    } catch { /* Use defaults if saved preferences are malformed. */ }
    setLoaded(true);
    refreshStorageUsage();
    const savedWeather = localStorage.getItem(WEATHER_KEY);
    setWeatherConfigured(Boolean(savedWeather));
    try { setWeatherLocationLabel(savedWeather ? (JSON.parse(savedWeather) as { label?: string }).label ?? 'Configured' : ''); } catch { setWeatherLocationLabel(savedWeather ? 'Configured' : ''); }
    const handleStorageChange = () => refreshStorageUsage();
    window.addEventListener('focus', handleStorageChange);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('focus', handleStorageChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [refreshStorageUsage]);

  useEffect(() => {
    if (!loaded) return;
    applyPreferences(preferences);
    localStorage.setItem(PREFS_KEY, JSON.stringify(preferences));
  }, [preferences, loaded]);

  const refreshStorageUsage = useCallback(() => {
    let bytes = 0;
    let items = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith('drivercalc-')) {
        bytes += (key.length + (localStorage.getItem(key)?.length ?? 0)) * 2;
        items += 1;
      }
    }
    setStorageBytes(bytes);
    setStorageItems(items);
  }, []);

  const storageLabel = useMemo(() => storageBytes < 1024 * 1024
    ? `${(storageBytes / 1024).toFixed(1)} KB`
    : `${(storageBytes / (1024 * 1024)).toFixed(2)} MB`, [storageBytes]);

  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setPreferences(current => ({ ...current, [key]: value }));
  }

  function exportData() {
    const data: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith('drivercalc-') && key !== PREFS_KEY) {
        const value = localStorage.getItem(key);
        if (value !== null) data[key] = value;
      }
    }
    const blob = new Blob([JSON.stringify({ format: 'drivercalc-backup', version: 1, exportedAt: new Date().toISOString(), data }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `drivercalc-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Operational data exported.');
  }

  function importData(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const backup = JSON.parse(String(reader.result)) as { format?: string; data?: Record<string, unknown> };
        if (backup.format !== 'drivercalc-backup' || !backup.data || typeof backup.data !== 'object' || Array.isArray(backup.data)) throw new Error('This is not a valid DriverCalc backup.');
        const entries = Object.entries(backup.data).filter(([key, value]) => key.startsWith('drivercalc-') && key !== PREFS_KEY && typeof value === 'string');
        if (!entries.length) throw new Error('No operational records were found in this backup.');
        if (!window.confirm(`Import ${entries.length} operational data items? Matching browser records will be replaced.`)) return;
        entries.forEach(([key, value]) => localStorage.setItem(key, value as string));
        toast.success(`Imported ${entries.length} operational data items. Reloading…`);
        window.location.reload();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Unable to import this backup.');
      } finally { event.target.value = ''; }
    };
    reader.readAsText(file);
  }

  function clearWeatherLocation() {
    if (!window.confirm('Remove the saved weather location from this browser?')) return;
    localStorage.removeItem(WEATHER_KEY);
    setWeatherConfigured(false);
    setWeatherLocationLabel('');
    refreshStorageUsage();
    toast.success('Saved weather location removed. Reload to choose another location.');
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <header><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Configuration</p><h1 className="mt-1 font-display text-3xl font-bold">Settings</h1><p className="mt-2 text-sm text-muted-foreground">Manage the appearance and browser-local data used by DriverCalc.</p></header>
      <section className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
        <div><h2 className="font-semibold">Appearance</h2><p className="text-sm text-muted-foreground">Theme and dashboard presentation.</p></div>
        <Field label="Color theme"><select value={theme ?? 'system'} onChange={event => setTheme(event.target.value)} className={fieldClass}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></Field>
        <Field label="Accent color"><select value={preferences.accent} onChange={event => update('accent', event.target.value)} className={fieldClass}><option value="teal">Teal</option><option value="blue">Blue</option><option value="amber">Amber</option><option value="violet">Violet</option></select></Field>
        <Field label="Dashboard density"><select value={preferences.density} onChange={event => update('density', event.target.value as Preferences['density'])} className={fieldClass}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></Field>
      </section>
      <section className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
        <div><h2 className="font-semibold">Operations</h2><p className="text-sm text-muted-foreground">Choose a preferred starting area.</p></div>
        <Field label="Default dashboard"><select value={preferences.defaultView} onChange={event => update('defaultView', event.target.value as Preferences['defaultView'])} className={fieldClass}><option value="operations">Operations overview</option><option value="fleet">Fleet & staffing</option></select></Field>
        <p className="text-xs text-muted-foreground">When you open DriverCalc at its root address, it will take you to this selected dashboard.</p>
      </section>
      <OrganizationSettings />
      <section className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
        <div><h2 className="font-semibold">Weather</h2><p className="text-sm text-muted-foreground">Manage the saved weather location.</p></div>
        <p className="text-sm text-muted-foreground">Saved location: {weatherConfigured ? weatherLocationLabel || 'Configured' : 'Not configured'}</p>
        <button type="button" onClick={clearWeatherLocation} className="h-9 rounded-md border border-input px-3 text-sm hover:bg-muted">Reset saved weather location</button>
      </section>
      <section className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
        <div><h2 className="font-semibold">Data & storage</h2><p className="text-sm text-muted-foreground">Operational records are stored in this browser. Preferences are stored separately.</p></div>
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm">Approximate DriverCalc storage: <strong>{storageLabel}</strong> <span className="text-muted-foreground">· {storageItems} stored items</span></p><button type="button" onClick={refreshStorageUsage} className="text-xs font-medium text-primary underline-offset-4 hover:underline">Refresh estimate</button></div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={exportData} className="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground">Export operational data</button><label className="inline-flex h-9 cursor-pointer items-center rounded-md border border-input px-3 text-sm hover:bg-muted">Import backup<input type="file" accept="application/json,.json" onChange={importData} className="sr-only" /></label></div>
        <div className="space-y-2 border-t border-border pt-4">
          <div><h3 className="text-sm font-medium">Clear browser data</h3><p className="text-xs text-muted-foreground">Remove locally stored operational records from this browser. Appearance and dashboard preferences are preserved.</p></div>
          <ClearBrowserDataButton />
        </div>
        <p className="text-xs text-muted-foreground">Backups include DriverCalc operational keys only. Import replaces matching records and preserves unrelated records. Keep backup files secure.</p>
      </section>
      <section className="rounded-xl border border-border bg-card p-5 shadow-sm"><h2 className="font-semibold">About DriverCalc</h2><p className="mt-2 text-sm text-muted-foreground">Port Operations · Browser-local prototype</p><a className="mt-2 inline-block text-sm text-primary underline underline-offset-4" href="https://github.com/BoogeyMan11588/drivercalc" target="_blank" rel="noreferrer">Source repository</a></section>
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block max-w-md space-y-1.5"><span className="text-xs font-medium text-muted-foreground">{label}</span>{children}</label>;
}
const fieldClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring';
