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
import { t, translate } from '@/i18n';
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
      { label: t('Details'), onSelect: () => setOpenId(user.id) },
      !user.is_verified &&
        ask(t('Mark email as verified'), {
          title: t('Mark the email of {name} as verified?', { name }),
          description: t('Do this only if you know that {email} is theirs.', { email: user.email }),
          run: () =>
            mutateAsync({
              method: 'post',
              path: `users/${user.id}/verify`,
              done: t('Email marked as verified'),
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
          ask(t('Change to {role}', { role: ROLE_LABELS[role].toLowerCase() }), {
            title: t('Change the role of {name}?', { name }),
            description:
              role === 'admin'
                ? t('Administrators can see and change every account, company and job.')
                : t('Their role becomes {role}, and they lose the pages of their current role.', {
                    role: ROLE_LABELS[role].toLowerCase(),
                  }),
            run: update({ role }, t('Role changed')),
          })
        ),
      user.is_active
        ? ask(t('Suspend'), {
            title: t('Suspend {name}?', { name }),
            description:
              t('They are signed out and cannot sign in. Their data is kept, and you can lift this later.'),
            destructive: true,
            run: update({ is_active: false }, t('Account suspended')),
          })
        : ask(t('Lift suspension'), {
            title: t('Let {name} sign in again?', { name }),
            description: t('The account works as before.'),
            run: update({ is_active: true }, t('Suspension lifted')),
          }),
      ask(t('Delete for good'), {
        title: t('Delete {name} for good?', { name }),
        description:
          t('This removes the account with its profile, files, companies, jobs and applications. It cannot be undone. Only super administrators can do this.'),
        destructive: true,
        run: () =>
          mutateAsync({
            method: 'delete',
            path: `users/${user.id}?hard=true`,
            done: t('Account deleted'),
          }),
      }),
    ];
  }

  return (
    <div>
      <PageHeader title={t('Users')}>
        <SearchInput label={t('Search name or email')} onSearch={(search) => change({ search })} />
        <ChoiceSelect
          aria-label={t('Role')}
          className="w-40"
          value={filters.role}
          onChange={(role) => change({ role })}
          options={optionsOf(ROLE_LABELS)}
          emptyLabel={t('All roles')}
        />
        <ChoiceSelect
          aria-label={t('Status')}
          className="w-36"
          value={filters.is_active}
          onChange={(is_active) => change({ is_active })}
          options={optionsOf({ true: t('Active'), false: t('Suspended') })}
          emptyLabel={t('Any status')}
        />
        <ChoiceSelect
          aria-label={t('Email')}
          className="w-44"
          value={filters.is_verified}
          onChange={(is_verified) => change({ is_verified })}
          options={optionsOf({ true: t('Email verified'), false: t('Email not verified') })}
          emptyLabel={t('Any email')}
        />
        <ChoiceSelect
          aria-label={t('Order')}
          className="w-40"
          value={filters.sort_by}
          onChange={(sort_by) => change({ sort_by })}
          options={optionsOf({ created_at: t('Newest first'), last_login: t('Last signed in') })}
        />
      </PageHeader>

      <DataTable
        query={query}
        emptyTitle={t('No users match')}
        onPage={(page) => change({ page })}
        columns={[
          {
            header: t('User'),
            className: 'max-w-64',
            cell: (user) => (
              <>
                <TextButton onClick={() => setOpenId(user.id)}>{nameOf(user)}</TextButton>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </>
            ),
          },
          { header: t('Role'), cell: (user) => ROLE_LABELS[user.role] },
          {
            header: t('Status'),
            cell: (user) => (
              <StatusPill tone={user.is_active ? 'good' : 'bad'}>
                {user.is_active ? t('Active') : t('Suspended')}
              </StatusPill>
            ),
          },
          { header: t('Email'), cell: (user) => (user.is_verified ? t('Verified') : t('Not verified')) },
          { header: t('Joined'), cell: (user) => formatDate(user.created_at) },
          { header: t('Last signed in'), cell: (user) => formatDate(user.last_login) || t('Never') },
          {
            header: t('Actions'),
            hideHeader: true,
            cell: (user) => <RowMenu label={nameOf(user)} actions={actionsFor(user)} />,
          },
        ]}
      />

      {openId && (
        <DetailDialog<UserDetail>
          path={`users/${openId}`}
          title={nameOf}
          description={t('Account and activity')}
          onClose={() => setOpenId(null)}
          rows={(user) => [
            [t('Email'), user.email],
            [t('Phone'), user.phone],
            [t('Role'), ROLE_LABELS[user.role]],
            [t('Status'), user.is_active ? t('Active') : t('Suspended')],
            [t('Email verified'), user.is_verified ? t('Yes') : t('No')],
            [t('Joined'), formatDateTime(user.created_at)],
            [t('Last signed in'), formatDateTime(user.last_login) || t('Never')],
            [t('Headline'), user.job_seeker_profile?.title],
            [t('City'), translate(user.job_seeker_profile?.city ?? '')],
            [t('Skills'), user.job_seeker_profile?.skills?.join(', ')],
            [t('Companies'), user.companies.map(({ name }) => name).join(', ')],
            [t('Applications'), countsText(user.application_stats)],
            [t('Jobs'), countsText(user.job_stats)],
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
