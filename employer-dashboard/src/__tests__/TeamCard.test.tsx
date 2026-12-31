import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { TeamCard } from '@/components/company/TeamCard';
import api from '@/lib/api';
import type { CompanyProfile, Team } from '@/types';

const me = vi.hoisted(() => ({ id: 'owner' }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: me }) }));

const team: Team = {
  owner: { id: 'owner', first_name: 'Abebe', last_name: 'Kebede', email: 'abebe@example.com' },
  members: [{ id: 'hana', first_name: 'Hana', last_name: 'Bekele', email: 'hana@example.com' }],
  invitations: [{ id: 'i1', email: 'new@example.com', expires_at: '2030-01-07T10:00:00Z' }],
};

function show(userId: string, data: Team) {
  me.id = userId;
  vi.spyOn(api, 'get').mockResolvedValue({ data });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TeamCard company={{ id: 'c1', name: 'Abay', owner_id: 'owner' } as CompanyProfile} />
    </QueryClientProvider>
  );
}

it('lets the owner invite, but only a real address', async () => {
  const post = vi.spyOn(api, 'post').mockResolvedValue({ data: {} });
  const user = userEvent.setup();
  show('owner', team);
  expect(await screen.findByText('new@example.com')).toBeInTheDocument();

  const field = screen.getByLabelText('Invite a colleague');
  await user.type(field, 'nobody');
  await user.click(screen.getByRole('button', { name: 'Send invitation' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid email');
  expect(post).not.toHaveBeenCalled();

  await user.clear(field);
  await user.type(field, 'sara@example.com');
  await user.click(screen.getByRole('button', { name: 'Send invitation' }));
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith('/companies/me/c1/invitations', { email: 'sara@example.com' })
  );
});

it('asks before someone is removed', async () => {
  const remove = vi.spyOn(api, 'delete').mockResolvedValue({ data: {} });
  const user = userEvent.setup();
  show('owner', team);
  await user.click(await screen.findByRole('button', { name: 'Remove' }));
  expect(remove).not.toHaveBeenCalled();
  const dialog = within(await screen.findByRole('dialog'));
  await user.click(dialog.getByRole('button', { name: 'Remove' }));
  await waitFor(() => expect(remove).toHaveBeenCalledWith('/companies/me/c1/members/hana'));
});

it('lets a member leave and nothing else', async () => {
  show('hana', { ...team, invitations: [] });
  expect(await screen.findByRole('button', { name: 'Leave' })).toBeInTheDocument();
  expect(screen.getAllByRole('button')).toHaveLength(1);
});
