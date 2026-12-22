'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import OperationsDashboard from '@/components/operations/operations-dashboard';
import WeatherOutlook from '@/components/weather-outlook';

const PREFERENCES_KEY = 'drivercalc-user-preferences';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PREFERENCES_KEY);
      if (!saved) return;
      const preferences = JSON.parse(saved) as { defaultView?: string };
      if (preferences.defaultView === 'fleet') router.replace('/fleet');
    } catch {
      // Ignore malformed local preferences and keep the operations overview as default.
    }
  }, [router]);

  return (
    <>
      <WeatherOutlook />
      <OperationsDashboard />
    </>
  );
}
