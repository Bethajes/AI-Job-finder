'use client';

import Link from 'next/link';
import { StatusBadge } from '@/components/applicants/StatusBadge';
import { InvitationsBanner } from '@/components/company/InvitationsBanner';
import { ApplicationsChart } from '@/components/dashboard/ApplicationsChart';
import { InterviewsCard } from '@/components/dashboard/InterviewsCard';
import { PipelineCard } from '@/components/dashboard/PipelineCard';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useApplications, useRecruitmentStatistics } from '@/hooks/useApplications';
import { useAuth } from '@/hooks/useAuth';
import { useMyCompanies } from '@/hooks/useCompany';
import { t } from '@/i18n';

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: companies } = useMyCompanies();
  const { data: statistics, error, refetch } = useRecruitmentStatistics();
  const { data: recent } = useApplications({ limit: 5 });

  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!statistics || !companies || !recent) return <Skeleton className="h-96 w-full" />;

  if (!companies.length) {
    return (
      <div className="space-y-6">
        <InvitationsBanner />
        <EmptyState
          title={t('Welcome, {first_name}', { first_name: user?.first_name })}
          description={t('Start with your company. Then you can post jobs and receive applications.')}
          action={
            <Button asChild>
              <Link href="/profile">{t('Add your company')}</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const tiles = [
    { label: t('Published jobs'), value: statistics.jobs_by_status.published ?? 0, href: '/jobs' },
    {
      label: t('New applicants'),
      value: statistics.applications_by_status.applied ?? 0,
      href: '/applicants?status=applied',
    },
    { label: t('All applications'), value: statistics.total_applications, href: '/applicants' },
    { label: t('Job views'), value: statistics.total_views, href: '/jobs' },
  ];

  return (
    <div className="space-y-6">
      <InvitationsBanner />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('Dashboard')}</h1>
        <Button asChild>
          <Link href="/jobs/new">{t('Post a job')}</Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((tile) => (
          <Link key={tile.label} href={tile.href} className="rounded-xl">
            <Card className="h-full transition-shadow hover:shadow-md">
              <CardContent>
                <p className="text-sm text-muted-foreground">{tile.label}</p>
                <p className="mt-1 text-3xl font-semibold">{tile.value.toLocaleString('en')}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <InterviewsCard />

      <div className="grid gap-6 lg:grid-cols-2">
        <ApplicationsChart counts={statistics.applications_last_30_days} />
        <PipelineCard counts={statistics.applications_by_status} />

        <Card>
          <CardHeader>
            <CardTitle>{t('Latest applicants')}</CardTitle>
          </CardHeader>
          <CardContent>
            {recent.items.length ? (
              <ul className="divide-y">
                {recent.items.map(({ id, applicant, job, status }) => (
                  <li key={id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <Link
                        href={`/applicants/${id}`}
                        className="block truncate text-sm font-medium hover:underline"
                      >
                        {applicant.full_name}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">{job.title}</p>
                    </div>
                    <StatusBadge status={status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">{t('No applicants yet.')}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('Jobs with the most applicants')}</CardTitle>
          </CardHeader>
          <CardContent>
            {statistics.top_jobs.length ? (
              <ul className="divide-y">
                {statistics.top_jobs.map((job) => (
                  <li key={job.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <Link
                      href={`/applicants?job=${job.id}`}
                      className="min-w-0 truncate font-medium hover:underline"
                    >
                      {job.title}
                    </Link>
                    <span className="shrink-0 text-muted-foreground">{t('Applied {applications_count} · Viewed {views_count}', { applications_count: job.applications_count, views_count: job.views_count })}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">{t('No jobs yet.')}</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
