'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import {
  BarChart3,
  Briefcase,
  Building2,
  ClipboardList,
  FileText,
  Flag,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { t, type Text } from '@/i18n';
import { cn } from '@/lib/utils';

const NAV_ITEMS: { href: string; label: Text; icon: LucideIcon }[] = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/reports', label: 'Reported jobs', icon: Flag },
  { href: '/reported-messages', label: 'Reported messages', icon: MessageSquareWarning },
  { href: '/companies', label: 'Companies', icon: Building2 },
  { href: '/jobs', label: 'Jobs', icon: Briefcase },
  { href: '/users', label: 'Users', icon: Users },
  { href: '/applications', label: 'Applications', icon: FileText },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/audit-log', label: 'Audit log', icon: ClipboardList },
  { href: '/settings', label: 'Your account', icon: Settings },
];

export function ConsoleShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  // The API refuses everyone else. This only avoids an empty console.
  const allowed = user?.role === 'admin';

  useEffect(() => {
    if (!isLoading && !allowed) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [isLoading, allowed, router, pathname]);

  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col bg-slate-950 text-slate-100 md:w-60">
        <div className="flex h-14 items-center gap-2 px-4 md:h-16 md:px-6">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Briefcase className="size-4" aria-hidden />
          </span>
          <span className="font-semibold">{t('JobFinder admin')}</span>
        </div>
        <nav
          aria-label={t('Main')}
          className="flex gap-1 overflow-x-auto px-3 pb-2 md:flex-1 md:flex-col md:py-3"
        >
          {NAV_ITEMS.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                )}
              >
                <item.icon className="hidden size-4 md:block" aria-hidden />
                {t(item.label)}
              </Link>
            );
          })}
        </nav>
        <div className="hidden border-t border-slate-800 p-3 md:block">
          <p className="truncate px-3 text-xs text-slate-400">{user?.email}</p>
          <Button
            variant="ghost"
            className="w-full justify-start text-slate-300 hover:bg-slate-800 hover:text-white"
            onClick={() => void logout()}
          >
            <LogOut /> {t('Sign out')}
          </Button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto bg-slate-50 p-4 md:p-6">
        {allowed ? children : <Skeleton className="h-96 w-full" />}
      </main>
    </div>
  );
}
