'use client';

import { useState } from 'react';
import { ActionDialog, type PendingAction } from '@/components/ActionDialog';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { DataTable } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { RowMenu } from '@/components/RowMenu';
import { StatusPill } from '@/components/StatusPill';
import { useAdminAction, useAdminList } from '@/hooks/useAdmin';
import { t } from '@/i18n';
import { formatDateTime } from '@/lib/format';
import {
  MESSAGE_REPORT_REASONS,
  REPORT_STATUS_LABELS,
  REPORT_TONES,
  optionsOf,
  type MessageReport,
  type ReportStatus,
} from '@/types';

/** One message each. The conversations around them stay private. */
export default function ReportedMessagesPage() {
  const [filters, setFilters] = useState({ status: 'open', page: 1 });
  const [pending, setPending] = useState<PendingAction | null>(null);
  const query = useAdminList<MessageReport>('message-reports', filters);
  const { mutateAsync } = useAdminAction();

  const review = (
    report: MessageReport,
    status: ReportStatus,
    note?: string,
    remove_message = false
  ) =>
    mutateAsync({
      method: 'patch',
      path: `message-reports/${report.id}`,
      data: { status, admin_notes: note, remove_message },
      done: remove_message
        ? t('Message removed')
        : status === 'resolved'
          ? t('Report resolved')
          : t('Report dismissed'),
    });
  const note = { label: t('Note for administrators') };

  return (
    <div>
      <PageHeader title={t('Reported messages')}>
        <ChoiceSelect
          aria-label={t('Status')}
          className="w-40"
          value={filters.status}
          onChange={(status) => setFilters({ status, page: 1 })}
          options={optionsOf(REPORT_STATUS_LABELS)}
          emptyLabel={t('All reports')}
        />
      </PageHeader>

      <DataTable
        query={query}
        emptyTitle={filters.status === 'open' ? t('No open reports') : t('No reports')}
        onPage={(page) => setFilters({ ...filters, page })}
        columns={[
          {
            header: t('Message'),
            className: 'min-w-60 max-w-80 whitespace-normal',
            cell: (report) => (
              <>
                <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{report.message}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(report.message_sent_at)}
                  {report.message_is_removed && ` · ${t('Removed')}`}
                </p>
              </>
            ),
          },
          {
            header: t('Written by'),
            className: 'max-w-52',
            cell: (report) => (
              <>
                <p className="truncate">{report.sender_email ?? t('Deleted account')}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {report.from_applicant ? t('Applicant') : report.company_name} · {report.job_title}
                </p>
              </>
            ),
          },
          {
            header: t('Reason'),
            className: 'min-w-36 max-w-56 whitespace-normal',
            cell: (report) => (
              <>
                <p>{MESSAGE_REPORT_REASONS[report.reason] ?? report.reason}</p>
                {report.details && (
                  <p className="break-words text-xs text-muted-foreground">{report.details}</p>
                )}
              </>
            ),
          },
          {
            header: t('Reported by'),
            className: 'max-w-44 truncate',
            cell: (report) => report.reporter_email ?? t('Deleted account'),
          },
          {
            header: t('Status'),
            cell: ({ status }) => (
              <StatusPill tone={REPORT_TONES[status]}>{REPORT_STATUS_LABELS[status]}</StatusPill>
            ),
          },
          {
            header: t('Actions'),
            hideHeader: true,
            cell: (report) =>
              report.status === 'open' && (
                <RowMenu
                  label={report.message.slice(0, 40)}
                  actions={[
                    {
                      label: t('Remove the message'),
                      destructive: true,
                      onSelect: () =>
                        setPending({
                          title: t('Remove this message?'),
                          description: t(
                            'Both sides see that it was removed, and can no longer read it. To stop the person from writing, suspend their account on the Users page.'
                          ),
                          confirmLabel: t('Remove the message'),
                          destructive: true,
                          note,
                          run: (text) => review(report, 'resolved', text, true),
                        }),
                    },
                    {
                      label: t('Mark as resolved'),
                      onSelect: () =>
                        setPending({
                          title: t('Mark this report as resolved?'),
                          description: t('Use this when the problem is dealt with.'),
                          confirmLabel: t('Mark as resolved'),
                          note,
                          run: (text) => review(report, 'resolved', text),
                        }),
                    },
                    {
                      label: t('Dismiss'),
                      onSelect: () =>
                        setPending({
                          title: t('Dismiss this report?'),
                          description: t('Use this when nothing is wrong with the message.'),
                          confirmLabel: t('Dismiss'),
                          note,
                          run: (text) => review(report, 'dismissed', text),
                        }),
                    },
                  ]}
                />
              ),
          },
        ]}
      />
      <ActionDialog action={pending} onClose={() => setPending(null)} />
    </div>
  );
}
