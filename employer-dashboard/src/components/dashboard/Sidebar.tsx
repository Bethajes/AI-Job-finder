'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase } from 'lucide-react';
import { NAV_ITEMS } from '@/components/dashboard/navigation';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r bg-background md:flex">
      <Link href="/dashboard" className="flex h-16 items-center gap-2 border-b px-6">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Briefcase className="size-4" aria-hidden />
        </span>
        <span className="font-semibold">JobFinder</span>
      </Link>
      <nav aria-label={t('Main')} className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(pathname, item.href) ? 'page' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              isActive(pathname, item.href)
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <item.icon className="size-4" aria-hidden />
            {t(item.label)}
          </Link>
        ))}
      </nav>
    </aside>
  );
}

/** The same pages as a bar at the bottom of small screens. */
export function BottomBar() {
  const pathname = usePathname();
  return (
    <nav aria-label={t('Main')} className="grid grid-cols-5 border-t bg-background md:hidden">
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(pathname, item.href) ? 'page' : undefined}
          className={cn(
            'flex flex-col items-center gap-1 py-2 text-[11px]',
            isActive(pathname, item.href) ? 'font-semibold text-primary' : 'text-muted-foreground'
          )}
        >
          <item.icon className="size-5" aria-hidden />
          {t(item.label)}
        </Link>
      ))}
    </nav>
  );
}
