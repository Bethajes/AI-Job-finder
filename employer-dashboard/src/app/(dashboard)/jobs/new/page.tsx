'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import toast from 'react-hot-toast';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { JobForm } from '@/components/jobs/JobForm';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useMyCompanies } from '@/hooks/useCompany';
import { useCreateJob, useJob, usePublishJob } from '@/hooks/useJobs';
import { t } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import type { JobFormOutput } from '@/lib/validations';

function NewJob() {
  const router = useRouter();
  const { data, isPending, error, refetch } = useMyCompanies();
  const copyId = useSearchParams().get('copy');
  const { data: copyOf, error: copyError, refetch: refetchCopy } = useJob(copyId);
  const createJob = useCreateJob();
  const publishJob = usePublishJob();

  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (copyError) return <ErrorState error={copyError} onRetry={() => void refetchCopy()} />;
  if (isPending || (copyId && !copyOf)) return <Skeleton className="mx-auto h-96 w-full max-w-3xl" />;

  const companies = data.filter((company) => company.is_active);
  if (!companies.length) {
    return (
      <EmptyState
        title={data.length ? t('Your company is suspended') : t('Add your company first')}
        description={
          data.length
            ? t('Contact JobFinder support to post jobs again.')
            : t('Job seekers want to know who is hiring, so every job belongs to a company.')
        }
        action={
          !data.length && (
            <Button asChild>
              <Link href="/profile">{t('Add your company')}</Link>
            </Button>
          )
        }
      />
    );
  }

  async function save(values: JobFormOutput, publish: boolean) {
    let job;
    try {
      job = await createJob.mutateAsync(values);
    } catch (saveError) {
      toast.error(getApiErrorMessage(saveError, t('Could not save the job')));
      return;
    }
    if (publish) {
      try {
        await publishJob.mutateAsync(job.id);
      } catch (publishError) {
        // The draft exists. Continue there, so that a new try does not add a second one.
        toast.error(t('Saved as a draft. {value}', { value: getApiErrorMessage(publishError) }));
        router.push(`/jobs/${job.id}/edit`);
        return;
      }
    }
    toast.success(publish ? t('Job published') : t('Draft saved'));
    router.push('/jobs');
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">{t('Post a job')}</h1>
      {copyOf && (
        <p className="text-sm text-muted-foreground">
          {t('This starts with everything from "{title}". The old job stays as it is.', {
            title: copyOf.title,
          })}
        </p>
      )}
      <JobForm
        key={copyId}
        copyOf={copyOf}
        companies={companies}
        actions={[
          { label: t('Publish'), onSubmit: (values) => save(values, true) },
          { label: t('Save as draft'), onSubmit: (values) => save(values, false) },
        ]}
      />
    </div>
  );
}

export default function NewJobPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-3xl" />}>
      <NewJob />
    </Suspense>
  );
}
