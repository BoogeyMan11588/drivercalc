'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import {
  Truck,
  CalendarDays,
  CarFront,
  ClipboardList,
  Clock3,
  FileText,
  LayoutDashboard,
  Map as MapIcon,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { AppShell } from '@/components/layouts/app-shell'
import { ThemeToggle } from '@/components/theme-toggle'
import { UpdateAvailableBanner } from '@/components/update-available-banner'
import { UserButton } from '@clerk/nextjs'

type IconType = LucideIcon
type NavItem = { label: string; href: string; icon: IconType }
type NavGroup = { label: string; items: NavItem[] }

const groups: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { label: 'Operations overview', href: '/', icon: LayoutDashboard },
      { label: 'Movement calculator', href: '/calculator', icon: CarFront },
      { label: 'Facility map', href: '/map', icon: MapIcon },
    ],
  },
  {
    label: 'Fleet & resources',
    items: [
      { label: 'Fleet & staffing', href: '/fleet', icon: Truck },
      { label: 'Resource assignments', href: '/assignments', icon: ClipboardList },
    ],
  },
  {
    label: 'Workforce',
    items: [
      { label: 'Daily scheduling', href: '/schedule', icon: CalendarDays },
      { label: 'Overtime planning', href: '/overtime', icon: Clock3 },
      { label: 'Role manager', href: '/roles', icon: Users },
    ],
  },
  {
    label: 'Finance',
    items: [{ label: 'Invoicing', href: '/invoices', icon: FileText }],
  },
  {
    label: 'Administration',
    items: [{ label: 'Settings', href: '/settings', icon: Settings }],
  },
]

const pageTitles = groups.flatMap(group =>
  group.items.map(item => ({ href: item.href, label: item.label, group: group.label }))
)

function NavigationSidebar({ collapsed }: { collapsed: boolean }) {
  const pathname = usePathname()

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Link href="/" className={`flex h-14 shrink-0 items-center gap-3 border-b border-border px-2 ${collapsed ? 'lg:justify-center' : ''}`}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">DC</span>
        <span className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
            <span className="block font-display text-base font-bold leading-tight">DriverCalc</span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Port operations</span>
        </span>
      </Link>

      <nav aria-label="Primary navigation" className="min-h-0 flex-1 space-y-5 overflow-y-auto py-5">
        {groups.map(group => (
          <section key={group.label} className="space-y-1">
            <h2 className={`px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground ${collapsed ? 'lg:hidden' : ''}`}>
              {group.label}
            </h2>
            {group.items.map(item => {
              const active = item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(item.href + '/')
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex min-h-10 items-center gap-3 rounded-lg text-sm font-medium transition-colors ${collapsed ? 'px-3 lg:justify-center lg:px-0' : 'px-3'} ${active ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
                >
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'}`} />
                  <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
                  {active && <span className={`ml-auto h-1.5 w-1.5 rounded-full bg-primary ${collapsed ? 'lg:hidden' : ''}`} />}
                </Link>
              )
            })}
          </section>
        ))}
      </nav>

      <div className={`shrink-0 border-t border-border pt-4 text-xs text-muted-foreground ${collapsed ? 'lg:text-center' : 'px-2'}`}>
        <div className={collapsed ? 'lg:hidden' : ''}>
          <p className="font-medium text-foreground">Workspace</p>
          <p className="mt-1">Browser-local data</p>
        </div>
        {collapsed && <span className="hidden lg:inline" title="Browser-local workspace">●</span>}
      </div>
    </div>
  )
}

export function AppNavigation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)

  // Keep infrastructure diagnostics clean and directly shareable.
  if (pathname.startsWith('/network-test') || pathname.startsWith('/sign-in')) return <>{children}</>

  const currentPage = pageTitles.find(page =>
    page.href === '/' ? pathname === '/' : pathname === page.href || pathname.startsWith(page.href + '/')
  )

  return (
    <AppShell
      sidebar={<NavigationSidebar collapsed={collapsed} />}
      sidebarCollapsed={collapsed}
      onToggleSidebar={() => setCollapsed(value => !value)}
      header={
        <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{currentPage?.label ?? 'DriverCalc'}</p>
            <p className="hidden text-xs text-muted-foreground sm:block">{currentPage?.group ?? 'Port operations workspace'}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground sm:inline-flex">PORT OPERATIONS</span>
            <ThemeToggle />
            <UserButton />
          </div>
        </div>
      }
    >
      <UpdateAvailableBanner />
      <div className="pb-16 lg:pb-0">{children}</div>
      <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-border bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] pt-2 shadow-lg backdrop-blur-md lg:hidden">
        {[
          { label: 'Overview', href: '/', icon: LayoutDashboard },
          { label: 'Fleet', href: '/fleet', icon: Truck },
          { label: 'Schedule', href: '/schedule', icon: CalendarDays },
          { label: 'Invoices', href: '/invoices', icon: FileText },
        ].map(item => {
          const active = item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(item.href + '/')
          const Icon = item.icon
          return <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-md text-[10px] font-medium transition-colors ${active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}>
            <Icon className="h-[18px] w-[18px]" />
            <span>{item.label}</span>
          </Link>
        })}
      </nav>
    </AppShell>
  )
}
