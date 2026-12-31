'use client';

import { useState } from 'react';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { DataTable } from '@/components/DataTable';
import { DetailRows } from '@/components/DetailDialog';
import { PageHeader } from '@/components/PageHeader';
import { TextButton } from '@/components/TextButton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useAdminList } from '@/hooks/useAdmin';
import { t, translated } from '@/i18n';
import { formatDateTime, humanize } from '@/lib/format';
import { optionsOf, type AuditEntry } from '@/types';

const ACTIONS = translated({
  user_update: 'User changed',
  user_verify: 'Email marked as verified',
  user_delete: 'User suspended or deleted',
  company_verify: 'Company verification',
  company_delete: 'Company suspended or deleted',
  company_reactivate: 'Company suspension lifted',
  job_moderate: 'Job moderated',
  job_delete: 'Job deleted',
  report_review: 'Report reviewed',
}) as Record<string, string>;
const RESOURCES = translated({
  user: 'Users',
  company: 'Companies',
  job: 'Jobs',
  report: 'Reports',
});

const actionLabel = (entry: AuditEntry) => ACTIONS[entry.action_type] ?? humanize(entry.action_type);

/** Most changes are stored as [before, after]. */
function changeText(value: unknown): string {
  const text = (part: unknown) => {
    if (part === null || part === undefined || part === '') return t('nothing');
    return typeof part === 'object' ? JSON.stringify(part) : String(part);
  };
  return Array.isArray(value) && value.length === 2
    ? `${text(value[0])} → ${text(value[1])}`
    : text(value);
}

export default function AuditLogPage() {
  const [filters, setFilters] = useState({
    action_type: '',
    resource_type: '',
    start_date: '',
    end_date: '',
    page: 1,
  });
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const { start_date, end_date, ...rest } = filters;
  const query = useAdminList<AuditEntry>('audit-logs', {
    ...rest,
    // Whole days on this computer's clock, the end day included.
    start_date: start_date && new Date(`${start_date}T00:00:00`).toISOString(),
    end_date: end_date && new Date(`${end_date}T23:59:59.999`).toISOString(),
  });
  const change = (changes: Partial<typeof filters>) =>
    setFilters((current) => ({ ...current, page: 1, ...changes }));

  return (
    <div>
      <PageHeader title={t('Audit log')}>
        <ChoiceSelect
          aria-label={t('Action')}
          className="w-56"
          value={filters.action_type}
          onChange={(action_type) => change({ action_type })}
          options={optionsOf(ACTIONS)}
          emptyLabel={t('All actions')}
        />
        <ChoiceSelect
          aria-label={t('Records')}
          className="w-36"
          value={filters.resource_type}
          onChange={(resource_type) => change({ resource_type })}
          options={optionsOf(RESOURCES)}
          emptyLabel={t('All records')}
        />
        <label className="flex items-center gap-2 text-sm">
          {t('From')}
          <Input
            type="date"
            className="w-40"
            value={start_date}
            onChange={(event) => change({ start_date: event.target.value })}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          {t('To')}
          <Input
            type="date"
            className="w-40"
            value={end_date}
            onChange={(event) => change({ end_date: event.target.value })}
          />
        </label>
      </PageHeader>

      <DataTable
        query={query}
        emptyTitle={t('No entries match')}
        onPage={(page) => change({ page })}
        columns={[
          { header: t('Time'), cell: (entry) => formatDateTime(entry.created_at) },
          {
            header: t('Action'),
            cell: (entry) => (
              <TextButton onClick={() => setOpen(entry)}>{actionLabel(entry)}</TextButton>
            ),
          },
          { header: t('Administrator'), cell: (entry) => entry.admin_email ?? t('Deleted account') },
          { header: t('IP address'), cell: (entry) => entry.ip_address },
        ]}
      />

      {open && (
        <Dialog open onOpenChange={(next) => !next && setOpen(null)}>
          <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{actionLabel(open)}</DialogTitle>
              <DialogDescription>{formatDateTime(open.created_at)}</DialogDescription>
            </DialogHeader>
            <DetailRows
              rows={[
                [t('Administrator'), open.admin_email ?? t('Deleted account')],
                [t('Record'), `${humanize(open.resource_type)} ${open.resource_id ?? ''}`],
                ...Object.entries(open.changes ?? {}).map(([field, value]): [string, string] => [
                  humanize(field),
                  changeText(value),
                ]),
                [t('IP address'), open.ip_address],
                [t('Browser'), open.user_agent],
              ]}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
