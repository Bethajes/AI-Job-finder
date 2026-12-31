'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { ActionDialog, type PendingAction } from '@/components/ActionDialog';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { DataTable } from '@/components/DataTable';
import { DetailDialog } from '@/components/DetailDialog';
import { PageHeader } from '@/components/PageHeader';
import { RowMenu } from '@/components/RowMenu';
import { SearchInput } from '@/components/SearchInput';
import { StatusPill } from '@/components/StatusPill';
import { TextButton } from '@/components/TextButton';
import { useAdminAction, useAdminList } from '@/hooks/useAdmin';
import { t, translate } from '@/i18n';
import { formatDate, formatDateTime } from '@/lib/format';
import {
  VERIFICATION_LABELS,
  optionsOf,
  type CompanyDetail,
  type CompanyRow,
  type VerificationStatus,
} from '@/types';

const TONES = {
  unverified: 'neutral',
  pending: 'waiting',
  approved: 'good',
  rejected: 'bad',
} as const;

export default function CompaniesPage() {
  return (
    <Suspense>
      <Companies />
    </Suspense>
  );
}

function Companies() {
  const [filters, setFilters] = useState({
    search: '',
    verification_status: useSearchParams().get('status') ?? '',
    page: 1,
  });
  const [openId, setOpenId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const query = useAdminList<CompanyRow>('companies', filters);
  const { mutateAsync } = useAdminAction();
  const change = (changes: Partial<typeof filters>) =>
    setFilters((current) => ({ ...current, page: 1, ...changes }));

  const verify =
    (company: CompanyRow, status: VerificationStatus, done: string) => (note?: string) =>
      mutateAsync({
        method: 'patch',
        path: `companies/${company.id}/verify`,
        data: { status, admin_notes: note },
        done,
      });

  return (
    <div>
      <PageHeader title={t('Companies')}>
        <SearchInput label={t('Search companies')} onSearch={(search) => change({ search })} />
        <ChoiceSelect
          aria-label={t('Verification')}
          className="w-48"
          value={filters.verification_status}
          onChange={(verification_status) => change({ verification_status })}
          options={optionsOf(VERIFICATION_LABELS)}
          emptyLabel={t('Any verification')}
        />
      </PageHeader>

      <DataTable
        query={query}
        emptyTitle={t('No companies match')}
        onPage={(page) => change({ page })}
        columns={[
          {
            header: t('Company'),
            className: 'max-w-64',
            cell: (company) => (
              <>
                <TextButton onClick={() => setOpenId(company.id)}>{company.name}</TextButton>
                <p className="truncate text-xs text-muted-foreground">
                  {[company.industry, company.city].flatMap((name) => (name ? translate(name) : [])).join(' · ')}
                </p>
              </>
            ),
          },
          {
            header: t('Verification'),
            cell: ({ verification_status: status }) => (
              <StatusPill tone={TONES[status]}>{VERIFICATION_LABELS[status]}</StatusPill>
            ),
          },
          {
            header: t('Status'),
            cell: (company) =>
              company.is_active ? t('Active') : <StatusPill tone="bad">{t('Suspended')}</StatusPill>,
          },
          { header: t('Added'), cell: (company) => formatDate(company.created_at) },
          {
            header: t('Actions'),
            hideHeader: true,
            cell: (company) => (
              <RowMenu
                label={company.name}
                actions={[
                  { label: t('Details'), onSelect: () => setOpenId(company.id) },
                  company.verification_status !== 'approved' && {
                    label: t('Verify'),
                    onSelect: () =>
                      setPending({
                        title: t('Verify {name}?', { name: company.name }),
                        description:
                          t('Check the registration number and note under Details first. Job seekers then see the company as verified.'),
                        confirmLabel: t('Verify'),
                        note: { label: t('Note to the owner') },
                        run: verify(company, 'approved', t('Company verified')),
                      }),
                  },
                  company.verification_status !== 'rejected' && {
                    label:
                      company.verification_status === 'approved'
                        ? t('Withdraw verification')
                        : t('Reject verification'),
                    destructive: true,
                    onSelect: () =>
                      setPending({
                        title: t('Do not verify {name}?', { name: company.name }),
                        description: t('The owner is told why and can ask again.'),
                        confirmLabel: t('Do not verify'),
                        destructive: true,
                        note: { label: t('Reason, sent to the owner'), required: true },
                        run: verify(company, 'rejected', t('The owner was told')),
                      }),
                  },
                  company.is_active
                    ? {
                        label: t('Suspend'),
                        destructive: true,
                        onSelect: () =>
                          setPending({
                            title: t('Suspend {name}?', { name: company.name }),
                            description:
                              t('Its jobs disappear from the search and nobody can apply. You can lift this later.'),
                            confirmLabel: t('Suspend'),
                            destructive: true,
                            run: () =>
                              mutateAsync({
                                method: 'delete',
                                path: `companies/${company.id}`,
                                done: t('Company suspended'),
                              }),
                          }),
                      }
                    : {
                        label: t('Lift suspension'),
                        onSelect: () =>
                          setPending({
                            title: t('Lift the suspension of {name}?', { name: company.name }),
                            description: t('Its published jobs become visible again.'),
                            confirmLabel: t('Lift suspension'),
                            run: () =>
                              mutateAsync({
                                method: 'post',
                                path: `companies/${company.id}/reactivate`,
                                done: t('Suspension lifted'),
                              }),
                          }),
                      },
                ]}
              />
            ),
          },
        ]}
      />

      {openId && (
        <DetailDialog<CompanyDetail>
          path={`companies/${openId}`}
          title={(company) => company.name}
          description={t('Profile and verification request')}
          onClose={() => setOpenId(null)}
          rows={(company) => [
            [t('Owner'), `${company.owner.full_name}\n${company.owner.email}`],
            [t('Verification'), VERIFICATION_LABELS[company.verification_status]],
            [t('Registration no.'), company.registration_number],
            [t('Note from owner'), company.verification_note],
            [t('Requested'), formatDateTime(company.verification_submitted_at)],
            [t('Verified'), formatDateTime(company.verified_at)],
            [t('Last note to owner'), company.admin_notes],
            [t('Website'), company.website],
            [t('Industry'), company.industry && translate(company.industry)],
            [t('Employees'), company.company_size],
            [t('City'), company.city && translate(company.city)],
            [t('Address'), company.address],
            [t('About'), company.description],
            [t('Jobs'), company.job_count],
            [t('Applications'), company.total_applications],
          ]}
        />
      )}
      <ActionDialog action={pending} onClose={() => setPending(null)} />
    </div>
  );
}
