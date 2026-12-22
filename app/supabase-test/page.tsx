'use client';

import { useState } from 'react';
import { checkSupabaseConnection, type SupabaseConnectionCheck } from '@/lib/supabase/client';

export default function SupabaseTestPage() {
  const [result, setResult] = useState<SupabaseConnectionCheck | null>(null);
  const [checking, setChecking] = useState(false);

  async function runConnectionCheck() {
    setChecking(true);
    setResult(null);
    try {
      setResult(await checkSupabaseConnection());
    } finally {
      setChecking(false);
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground">
      <section className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-6 shadow-sm">
        <p className="text-sm font-medium text-muted-foreground">DriverCalc · Development</p>
        <h1 className="mt-2 text-2xl font-semibold">Supabase connection test</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Checks whether this browser can reach the Supabase Data API and read the facilities table.
          This test does not create or modify database records.
        </p>

        <button
          type="button"
          onClick={runConnectionCheck}
          disabled={checking}
          className="mt-6 inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {checking ? 'Checking connection…' : 'Test Supabase connection'}
        </button>

        {result && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-5 rounded-lg border p-4 text-sm ${
              result.ok
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-destructive/40 bg-destructive/10 text-destructive'
            }`}
          >
            <p className="font-semibold">{result.ok ? 'Connection successful' : 'Connection failed'}</p>
            <p className="mt-1 break-words">{result.message}</p>
          </div>
        )}

        <p className="mt-6 text-xs text-muted-foreground">
          Development utility only. Remove this page or restrict it before production deployment.
        </p>
      </section>
    </main>
  );
}
