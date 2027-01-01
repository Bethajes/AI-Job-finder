'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { ApplicantTable } from '@/components/applicants/ApplicantTable';
import { ExportButton } from '@/components/applicants/ExportButton';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Pagination } from '@/components/Pagination';
import { SearchInput } from '@/components/SearchInput';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useApplications, type ApplicationFilters } from '@/hooks/useApplications';
import { useReferenceData } from '@/hooks/useCompany';
import { useOwnJobs } from '@/hooks/useJobs';
import { t, translate } from '@/i18n';
import { APPLICATION_STATUSES, APPLICATION_STATUS_LABELS } from '@/types';

const EXPERIENCE_CHOICES = ['1', '2', '5', '10'];
const FILTERS = ['q', 'status', 'job', 'city', 'years'];

/** The filters live in the address, so going back from an applicant keeps them. */
function Applicants() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const status = params.get('status') ?? '';
  const job = params.get('job') ?? '';
  const search = params.get('q') ?? '';
  const city = params.get('city') ?? '';
  const years = params.get('years') ?? '';
  const sort = params.get('sort') === 'skills' ? 'skills' : '';
  const page = Number(params.get('page')) || 1;
  const filtered = FILTERS.some((name) => params.get(name));
  // A new key makes a new, empty search field. The address changes a moment later.
  const [cleared, setCleared] = useState(0);

  function update(changes: Record<string, string>) {
    // The search waits for a pause in typing, so `params` can be old by then.
    const next = new URLSearchParams(window.location.search);
    next.delete('page');
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.replace(`${pathname}?${next}`);
  }

  const { data: reference } = useReferenceData();
  const cities = [...new Set(reference?.regions.flatMap((region) => region.cities))].sort();
  const { data: jobs } = useOwnJobs({ limit: 100 });
  const filters: ApplicationFilters = {
    status: status || undefined,
    job_id: job || undefined,
    search: search || undefined,
    city: city || undefined,
    min_experience: years || undefined,
    sort_by: sort ? 'matching_skills' : 'applied_at',
  };
  const { data, error, refetch, isFetching } = useApplications({ ...filters, page, limit: 50 });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">
          {t('Applicants')}
          {data && (
            <span className="ml-2 text-base font-normal text-muted-foreground">{data.total}</span>
          )}
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          {!!data?.total && <ExportButton filters={filters} />}
          <ChoiceSelect
            aria-label={t('Order')}
            className="w-56"
            value={sort}
            onChange={(value) => update({ sort: value })}
            options={[{ value: 'skills', label: t('Most skills for the job') }]}
            emptyLabel={t('Newest first')}
          />
        </div>
      </div>
      <div className="mb-6 grid grid-cols-2 items-center gap-3 lg:grid-cols-6">
        <SearchInput
          key={cleared}
          label={t('Name, profession, skill or past work')}
          initial={cleared ? '' : search}
          className="col-span-2 w-full"
          onSearch={(text) => update({ q: text })}
        />
        <ChoiceSelect
          aria-label={t('Filter by status')}
          value={status}
          onChange={(value) => update({ status: value })}
          options={APPLICATION_STATUSES.map((value) => ({
            value,
            label: APPLICATION_STATUS_LABELS[value],
          }))}
          emptyLabel={t('All statuses')}
        />
        <ChoiceSelect
          aria-label={t('Filter by job')}
          value={job}
          onChange={(value) => update({ job: value })}
          options={(jobs?.items ?? []).map(({ id, title }) => ({ value: id, label: title }))}
          emptyLabel={t('All jobs')}
        />
        <ChoiceSelect
          aria-label={t('Filter by city')}
          value={city}
          onChange={(value) => update({ city: value })}
          options={cities.map((value) => ({ value, label: translate(value) }))}
          emptyLabel={t('All cities')}
        />
        <ChoiceSelect
          aria-label={t('Filter by experience')}
          value={years}
          onChange={(value) => update({ years: value })}
          options={EXPERIENCE_CHOICES.map((count) => ({
            value: count,
            label: t('{count}+ years', { count }),
          }))}
          emptyLabel={t('Any experience')}
        />
        {filtered && (
          <Button
            variant="ghost"
            className="justify-self-start"
            onClick={() => {
              setCleared((count) => count + 1);
              update(Object.fromEntries(FILTERS.map((name) => [name, ''])));
            }}
          >
            {t('Clear')}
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
          title={filtered ? t('No applicants match') : t('No applicants yet')}
          description={
            filtered
              ? t('Try fewer words or filters.')
              : t('Applications appear here as soon as someone applies to a published job.')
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
