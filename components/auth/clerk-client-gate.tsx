'use client';

import { SignIn, useAuth } from '@clerk/react';
import { Suspense } from 'react';
import { usePathname } from 'next/navigation';

export function ClerkClientGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isLoaded, isSignedIn } = useAuth();

  // These routes must remain reachable without an authenticated session.
  if (pathname.startsWith('/network-test') || pathname.startsWith('/sign-in')) {
    return <>{children}</>;
  }

  if (!isLoaded) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="text-sm text-muted-foreground" role="status">Loading your workspace…</div>
      </main>
    );
  }

  if (!isSignedIn) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
        <section className="w-full max-w-md">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground shadow-sm">
              DC
            </div>
            <p className="font-display text-2xl font-bold tracking-tight">DriverCalc</p>
            <p className="mt-1 text-sm text-muted-foreground">Operations workspace</p>
          </div>
          <div className="flex justify-center rounded-2xl border border-border bg-card p-3 shadow-lg sm:p-5">
            <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading sign-in…</div>}>
              <SignIn
                routing="hash"
                forceRedirectUrl="/map"
                fallbackRedirectUrl="/map"
                appearance={{ variables: { colorPrimary: '#00a88f' } }}
              />
            </Suspense>
          </div>
          <p className="mt-5 text-center text-xs text-muted-foreground">
            GitHub Pages uses a client-side access gate. The self-hosted server also enforces authentication before protected routes are served.
          </p>
        </section>
      </main>
    );
  }

  return <>{children}</>;
}
