'use client';

import { BreakdownCard } from '@/components/BreakdownCard';
import { ErrorState } from '@/components/ErrorState';
import { PageHeader } from '@/components/PageHeader';
import { StatTile } from '@/components/StatTile';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdminItem } from '@/hooks/useAdmin';
import { humanize } from '@/lib/format';
import {
  APPLICATION_STATUS_LABELS,
  type ActivityReport,
  type DashboardStats,
  type JobStats,
  type PerformanceReport,
} from '@/types';

export default function AnalyticsPage() {
  const activity = useAdminItem<ActivityReport>('reports/user-activity');
  const performance = useAdminItem<PerformanceReport>('reports/job-performance');
  const stats = useAdminItem<DashboardStats>('stats');
  const jobStats = useAdminItem<JobStats>('stats/jobs');

  const failed = [activity, performance, stats, jobStats].find(({ error }) => error);
  if (failed) return <ErrorState error={failed.error} onRetry={() => void failed.refetch()} />;
  if (!activity.data || !performance.data || !stats.data || !jobStats.data) {
    return <Skeleton className="h-96 w-full" />;
  }

  const daysToFill = performance.data.average_days_to_fill;
  const typeLabels = Object.fromEntries(
    Object.keys(performance.data.jobs_by_employment_type).map((type) => [type, humanize(type)])
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatTile label="Active today" value={activity.data.active_users_daily} />
        <StatTile label="Active this week" value={activity.data.active_users_weekly} />
        <StatTile label="Active this month" value={activity.data.active_users_monthly} />
        <StatTile label="Applications this week" value={activity.data.applications_last_7d} />
        <StatTile
          label="Applications per job"
          value={performance.data.average_applications_per_job.toFixed(1)}
        />
        <StatTile
          label="Days to fill a job"
          value={daysToFill == null ? 'No data' : daysToFill.toFixed(0)}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <BreakdownCard
          title="Applications by status"
          counts={stats.data.applications_by_status as Record<string, number>}
          labels={APPLICATION_STATUS_LABELS}
        />
        <BreakdownCard
          title="Jobs by type"
          counts={performance.data.jobs_by_employment_type}
          labels={typeLabels}
        />
        <BreakdownCard title="Jobs by industry" counts={performance.data.jobs_by_industry} />
        <BreakdownCard
          title="Jobs by category"
          counts={Object.fromEntries(
            jobStats.data.popular_categories.map(({ category, job_count }) => [category, job_count])
          )}
        />
        <RankedList
          title="Jobs with the most applications"
          rows={performance.data.top_jobs_by_applications.map((job) => ({
            id: job.job_id,
            name: job.title,
            detail: job.company_name,
            count: job.applications_count,
          }))}
        />
        <RankedList
          title="Most active users"
          rows={activity.data.most_active_users.map((user) => ({
            id: user.user_id,
            name: user.full_name,
            detail: user.email,
            count: user.activity_count,
          }))}
        />
      </div>
    </div>
  );
}

function RankedList({
  title,
  rows,
}: {
  title: string;
  rows: { id: string; name: string; detail?: string | null; count: number }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length ? (
          <ol className="divide-y text-sm">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{row.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{row.detail}</span>
                </span>
                <span className="tabular-nums">{row.count}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">Nothing to show yet.</p>
        )}
      </CardContent>
    </Card>
  );
}
