'use client';

import { ClerkProvider } from '@clerk/react';

const APP_URL = 'https://boogeyman11588.github.io/drivercalc/';

export function ClerkClientProvider({
  children,
  publishableKey,
}: {
  children: React.ReactNode;
  publishableKey: string;
}) {
  return (
    <ClerkProvider
      publishableKey={publishableKey}
      afterSignOutUrl={APP_URL}
    >
      {children}
    </ClerkProvider>
  );
}
