'use client';

import { useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Pagination } from '@/components/Pagination';
import { NotificationList } from '@/components/notifications/NotificationList';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useMarkRead, useNotifications } from '@/hooks/useNotifications';
import { t } from '@/i18n';

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const { data, error, refetch, isFetching } = useNotifications(page);
  const markRead = useMarkRead();

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('Notifications')}</h1>
        {!!data?.unread && (
          <Button
            variant="outline"
            onClick={() => markRead.mutate(undefined)}
            disabled={markRead.isPending}
          >
            {t('Mark all as read')}
          </Button>
        )}
      </div>
      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 w-full" />
      ) : data.items.length ? (
        <Card className="py-0">
          <CardContent className="p-0">
            <NotificationList items={data.items} />
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          title={t('Nothing yet')}
          description={t('New applicants and news about your company and jobs appear here.')}
        />
      )}
      <Pagination data={data} onPage={setPage} busy={isFetching} />
    </div>
  );
}
