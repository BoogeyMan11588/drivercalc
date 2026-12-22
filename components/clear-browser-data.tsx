'use client';

import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const APP_STORAGE_PREFIX = 'drivercalc-';
const PREFERENCES_KEY = 'drivercalc-user-preferences';

export default function ClearBrowserDataButton({
  compact = false,
  className,
  onClick,
  ...buttonProps
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { compact?: boolean }) {
  function clearBrowserData() {
    const confirmed = window.confirm(
      'Are you sure you want to clear all DriverCalc operational data from this browser?\\n\\n' +
      'This permanently deletes locally saved movement jobs, staff, fleet assets, and weather location settings. ' +
      'Your appearance and dashboard preferences will be preserved. This action cannot be undone.'
    );

    if (!confirmed) return;

    let removed = 0;
    for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(APP_STORAGE_PREFIX) && key !== PREFERENCES_KEY) {
        window.localStorage.removeItem(key);
        removed += 1;
      }
    }

    toast.success('Cleared ' + removed + ' DriverCalc operational data item' + (removed === 1 ? '' : 's') + '.');
    window.setTimeout(() => window.location.reload(), 900);
  }

  return (
    <button
      type="button"
      {...buttonProps}
      onClick={event => {
        onClick?.(event);
        clearBrowserData();
      }}
      className={cn(
        compact
          ? 'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-destructive outline-none hover:bg-destructive/10'
          : 'inline-flex h-10 items-center gap-2 rounded-md border border-destructive/40 px-3 text-sm font-medium text-destructive hover:bg-destructive/10',
        className
      )}
    >
      <Trash2 className="h-4 w-4" />
      Clear browser data
    </button>
  );
}
