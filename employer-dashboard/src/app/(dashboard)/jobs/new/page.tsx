'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { JobForm } from '@/components/jobs/JobForm';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useMyCompanies } from '@/hooks/useCompany';
import { useCreateJob, usePublishJob } from '@/hooks/useJobs';
import { getApiErrorMessage } from '@/lib/api';
import type { JobFormOutput } from '@/lib/validations';

export default function NewJobPage() {
  const router = useRouter();
  const { data, isPending, error, refetch } = useMyCompanies();
  const createJob = useCreateJob();
  const publishJob = usePublishJob();

  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (isPending) return <Skeleton className="mx-auto h-96 w-full max-w-3xl" />;

  const companies = data.filter((company) => company.is_active);
  if (!companies.length) {
    return (
      <EmptyState
        title={data.length ? 'Your company is suspended' : 'Add your company first'}
        description={
          data.length
            ? 'Contact JobFinder support to post jobs again.'
            : 'Job seekers want to know who is hiring, so every job belongs to a company.'
        }
        action={
          !data.length && (
            <Button asChild>
              <Link href="/profile">Add your company</Link>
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
      toast.error(getApiErrorMessage(saveError, 'Could not save the job'));
      return;
    }
    if (publish) {
      try {
        await publishJob.mutateAsync(job.id);
      } catch (publishError) {
        // The draft exists. Continue there, so that a new try does not add a second one.
        toast.error(`Saved as a draft. ${getApiErrorMessage(publishError)}`);
        router.push(`/jobs/${job.id}/edit`);
        return;
      }
    }
    toast.success(publish ? 'Job published' : 'Draft saved');
    router.push('/jobs');
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">Post a job</h1>
      <JobForm
        companies={companies}
        actions={[
          { label: 'Publish', onSubmit: (values) => save(values, true) },
          { label: 'Save as draft', onSubmit: (values) => save(values, false) },
        ]}
      />
    </div>
  );
}
