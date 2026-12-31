'use client';

import Link from 'next/link';
import { notificationHref, useMarkRead } from '@/hooks/useNotifications';
import { t } from '@/i18n';
import { formatDateTime } from '@/lib/dates';
import { cn } from '@/lib/utils';
import type { AppNotification } from '@/types';

export function NotificationList({
  items,
}: {
  items: AppNotification[];
}) {
  const markRead = useMarkRead();
  return (
    <ul className="divide-y">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={notificationHref(item)}
            onClick={() => {
              if (!item.read_at) markRead.mutate(item.id);
            }}
            className="flex gap-3 px-4 py-3 text-sm hover:bg-muted"
          >
            <span
              className={cn(
                'mt-1.5 size-2 shrink-0 rounded-full',
                item.read_at ? 'bg-transparent' : 'bg-primary'
              )}
            >
              {!item.read_at && <span className="sr-only">{t('Unread')}</span>}
            </span>
            <span className="min-w-0">
              <span className="block font-medium">{item.title}</span>
              <span className="block text-muted-foreground">{item.body}</span>
              <time dateTime={item.created_at} className="text-xs text-muted-foreground">
                {formatDateTime(item.created_at)}
              </time>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
