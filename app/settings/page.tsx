import Link from 'next/link';
import SettingsPanel from '@/components/settings-panel';

export default function SettingsPage() {
  return (
    <>
      <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <span aria-hidden="true">←</span>
          Back to Operations
        </Link>
      </div>
      <SettingsPanel />
    </>
  );
}
