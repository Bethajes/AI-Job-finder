'use client';

import { useState } from 'react';
import { ActionDialog, type PendingAction } from '@/components/ActionDialog';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { DataTable } from '@/components/DataTable';
import { DetailDialog } from '@/components/DetailDialog';
import { PageHeader } from '@/components/PageHeader';
import { RowMenu, type RowAction } from '@/components/RowMenu';
import { SearchInput } from '@/components/SearchInput';
import { StatusPill } from '@/components/StatusPill';
import { TextButton } from '@/components/TextButton';
import { useAdminAction, useAdminList } from '@/hooks/useAdmin';
import { useAuth } from '@/hooks/useAuth';
import { formatDate, formatDateTime } from '@/lib/format';
import { ROLE_LABELS, optionsOf, type UserDetail, type UserRole, type UserRow } from '@/types';

const nameOf = (user: UserRow) => `${user.first_name} ${user.last_name}`;

export default function UsersPage() {
  const { user: self } = useAuth();
  const [filters, setFilters] = useState({
    search: '',
    role: '',
    is_active: '',
    is_verified: '',
    sort_by: 'created_at',
    page: 1,
  });
  const [openId, setOpenId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const query = useAdminList<UserRow>('users', filters);
  const { mutateAsync } = useAdminAction();
  const change = (changes: Partial<typeof filters>) =>
    setFilters((current) => ({ ...current, page: 1, ...changes }));

  function actionsFor(user: UserRow): (RowAction | false)[] {
    const name = nameOf(user);
    const update = (data: object, done: string) => () =>
      mutateAsync({ method: 'patch', path: `users/${user.id}`, data, done });
    const ask = (label: string, action: Omit<PendingAction, 'confirmLabel'>): RowAction => ({
      label,
      destructive: action.destructive,
      onSelect: () => setPending({ ...action, confirmLabel: label }),
    });

    const own: (RowAction | false)[] = [
      { label: 'Details', onSelect: () => setOpenId(user.id) },
      !user.is_verified &&
        ask('Mark email as verified', {
          title: `Mark the email of ${name} as verified?`,
          description: `Do this only if you know that ${user.email} is theirs.`,
          run: () =>
            mutateAsync({
              method: 'post',
              path: `users/${user.id}/verify`,
              done: 'Email marked as verified',
            }),
        }),
    ];
    // The API refuses these on your own account.
    if (user.id === self?.id) return own;

    return [
      ...own,
      ...(Object.keys(ROLE_LABELS) as UserRole[])
        .filter((role) => role !== user.role)
        .map((role) =>
          ask(`Change to ${ROLE_LABELS[role].toLowerCase()}`, {
            title: `Change the role of ${name}?`,
            description:
              role === 'admin'
                ? 'Administrators can see and change every account, company and job.'
                : `They become ${role === 'employer' ? 'an employer' : 'a job seeker'} and lose the pages of their current role.`,
            run: update({ role }, 'Role changed'),
          })
        ),
      user.is_active
        ? ask('Suspend', {
            title: `Suspend ${name}?`,
            description:
              'They are signed out and cannot sign in. Their data is kept, and you can lift this later.',
            destructive: true,
            run: update({ is_active: false }, 'Account suspended'),
          })
        : ask('Lift suspension', {
            title: `Let ${name} sign in again?`,
            description: 'The account works as before.',
            run: update({ is_active: true }, 'Suspension lifted'),
          }),
      ask('Delete for good', {
        title: `Delete ${name} for good?`,
        description:
          'This removes the account with its profile, files, companies, jobs and applications. It cannot be undone. Only super administrators can do this.',
        destructive: true,
        run: () =>
          mutateAsync({
            method: 'delete',
            path: `users/${user.id}?hard=true`,
            done: 'Account deleted',
          }),
      }),
    ];
  }

  return (
    <div>
      <PageHeader title="Users">
        <SearchInput label="Search name or email" onSearch={(search) => change({ search })} />
        <ChoiceSelect
          aria-label="Role"
          className="w-40"
          value={filters.role}
          onChange={(role) => change({ role })}
          options={optionsOf(ROLE_LABELS)}
          emptyLabel="All roles"
        />
        <ChoiceSelect
          aria-label="Status"
          className="w-36"
          value={filters.is_active}
          onChange={(is_active) => change({ is_active })}
          options={optionsOf({ true: 'Active', false: 'Suspended' })}
          emptyLabel="Any status"
        />
        <ChoiceSelect
          aria-label="Email"
          className="w-44"
          value={filters.is_verified}
          onChange={(is_verified) => change({ is_verified })}
          options={optionsOf({ true: 'Email verified', false: 'Email not verified' })}
          emptyLabel="Any email"
        />
        <ChoiceSelect
          aria-label="Order"
          className="w-40"
          value={filters.sort_by}
          onChange={(sort_by) => change({ sort_by })}
          options={optionsOf({ created_at: 'Newest first', last_login: 'Last signed in' })}
        />
      </PageHeader>

      <DataTable
        query={query}
        emptyTitle="No users match"
        onPage={(page) => change({ page })}
        columns={[
          {
            header: 'User',
            className: 'max-w-64',
            cell: (user) => (
              <>
                <TextButton onClick={() => setOpenId(user.id)}>{nameOf(user)}</TextButton>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </>
            ),
          },
          { header: 'Role', cell: (user) => ROLE_LABELS[user.role] },
          {
            header: 'Status',
            cell: (user) => (
              <StatusPill tone={user.is_active ? 'good' : 'bad'}>
                {user.is_active ? 'Active' : 'Suspended'}
              </StatusPill>
            ),
          },
          { header: 'Email', cell: (user) => (user.is_verified ? 'Verified' : 'Not verified') },
          { header: 'Joined', cell: (user) => formatDate(user.created_at) },
          { header: 'Last signed in', cell: (user) => formatDate(user.last_login) || 'Never' },
          {
            header: 'Actions',
            hideHeader: true,
            cell: (user) => <RowMenu label={nameOf(user)} actions={actionsFor(user)} />,
          },
        ]}
      />

      {openId && (
        <DetailDialog<UserDetail>
          path={`users/${openId}`}
          title={nameOf}
          description="Account and activity"
          onClose={() => setOpenId(null)}
          rows={(user) => [
            ['Email', user.email],
            ['Phone', user.phone],
            ['Role', ROLE_LABELS[user.role]],
            ['Status', user.is_active ? 'Active' : 'Suspended'],
            ['Email verified', user.is_verified ? 'Yes' : 'No'],
            ['Joined', formatDateTime(user.created_at)],
            ['Last signed in', formatDateTime(user.last_login) || 'Never'],
            ['Headline', user.job_seeker_profile?.title],
            ['City', user.job_seeker_profile?.city],
            ['Skills', user.job_seeker_profile?.skills?.join(', ')],
            ['Companies', user.companies.map(({ name }) => name).join(', ')],
            ['Applications', countsText(user.application_stats)],
            ['Jobs', countsText(user.job_stats)],
          ]}
        />
      )}
      <ActionDialog action={pending} onClose={() => setPending(null)} />
    </div>
  );
}

function countsText(counts: Record<string, unknown>): string {
  return Object.entries(counts)
    .filter(([, value]) => typeof value === 'number')
    .map(([key, value]) => `${key.replace(/_/g, ' ')}: ${value}`)
    .join(', ');
}
