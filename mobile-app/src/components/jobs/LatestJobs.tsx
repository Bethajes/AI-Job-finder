import React from 'react';

import { useLatestJobs } from '../../hooks/useJobs';
import { t } from '../../i18n';
import { extractErrorMessage } from '../../utils/errors';
import { ErrorCard, SectionTitle, StateCard } from '../common';
import { JobCardSkeleton } from './JobCardSkeleton';
import { SearchJobCard } from './SearchJobCard';

export function LatestJobs({
  jobs,
  onSeeAll,
  onRetry,
}: {
  jobs: ReturnType<typeof useLatestJobs>;
  onSeeAll: () => void;
  onRetry: () => void;
}) {
  return (
    <>
      <SectionTitle action={t('See all')} onAction={onSeeAll}>
        {t('Latest jobs')}
      </SectionTitle>
      {jobs.data ? (
        jobs.data.items.length ? (
          jobs.data.items.map((job) => <SearchJobCard key={job.id} job={job} />)
        ) : (
          <StateCard
            icon="briefcase-outline"
            title={t('No jobs yet')}
            message={t('New jobs will show here as soon as employers publish them.')}
          />
        )
      ) : jobs.isError ? (
        <ErrorCard message={extractErrorMessage(jobs.error)} onRetry={onRetry} />
      ) : (
        [1, 2, 3].map((key) => <JobCardSkeleton key={key} />)
      )}
    </>
  );
}
