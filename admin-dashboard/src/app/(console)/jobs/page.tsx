'use client';

import { useState } from 'react';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { DataTable } from '@/components/DataTable';
import { JobActions } from '@/components/JobActions';
import { JobDialog } from '@/components/JobDialog';
import { PageHeader } from '@/components/PageHeader';
import { SearchInput } from '@/components/SearchInput';
import { StatusPill } from '@/components/StatusPill';
import { TextButton } from '@/components/TextButton';
import { useAdminList } from '@/hooks/useAdmin';
import { formatDate } from '@/lib/format';
import { JOB_STATUS_LABELS, optionsOf, type JobRow } from '@/types';

const TONES = { draft: 'waiting', published: 'good', closed: 'neutral', expired: 'neutral' } as const;

export default function JobsPage() {
  const [filters, setFilters] = useState({ search: '', status: '', show: '', page: 1 });
  const [openId, setOpenId] = useState<string | null>(null);
  const { show, ...rest } = filters;
  const query = useAdminList<JobRow>('jobs', {
    ...rest,
    flagged_only: show === 'flagged' || undefined,
    hidden_only: show === 'hidden' || undefined,
  });
  const change = (changes: Partial<typeof filters>) =>
    setFilters((current) => ({ ...current, page: 1, ...changes }));

  return (
    <div>
      <PageHeader title="Jobs">
        <SearchInput label="Search jobs" onSearch={(search) => change({ search })} />
        <ChoiceSelect
          aria-label="Status"
          className="w-40"
          value={filters.status}
          onChange={(status) => change({ status })}
          options={optionsOf(JOB_STATUS_LABELS)}
          emptyLabel="Any status"
        />
        <ChoiceSelect
          aria-label="Moderation"
          className="w-40"
          value={show}
          onChange={(next) => change({ show: next })}
          options={optionsOf({ flagged: 'In review', hidden: 'Taken down' })}
          emptyLabel="All jobs"
        />
      </PageHeader>

      <DataTable
        query={query}
        emptyTitle="No jobs match"
        onPage={(page) => change({ page })}
        columns={[
          {
            header: 'Job',
            className: 'max-w-64',
            cell: (job) => (
              <>
                <TextButton onClick={() => setOpenId(job.id)}>{job.title}</TextButton>
                <p className="truncate text-xs text-muted-foreground">
                  {[job.company.name, job.location].filter(Boolean).join(' · ')}
                </p>
              </>
            ),
          },
          {
            header: 'Status',
            cell: (job) => (
              <div className="flex flex-wrap gap-1">
                <StatusPill tone={TONES[job.status]}>{JOB_STATUS_LABELS[job.status]}</StatusPill>
                {job.is_flagged && <StatusPill tone="waiting">In review</StatusPill>}
                {job.is_hidden && <StatusPill tone="bad">Taken down</StatusPill>}
                {job.is_featured && <StatusPill tone="neutral">Featured</StatusPill>}
              </div>
            ),
          },
          {
            header: 'Views',
            className: 'text-right tabular-nums',
            cell: (job) => job.views_count,
          },
          {
            header: 'Applications',
            className: 'text-right tabular-nums',
            cell: (job) => job.applications_count,
          },
          { header: 'Published', cell: (job) => formatDate(job.posted_date) || 'Not yet' },
          {
            header: 'Actions',
            hideHeader: true,
            cell: (job) => <JobActions job={job} onDetails={() => setOpenId(job.id)} />,
          },
        ]}
      />
      {openId && <JobDialog id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
