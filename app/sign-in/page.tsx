import { SignIn } from '@clerk/nextjs';
import { Suspense } from 'react';

export default function SignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <section className="w-full max-w-md">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground shadow-sm">
            DC
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight">DriverCalc</h1>
          <p className="mt-1 text-sm text-muted-foreground">Operations workspace</p>
        </div>
        <div className="flex justify-center rounded-2xl border border-border bg-card p-3 shadow-lg sm:p-5">
          <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading sign-in…</div>}>
            <SignIn
              routing="hash"
              forceRedirectUrl="/"
              signUpForceRedirectUrl="/"
              appearance={{ variables: { colorPrimary: '#00a88f' } }}
            />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
