'use client';

import dynamic from 'next/dynamic';

const MapWorkspace = dynamic(
  () => import('@/components/map/map-workspace').then(module => module.MapWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[560px] items-center justify-center rounded-xl border border-border bg-muted/30 text-sm text-muted-foreground">
        Loading facility map…
      </div>
    ),
  },
);

export function MapWorkspaceLoader() {
  return <MapWorkspace />;
}
