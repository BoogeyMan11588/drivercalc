'use client';

import { useCallback, useEffect, useState } from 'react';

type ProbeResult = {
  status: 'checking' | 'success' | 'failed';
  latencyMs?: number;
  serverTime?: string | null;
  error?: string;
};

export default function NetworkTestPage() {
  const [probe, setProbe] = useState<ProbeResult>({ status: 'checking' });
  const [browserTime, setBrowserTime] = useState('');
  const [pageUrl, setPageUrl] = useState('');
  const [secure, setSecure] = useState(false);
  const [browser, setBrowser] = useState('');
  const [online, setOnline] = useState<boolean | null>(null);

  const runProbe = useCallback(async () => {
    setProbe({ status: 'checking' });
    setBrowserTime(new Date().toISOString());

    const started = performance.now();
    try {
      const response = await fetch('/healthz', { cache: 'no-store' });
      const latencyMs = Math.round(performance.now() - started);
      const body = await response.text();

      if (!response.ok || body.trim() !== 'ok') {
        throw new Error(`Health endpoint returned HTTP ${response.status}`);
      }

      setProbe({
        status: 'success',
        latencyMs,
        serverTime: response.headers.get('x-server-time'),
      });
    } catch (error) {
      setProbe({
        status: 'failed',
        error: error instanceof Error ? error.message : 'Unknown connection error',
      });
    }
  }, []);

  useEffect(() => {
    setPageUrl(window.location.href);
    setSecure(window.location.protocol === 'https:');
    setBrowser(navigator.userAgent);
    setOnline(navigator.onLine);
    void runProbe();
  }, [runProbe]);

  return (
    <main className="min-h-screen bg-background px-5 py-10 text-foreground">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-2">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-muted-foreground">DriverCalc infrastructure</p>
          <h1 className="text-3xl font-bold tracking-tight">Network access test</h1>
          <p className="text-muted-foreground">A temporary diagnostic page to verify browser access to the self-hosted test instance.</p>
        </header>

        <section className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold">HTTP health check</h2>
            <span className={probe.status === 'success' ? 'rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-medium text-emerald-700' : probe.status === 'failed' ? 'rounded-full bg-red-500/15 px-3 py-1 text-sm font-medium text-red-700' : 'rounded-full bg-muted px-3 py-1 text-sm'}>
              {probe.status === 'success' ? 'Reachable' : probe.status === 'failed' ? 'Failed' : 'Checking'}
            </span>
          </div>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <div><dt className="text-sm text-muted-foreground">Endpoint</dt><dd className="mt-1 font-mono text-sm">/healthz</dd></div>
            <div><dt className="text-sm text-muted-foreground">Response time</dt><dd className="mt-1 font-mono text-sm">{probe.latencyMs === undefined ? '—' : `${probe.latencyMs} ms`}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Server time</dt><dd className="mt-1 break-all font-mono text-sm">{probe.serverTime ?? '—'}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Browser time</dt><dd className="mt-1 break-all font-mono text-sm">{browserTime || '—'}</dd></div>
          </dl>
          {probe.error && <p role="alert" className="mt-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-700">{probe.error}</p>}
          <button type="button" onClick={() => void runProbe()} className="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Run test again</button>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-lg font-semibold">Browser connection</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><dt className="text-sm text-muted-foreground">Page URL</dt><dd className="mt-1 break-all font-mono text-sm">{pageUrl || 'Loading browser details…'}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Transport</dt><dd className="mt-1 text-sm">{pageUrl ? secure ? 'HTTPS' : 'HTTP — HTTPS not enabled' : '—'}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Browser</dt><dd className="mt-1 break-all text-sm">{browser || '—'}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Online indicator</dt><dd className="mt-1 text-sm">{online === null ? '—' : online ? 'Browser reports online' : 'Browser reports offline'}</dd></div>
          </dl>
        </section>

        <p className="text-xs text-muted-foreground">This page does not collect or transmit personal information. The health check only requests this server's /healthz endpoint.</p>
      </div>
    </main>
  );
}
