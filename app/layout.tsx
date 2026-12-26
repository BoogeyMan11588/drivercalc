import type { Metadata, Viewport } from 'next';
import { DM_Sans, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import { ThemeProvider } from '@/components/theme-provider';
import { ClerkClientGate } from '@/components/auth/clerk-client-gate';
import { ClerkClientProvider } from '@/components/auth/clerk-client-provider';
import { AppNavigation } from '@/components/app-navigation';
import { Toaster } from 'sonner';
import { ChunkLoadErrorHandler } from '@/components/chunk-load-error-handler';
import './globals.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL ?? 'http://localhost:3000'),
  applicationName: 'DriverCalc',
  title: 'DriverCalc — Port Operations',
  description: 'Plan fleet resources, employee staffing, and vehicle movements for port operations.',
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
    apple: '/icon-192.png',
  },
  openGraph: {
    title: 'DriverCalc — Port Operations',
    description: 'Fleet, staffing, and vehicle movement planning for port operations.',
    images: [{ url: '/og-image.png', width: 1200, height: 630 }],
  },
  appleWebApp: {
    capable: true,
    title: 'DriverCalc',
  },
};

export const viewport: Viewport = {
  themeColor: '#1e3a5f',
};

const clerkPublishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${dmSans.variable} ${plusJakarta.variable} ${jetBrainsMono.variable}`}>
      <head>
        <script src="https://apps.abacus.ai/chatllm/appllm-lib.js" />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {clerkPublishableKey ? (
            <ClerkClientProvider publishableKey={clerkPublishableKey} basePath={process.env.NEXT_BASE_PATH ?? ''}>
              <ClerkClientGate>
                <AppNavigation>{children}</AppNavigation>
              </ClerkClientGate>
            </ClerkClientProvider>
          ) : (
            <main className="flex min-h-screen items-center justify-center bg-background p-6">
              <section className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 text-center shadow-lg">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">DC</div>
                <h1 className="font-display text-2xl font-bold">DriverCalc authentication setup</h1>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Clerk is not configured for this deployment yet. Add the NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY repository secret and redeploy to enable sign-in.</p>
              </section>
            </main>
          )}
          <Toaster richColors position="top-right" />
          <ChunkLoadErrorHandler />
        </ThemeProvider>
      </body>
    </html>
  );
}
