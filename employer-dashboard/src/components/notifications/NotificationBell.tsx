'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNotifications } from '@/hooks/useNotifications';
import { t } from '@/i18n';

export function NotificationBell() {
  const { data } = useNotifications(1, 20);
  const unread = data?.unread ?? 0;
  return (
    <Button variant="ghost" size="icon" className="relative" asChild>
      <Link
        href="/notifications"
        aria-label={unread ? t('Notifications, {unread} unread', { unread }) : t('Notifications')}
      >
        <Bell />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-700 px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </Link>
    </Button>
  );
}
