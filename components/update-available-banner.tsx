'use client'

import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'

const BUILD_VERSION = process.env.NEXT_PUBLIC_BUILD_VERSION ?? 'development'
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

type VersionResponse = { version?: string }

export function UpdateAvailableBanner() {
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  const checkForUpdate = useCallback(async () => {
    if (document.visibilityState !== 'visible') return

    try {
      const response = await fetch(`${BASE_PATH}/version.json`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      })
      if (!response.ok) return

      const latest = (await response.json()) as VersionResponse
      if (latest.version && latest.version !== BUILD_VERSION) {
        setUpdateAvailable(true)
      }
    } catch {
      // Update checks are best-effort; the current app remains usable offline.
    }
  }, [])

  useEffect(() => {
    void checkForUpdate()
    const interval = window.setInterval(() => void checkForUpdate(), 60_000)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void checkForUpdate()
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [checkForUpdate])

  if (!updateAvailable || dismissed) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm"
    >
      <div className="min-w-0">
        <p className="font-semibold text-foreground">DriverCalc update available</p>
        <p className="text-muted-foreground">Reload to use the latest version. Your browser-local data will remain in place.</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex min-h-9 items-center gap-2 rounded-md bg-primary px-3 py-2 font-medium text-primary-foreground hover:bg-primary/90"
        >
          <RefreshCw className="h-4 w-4" />
          Reload
        </button>
        <button
          type="button"
          aria-label="Dismiss update notification"
          onClick={() => setDismissed(true)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
