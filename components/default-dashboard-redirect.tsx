'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

const PREFERENCES_KEY = 'drivercalc-user-preferences';

export function DefaultDashboardRedirect() {
  const router = useRouter();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PREFERENCES_KEY);
      if (!saved) return;
      const preferences = JSON.parse(saved) as { defaultView?: string };
      if (preferences.defaultView === 'fleet') router.replace('/fleet');
    } catch {
      // Ignore malformed preferences and keep the operations overview as default.
    }
  }, [router]);

  return null;
}
