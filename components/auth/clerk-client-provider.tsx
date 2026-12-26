'use client';

import { ClerkProvider } from '@clerk/react';

export function ClerkClientProvider({
  children,
  publishableKey,
  basePath,
}: {
  children: React.ReactNode;
  publishableKey: string;
  basePath: string;
}) {
  return (
    <ClerkProvider
      publishableKey={publishableKey}
      afterSignOutUrl={`${basePath}/sign-in`}
      signInFallbackRedirectUrl="/map"
      signUpFallbackRedirectUrl="/map"
    >
      {children}
    </ClerkProvider>
  );
}
