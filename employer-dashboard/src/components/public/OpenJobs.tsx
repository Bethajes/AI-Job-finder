'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { JobCard } from '@/components/public/JobCard';
import { PublicPage } from '@/components/public/PublicPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { t } from '@/i18n';
import { isFiltered, jobSearchPath, type JobSearch } from '@/lib/jobSearch';
import { EMPLOYMENT_TYPES, WORK_ARRANGEMENTS, type JobSearchPage } from '@/types';

/** All open jobs, for people without the app. The choices are in the address, so it can be shared. */
export function OpenJobs({ search, jobs }: { search: JobSearch; jobs: JobSearchPage }) {
  return (
    <PublicPage>
      <h1 className="text-2xl font-bold">{t('Open jobs')}</h1>
      <SearchForm key={jobSearchPath(search)} search={search} />

      {jobs.is_similar && jobs.total > 0 && (
        <p className="text-sm">
          {t('Nothing matches “{words}” exactly. These jobs are similar.', { words: search.q })}
        </p>
      )}
      {jobs.items.length > 0 ? (
        <section className="space-y-3">
          <p role="status" className="text-sm text-muted-foreground">
            {t('Open jobs: {count}', { count: jobs.total })}
          </p>
          <ul className="space-y-3">
            {jobs.items.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </ul>
        </section>
      ) : (
        <div role="status" className="space-y-1 rounded-xl border py-12 text-center">
          <p className="font-medium">{t('No jobs found')}</p>
          <p className="text-sm text-muted-foreground">{t('Try other words or fewer filters.')}</p>
        </div>
      )}
      <PageLinks search={search} jobs={jobs} />
    </PublicPage>
  );
}

function SearchForm({ search }: { search: JobSearch }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [values, setValues] = useState(search);

  function show(next: JobSearch) {
    setValues(next);
    startTransition(() => router.push(jobSearchPath(next)));
  }

  return (
    <form
      role="search"
      action="/job"
      aria-busy={isPending}
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        show({ ...values, q: values.q.trim(), location: values.location.trim() });
      }}
    >
      <Input
        type="search"
        name="q"
        maxLength={200}
        aria-label={t('Job or company')}
        placeholder={t('Job or company')}
        value={values.q}
        onChange={(event) => setValues({ ...values, q: event.target.value })}
      />
      <Input
        type="search"
        name="location"
        maxLength={200}
        aria-label={t('City or region')}
        placeholder={t('City or region')}
        value={values.location}
        onChange={(event) => setValues({ ...values, location: event.target.value })}
      />
      <ChoiceSelect
        aria-label={t('Employment type')}
        emptyLabel={t('Any employment type')}
        options={EMPLOYMENT_TYPES}
        value={values.employment_type}
        onChange={(employment_type) => show({ ...values, employment_type })}
      />
      <ChoiceSelect
        aria-label={t('Where the work happens')}
        emptyLabel={t('Remote or on-site')}
        options={WORK_ARRANGEMENTS}
        value={values.work_arrangement}
        onChange={(work_arrangement) => show({ ...values, work_arrangement })}
      />
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" className="flex-1" disabled={isPending}>
          {isPending ? t('Searching…') : t('Search')}
        </Button>
        {isFiltered(search) && (
          <Button asChild variant="outline">
            <Link href="/job">{t('Clear')}</Link>
          </Button>
        )}
      </div>
    </form>
  );
}

/** Links instead of buttons, so that search engines find every page. */
function PageLinks({ search, jobs }: { search: JobSearch; jobs: JobSearchPage }) {
  if (jobs.pages <= 1) return null;
  return (
    <nav aria-label={t('Pages')} className="flex items-center justify-between gap-3">
      {jobs.has_previous ? (
        <Button asChild variant="outline">
          <Link href={jobSearchPath(search, Math.min(jobs.page - 1, jobs.pages))}>{t('Previous')}</Link>
        </Button>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted-foreground">
        {t('Page {page} of {pages}', { page: jobs.page, pages: jobs.pages })}
      </span>
      {jobs.has_next ? (
        <Button asChild variant="outline">
          <Link href={jobSearchPath(search, jobs.page + 1)}>{t('Next')}</Link>
        </Button>
      ) : (
        <span />
      )}
    </nav>
  );
}
