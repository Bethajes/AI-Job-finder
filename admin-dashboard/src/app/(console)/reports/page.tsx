'use client';

import { useState } from 'react';
import { ActionDialog, type PendingAction } from '@/components/ActionDialog';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { DataTable } from '@/components/DataTable';
import { JobDialog } from '@/components/JobDialog';
import { PageHeader } from '@/components/PageHeader';
import { RowMenu } from '@/components/RowMenu';
import { StatusPill } from '@/components/StatusPill';
import { TextButton } from '@/components/TextButton';
import { useAdminAction, useAdminList } from '@/hooks/useAdmin';
import { formatDate } from '@/lib/format';
import {
  REPORT_REASONS,
  REPORT_STATUS_LABELS,
  optionsOf,
  type JobReport,
  type ReportStatus,
} from '@/types';

const TONES = { open: 'waiting', resolved: 'good', dismissed: 'neutral' } as const;

export default function ReportsPage() {
  const [filters, setFilters] = useState({ status: 'open', page: 1 });
  const [openJobId, setOpenJobId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const query = useAdminList<JobReport>('job-reports', filters);
  const { mutateAsync } = useAdminAction();

  const review = (report: JobReport, status: ReportStatus, note?: string) =>
    mutateAsync({
      method: 'patch',
      path: `job-reports/${report.id}`,
      data: { status, admin_notes: note },
      done: status === 'resolved' ? 'Report resolved' : 'Report dismissed',
    });

  async function takeDown(report: JobReport, note?: string) {
    await mutateAsync({
      method: 'patch',
      path: `jobs/${report.job_id}/moderate`,
      data: { action: 'hide', admin_notes: note },
      done: 'Job taken down',
    });
    await review(report, 'resolved');
  }

  return (
    <div>
      <PageHeader title="Reported jobs">
        <ChoiceSelect
          aria-label="Status"
          className="w-40"
          value={filters.status}
          onChange={(status) => setFilters({ status, page: 1 })}
          options={optionsOf(REPORT_STATUS_LABELS)}
          emptyLabel="All reports"
        />
      </PageHeader>

      <DataTable
        query={query}
        emptyTitle={filters.status === 'open' ? 'No open reports' : 'No reports'}
        onPage={(page) => setFilters({ ...filters, page })}
        columns={[
          {
            header: 'Job',
            className: 'max-w-56',
            cell: (report) => (
              <>
                <TextButton onClick={() => setOpenJobId(report.job_id)}>
                  {report.job_title}
                </TextButton>
                <p className="truncate text-xs text-muted-foreground">
                  {report.company_name}
                  {report.job_is_hidden && ' · taken down'}
                </p>
              </>
            ),
          },
          {
            header: 'Reason',
            className: 'max-w-80 whitespace-normal',
            cell: (report) => (
              <>
                <p>{REPORT_REASONS[report.reason] ?? report.reason}</p>
                {report.details && (
                  <p className="break-words text-xs text-muted-foreground">{report.details}</p>
                )}
              </>
            ),
          },
          {
            header: 'Reported by',
            className: 'max-w-48 truncate',
            cell: (report) => report.reporter_email ?? 'Deleted account',
          },
          { header: 'Date', cell: (report) => formatDate(report.created_at) },
          {
            header: 'Status',
            cell: ({ status }) => (
              <StatusPill tone={TONES[status]}>{REPORT_STATUS_LABELS[status]}</StatusPill>
            ),
          },
          {
            header: 'Actions',
            hideHeader: true,
            cell: (report) => (
              <RowMenu
                label={`report about ${report.job_title}`}
                actions={[
                  { label: 'Read the job', onSelect: () => setOpenJobId(report.job_id) },
                  report.status === 'open' &&
                    !report.job_is_hidden && {
                      label: 'Take the job down',
                      destructive: true,
                      onSelect: () =>
                        setPending({
                          title: `Take down ${report.job_title}?`,
                          description:
                            'Job seekers no longer see it, and the employer is told why, but not who reported it.',
                          confirmLabel: 'Take down',
                          destructive: true,
                          note: { label: 'Reason, sent to the employer', required: true },
                          run: (note) => takeDown(report, note),
                        }),
                    },
                  report.status === 'open' && {
                    label: 'Mark as resolved',
                    onSelect: () =>
                      setPending({
                        title: 'Mark this report as resolved?',
                        description: 'Use this when the problem is dealt with.',
                        confirmLabel: 'Mark as resolved',
                        note: { label: 'Note for administrators' },
                        run: (note) => review(report, 'resolved', note),
                      }),
                  },
                  report.status === 'open' && {
                    label: 'Dismiss',
                    onSelect: () =>
                      setPending({
                        title: 'Dismiss this report?',
                        description: 'Use this when nothing is wrong with the job.',
                        confirmLabel: 'Dismiss',
                        note: { label: 'Note for administrators' },
                        run: (note) => review(report, 'dismissed', note),
                      }),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      {openJobId && <JobDialog id={openJobId} onClose={() => setOpenJobId(null)} />}
      <ActionDialog action={pending} onClose={() => setPending(null)} />
    </div>
  );
}
