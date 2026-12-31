'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ApplicantTable } from '@/components/applicants/ApplicantTable';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Pagination } from '@/components/Pagination';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useApplications } from '@/hooks/useApplications';
import { useOwnJobs } from '@/hooks/useJobs';
import { APPLICATION_STATUSES, APPLICATION_STATUS_LABELS } from '@/types';

/** The filters live in the address, so going back from an applicant keeps them. */
function Applicants() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const status = params.get('status') ?? '';
  const job = params.get('job') ?? '';
  const page = Number(params.get('page')) || 1;

  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.replace(`${pathname}?${next}`);
  }

  const { data: jobs } = useOwnJobs({ limit: 100 });
  const { data, error, refetch, isFetching } = useApplications({
    status: status || undefined,
    job_id: job || undefined,
    page,
  });

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-bold">
          Applicants
          {data && (
            <span className="ml-2 text-base font-normal text-muted-foreground">{data.total}</span>
          )}
        </h1>
        <ChoiceSelect
          aria-label="Filter by status"
          className="w-44"
          value={status}
          onChange={(value) => update({ status: value })}
          options={APPLICATION_STATUSES.map((value) => ({
            value,
            label: APPLICATION_STATUS_LABELS[value],
          }))}
          emptyLabel="All statuses"
        />
        <ChoiceSelect
          aria-label="Filter by job"
          className="w-56"
          value={job}
          onChange={(value) => update({ job: value })}
          options={(jobs?.items ?? []).map(({ id, title }) => ({ value: id, label: title }))}
          emptyLabel="All jobs"
        />
        {(status || job) && (
          <Button variant="ghost" onClick={() => router.replace(pathname)}>
            Clear
          </Button>
        )}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : data.items.length ? (
        <ApplicantTable applications={data.items} />
      ) : (
        <EmptyState
          title={status || job ? 'No applicants match' : 'No applicants yet'}
          description={
            status || job
              ? 'Try another status or job.'
              : 'Applications appear here as soon as someone applies to a published job.'
          }
        />
      )}
      <Pagination
        data={data}
        busy={isFetching}
        onPage={(next) => update({ page: String(next) })}
      />
    </div>
  );
}

export default function ApplicantsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Applicants />
    </Suspense>
  );
}
