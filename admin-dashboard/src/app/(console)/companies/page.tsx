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
      <PageHeader title="Companies">
        <SearchInput label="Search companies" onSearch={(search) => change({ search })} />
        <ChoiceSelect
          aria-label="Verification"
          className="w-48"
          value={filters.verification_status}
          onChange={(verification_status) => change({ verification_status })}
          options={optionsOf(VERIFICATION_LABELS)}
          emptyLabel="Any verification"
        />
      </PageHeader>

      <DataTable
        query={query}
        emptyTitle="No companies match"
        onPage={(page) => change({ page })}
        columns={[
          {
            header: 'Company',
            className: 'max-w-64',
            cell: (company) => (
              <>
                <TextButton onClick={() => setOpenId(company.id)}>{company.name}</TextButton>
                <p className="truncate text-xs text-muted-foreground">
                  {[company.industry, company.city].filter(Boolean).join(' · ')}
                </p>
              </>
            ),
          },
          {
            header: 'Verification',
            cell: ({ verification_status: status }) => (
              <StatusPill tone={TONES[status]}>{VERIFICATION_LABELS[status]}</StatusPill>
            ),
          },
          {
            header: 'Status',
            cell: (company) =>
              company.is_active ? 'Active' : <StatusPill tone="bad">Suspended</StatusPill>,
          },
          { header: 'Added', cell: (company) => formatDate(company.created_at) },
          {
            header: 'Actions',
            hideHeader: true,
            cell: (company) => (
              <RowMenu
                label={company.name}
                actions={[
                  { label: 'Details', onSelect: () => setOpenId(company.id) },
                  company.verification_status !== 'approved' && {
                    label: 'Verify',
                    onSelect: () =>
                      setPending({
                        title: `Verify ${company.name}?`,
                        description:
                          'Check the registration number and note under Details first. Job seekers then see the company as verified.',
                        confirmLabel: 'Verify',
                        note: { label: 'Note to the owner' },
                        run: verify(company, 'approved', 'Company verified'),
                      }),
                  },
                  company.verification_status !== 'rejected' && {
                    label:
                      company.verification_status === 'approved'
                        ? 'Withdraw verification'
                        : 'Reject verification',
                    destructive: true,
                    onSelect: () =>
                      setPending({
                        title: `Do not verify ${company.name}?`,
                        description: 'The owner is told why and can ask again.',
                        confirmLabel: 'Do not verify',
                        destructive: true,
                        note: { label: 'Reason, sent to the owner', required: true },
                        run: verify(company, 'rejected', 'The owner was told'),
                      }),
                  },
                  company.is_active
                    ? {
                        label: 'Suspend',
                        destructive: true,
                        onSelect: () =>
                          setPending({
                            title: `Suspend ${company.name}?`,
                            description:
                              'Its jobs disappear from the search and nobody can apply. You can lift this later.',
                            confirmLabel: 'Suspend',
                            destructive: true,
                            run: () =>
                              mutateAsync({
                                method: 'delete',
                                path: `companies/${company.id}`,
                                done: 'Company suspended',
                              }),
                          }),
                      }
                    : {
                        label: 'Lift suspension',
                        onSelect: () =>
                          setPending({
                            title: `Lift the suspension of ${company.name}?`,
                            description: 'Its published jobs become visible again.',
                            confirmLabel: 'Lift suspension',
                            run: () =>
                              mutateAsync({
                                method: 'post',
                                path: `companies/${company.id}/reactivate`,
                                done: 'Suspension lifted',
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
          description="Profile and verification request"
          onClose={() => setOpenId(null)}
          rows={(company) => [
            ['Owner', `${company.owner.full_name}\n${company.owner.email}`],
            ['Verification', VERIFICATION_LABELS[company.verification_status]],
            ['Registration no.', company.registration_number],
            ['Note from owner', company.verification_note],
            ['Requested', formatDateTime(company.verification_submitted_at)],
            ['Verified', formatDateTime(company.verified_at)],
            ['Last note to owner', company.admin_notes],
            ['Website', company.website],
            ['Industry', company.industry],
            ['Employees', company.company_size],
            ['City', company.city],
            ['Address', company.address],
            ['About', company.description],
            ['Jobs', company.job_count],
            ['Applications', company.total_applications],
          ]}
        />
      )}
      <ActionDialog action={pending} onClose={() => setPending(null)} />
    </div>
  );
}
