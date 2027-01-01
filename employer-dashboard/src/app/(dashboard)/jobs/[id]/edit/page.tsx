'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ErrorState } from '@/components/ErrorState';
import { JobForm } from '@/components/jobs/JobForm';
import { JobStatusBadge } from '@/components/jobs/JobStatusBadge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useJob, usePublishJob, useUpdateJob } from '@/hooks/useJobs';
import { t } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import type { JobFormOutput } from '@/lib/validations';

export default function EditJobPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: job, error, refetch } = useJob(id);
  const updateJob = useUpdateJob(id);
  const publishJob = usePublishJob();

  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!job) return <Skeleton className="mx-auto h-96 w-full max-w-3xl" />;

  const isPublished = job.status === 'published';

  async function save(values: JobFormOutput, publish: boolean) {
    try {
      await updateJob.mutateAsync(values);
      if (publish) await publishJob.mutateAsync(id);
      toast.success(publish ? t('Job published') : t('Changes saved'));
      router.push('/jobs');
    } catch (saveError) {
      toast.error(getApiErrorMessage(saveError, t('Could not save the job')));
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{t('Edit job')}</h1>
        <JobStatusBadge status={job.status} />
        <Button variant="outline" size="sm" className="ml-auto" asChild>
          <Link href={`/applicants?job=${job.id}`}>{t('Applicants ({applications_count})', { applications_count: job.applications_count })}</Link>
        </Button>
      </div>
      <JobForm
        key={job.updated_at}
        job={job}
        companies={[job.company]}
        actions={[
          { label: t('Save changes'), onSubmit: (values) => save(values, false) },
          ...(isPublished
            ? []
            : [
                {
                  label: job.status === 'draft' ? t('Save and publish') : t('Save and reopen'),
                  onSubmit: (values: JobFormOutput) => save(values, true),
                },
              ]),
        ]}
      />
    </div>
  );
}
