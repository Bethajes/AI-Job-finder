'use client';

import { useState } from 'react';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { DataTable } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { SearchInput } from '@/components/SearchInput';
import { useAdminList } from '@/hooks/useAdmin';
import { t } from '@/i18n';
import { formatDate } from '@/lib/format';
import { APPLICATION_STATUS_LABELS, optionsOf, type ApplicationRow } from '@/types';

export default function ApplicationsPage() {
  const [filters, setFilters] = useState({ search: '', status: '', page: 1 });
  const query = useAdminList<ApplicationRow>('applications', filters);
  const change = (changes: Partial<typeof filters>) =>
    setFilters((current) => ({ ...current, page: 1, ...changes }));

  return (
    <div>
      <PageHeader title={t('Applications')}>
        <SearchInput label={t('Search job or company')} onSearch={(search) => change({ search })} />
        <ChoiceSelect
          aria-label={t('Status')}
          className="w-40"
          value={filters.status}
          onChange={(status) => change({ status })}
          options={optionsOf(APPLICATION_STATUS_LABELS)}
          emptyLabel={t('Any status')}
        />
      </PageHeader>
      <p className="mb-4 text-sm text-muted-foreground">
        {t('CVs, cover letters and notes are only for the applicant and the employer.')}
      </p>
      <DataTable
        query={query}
        emptyTitle={t('No applications match')}
        onPage={(page) => change({ page })}
        columns={[
          { header: t('Applicant'), cell: (row) => row.applicant_name },
          {
            header: t('Job'),
            className: 'max-w-72',
            cell: (row) => (
              <>
                <p className="truncate font-medium">{row.job_title}</p>
                <p className="truncate text-xs text-muted-foreground">{row.company_name}</p>
              </>
            ),
          },
          { header: t('Status'), cell: (row) => APPLICATION_STATUS_LABELS[row.status] },
          { header: t('Applied'), cell: (row) => formatDate(row.applied_at) },
          { header: t('Last change'), cell: (row) => formatDate(row.updated_at) },
        ]}
      />
    </div>
  );
}
