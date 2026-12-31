'use client';

import { DailyChart } from '@/components/DailyChart';
import { ErrorState } from '@/components/ErrorState';
import { PageHeader } from '@/components/PageHeader';
import { StatTile } from '@/components/StatTile';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdminItem } from '@/hooks/useAdmin';
import { formatDateTime } from '@/lib/format';
import type { DashboardStats, JobStats, UserStats } from '@/types';

export default function OverviewPage() {
  const { data: stats, error, refetch } = useAdminItem<DashboardStats>('stats');
  const { data: users } = useAdminItem<UserStats>('stats/users');
  const { data: jobs } = useAdminItem<JobStats>('stats/jobs');

  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!stats) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Overview">
        <p className="text-sm text-muted-foreground">Counted {formatDateTime(stats.generated_at)}</p>
      </PageHeader>

      <section aria-labelledby="attention" className="space-y-3">
        <h2 id="attention" className="font-semibold">
          Needs attention
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile label="Open reports" value={stats.open_reports} href="/reports" />
          <StatTile
            label="Companies to verify"
            value={stats.companies_by_verification.pending ?? 0}
            href="/companies?status=pending"
          />
        </div>
      </section>

      <section aria-labelledby="platform" className="space-y-3">
        <h2 id="platform" className="font-semibold">
          Platform
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile
            label="Users"
            value={stats.total_users}
            detail={`${stats.new_users_7d} new this week`}
            href="/users"
          />
          <StatTile
            label="Active users"
            value={stats.active_users_7d}
            detail="Signed in within 7 days"
          />
          <StatTile
            label="Published jobs"
            value={stats.jobs_by_status.published ?? 0}
            detail={`${stats.new_jobs_7d} new this week`}
            href="/jobs"
          />
          <StatTile label="Applications" value={stats.total_applications} href="/applications" />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <DailyChart title="New users per day" unit="new users" counts={users?.growth_daily} />
        <DailyChart title="New jobs per day" unit="new jobs" counts={jobs?.posting_trend_daily} />
      </div>
    </div>
  );
}
