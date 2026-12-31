'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Pagination } from '@/components/Pagination';
import { SearchInput } from '@/components/SearchInput';
import { JobTable } from '@/components/jobs/JobTable';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useOwnJobs } from '@/hooks/useJobs';
import { t } from '@/i18n';
import { JOB_STATUSES, JOB_STATUS_LABELS } from '@/types';

export default function JobsPage() {
  const [filters, setFilters] = useState({ status: '', q: '', page: 1 });
  const { data, error, refetch, isFetching } = useOwnJobs({
    status: filters.status || undefined,
    q: filters.q || undefined,
    page: filters.page,
  });
  const filtered = Boolean(filters.status || filters.q);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-bold">{t('Jobs')}</h1>
        <SearchInput
          label={t('Search jobs')}
          onSearch={(q) => setFilters((current) => ({ ...current, q, page: 1 }))}
        />
        <ChoiceSelect
          aria-label={t('Filter by status')}
          className="w-40"
          value={filters.status}
          onChange={(status) => setFilters({ ...filters, status, page: 1 })}
          options={JOB_STATUSES.map((status) => ({
            value: status,
            label: JOB_STATUS_LABELS[status],
          }))}
          emptyLabel={t('All statuses')}
        />
        <Button asChild>
          <Link href="/jobs/new">
            <Plus /> {t('Post a job')}
          </Link>
        </Button>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : data.items.length ? (
        <JobTable jobs={data.items} />
      ) : (
        <EmptyState
          title={filtered ? t('No jobs match') : t('No jobs yet')}
          description={
            filtered ? t('Try another word or status.') : t('Post your first job to receive applications.')
          }
          action={
            !filtered && (
              <Button asChild>
                <Link href="/jobs/new">{t('Post a job')}</Link>
              </Button>
            )
          }
        />
      )}
      <Pagination
        data={data}
        busy={isFetching}
        onPage={(page) => setFilters({ ...filters, page })}
      />
    </div>
  );
}
