'use client';

import { ClerkProvider } from '@clerk/nextjs';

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
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-in`}
      signInFallbackRedirectUrl={`${basePath}/`}
      signUpFallbackRedirectUrl={`${basePath}/`}
      afterSignOutUrl={`${basePath}/sign-in`}
    >
      {children}
    </ClerkProvider>
  );
}
