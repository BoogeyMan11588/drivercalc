import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

const base = process.env.NEXT_BASE_PATH || '';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${base}/`,
    name: 'DriverCalc — Port Operations',
    short_name: 'DriverCalc',
    description: 'Fleet, staffing, and vehicle movement planning for port operations.',
    start_url: `${base}/`,
    scope: `${base}/`,
    display: 'standalone',
    background_color: '#0f172a',
    theme_color: '#1e3a5f',
    icons: [
      {
        src: `${base}/icon-192.png`,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `${base}/icon-512.png`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
