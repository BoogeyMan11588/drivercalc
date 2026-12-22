'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Circle, ClipboardCheck, Settings2, Truck, Users, ReceiptText, Route, ChevronDown, ChevronUp } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

type SetupTask = {
  id: string;
  title: string;
  description: string;
  href: string;
  icon: typeof Settings2;
  complete: boolean;
};

const KEYS = {
  organization: 'drivercalc-organization-profile',
  fleet: 'drivercalc-fleet-assets',
  staff: 'drivercalc-staff-roster',
  jobs: 'drivercalc-port-movement-jobs',
};

function readArray(key: string): unknown[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function readObject(key: string): Record<string, unknown> {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

export default function GettingStarted() {
  const [ready, setReady] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setReady(true);
    const refresh = () => setRefreshKey(value => value + 1);
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const tasks = useMemo<SetupTask[]>(() => {
    if (!ready) return [];
    const organization = readObject(KEYS.organization);
    const fleet = readArray(KEYS.fleet);
    const staff = readArray(KEYS.staff);
    const jobs = readArray(KEYS.jobs);
    const hasOrganization = Boolean(String(organization.name || '').trim());
    const hasPricing = (Array.isArray(organization.laborTiers) && organization.laborTiers.length > 0)
      || (Number(organization.vehicleUnitRate) > 0)
      || (Array.isArray(organization.pricingRules) && organization.pricingRules.length > 0);

    return [
      { id: 'organization', title: 'Set up your organization', description: 'Add your company details and operational profile.', href: '/settings', icon: Settings2, complete: hasOrganization },
      { id: 'fleet', title: 'Configure your fleet', description: 'Add vehicles, capacity, and availability.', href: '/fleet', icon: Truck, complete: fleet.length > 0 },
      { id: 'staff', title: 'Add your team', description: 'Create employee records and configure staffing roles.', href: '/fleet', icon: Users, complete: staff.length > 0 },
      { id: 'billing', title: 'Configure billing', description: 'Set labor rates, per-vehicle pricing, and customer rules.', href: '/settings', icon: ReceiptText, complete: hasPricing },
      { id: 'movement', title: 'Create your first movement', description: 'Put your fleet and staffing setup into operation.', href: '/calculator', icon: Route, complete: jobs.length > 0 },
    ];
  }, [ready, refreshKey]);

  if (!ready || tasks.length === 0) return null;

  const completed = tasks.filter(task => task.complete).length;
  const percent = Math.round((completed / tasks.length) * 100);
  const allComplete = completed === tasks.length;

  return (
    <section aria-labelledby="getting-started-title" className="mb-6 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><ClipboardCheck className="h-5 w-5" /></span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{allComplete ? 'Setup complete' : 'Getting started'}</p>
            <h2 id="getting-started-title" className="font-display text-lg font-bold tracking-tight">{allComplete ? 'Your workspace is ready' : 'Set up your operations'}</h2>
            <p className="text-sm text-muted-foreground">{allComplete ? 'You have completed the initial setup checklist.' : `${completed} of ${tasks.length} steps completed`}</p>
          </div>
        </div>
        <button type="button" onClick={() => setCollapsed(value => !value)} aria-expanded={!collapsed} className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">
          {collapsed ? 'Show checklist' : 'Collapse'}
          {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>
      {!collapsed && (
        <div className="space-y-4 p-5">
          <div className="flex items-center gap-3">
            <Progress value={percent} className="h-2 flex-1" />
            <span className="w-10 text-right text-xs font-semibold tabular-nums text-muted-foreground">{percent}%</span>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {tasks.map((task, index) => {
              const Icon = task.icon;
              return (
                <Link key={task.id} href={task.href} className="group flex min-w-0 items-start gap-3 rounded-lg border border-border p-3 transition-colors hover:border-primary/40 hover:bg-muted/40">
                  <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${task.complete ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    {task.complete ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      {task.title}
                      {task.complete && <span className="text-[10px] font-medium uppercase tracking-wide text-primary">Done</span>}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{task.description}</span>
                  </span>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">This checklist is based on data saved in this browser. You can complete steps in any order and return whenever you need.</p>
        </div>
      )}
    </section>
  );
}
