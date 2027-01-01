import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { StatusActions } from '@/components/applicants/StatusActions';
import api from '@/lib/api';
import type { ApplicationDetail, ApplicationStatus } from '@/types';

function show(next_statuses: ApplicationStatus[]) {
  const application = {
    id: 'a1',
    next_statuses,
    applicant: { full_name: 'Sara Tesfaye' },
  } as ApplicationDetail;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StatusActions application={application} />
    </QueryClientProvider>
  );
}

it('offers only the steps that the API allows', () => {
  show(['interviewed', 'rejected']);
  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'Invite to interview',
    'Reject',
  ]);
});

it('offers nothing when the application is finished', () => {
  show([]);
  expect(screen.queryByRole('button')).toBeNull();
});

it('asks first, and sends the time of the interview', async () => {
  const patch = vi.spyOn(api, 'patch').mockResolvedValue({ data: {} });
  const user = userEvent.setup();
  show(['interviewed']);

  await user.click(screen.getByRole('button', { name: 'Invite to interview' }));
  expect(patch).not.toHaveBeenCalled();
  const dialog = await screen.findByRole('dialog');
  expect(dialog).toHaveTextContent('Sara Tesfaye is told about this right away');
  const invite = screen.getAllByRole('button', { name: 'Invite to interview' }).at(-1)!;
  await user.type(screen.getByLabelText(/Place/), 'Bole, Edna Mall');
  await user.click(invite);
  expect(await screen.findByText('Choose a day and a time')).toBeInTheDocument();
  await user.type(screen.getByLabelText(/Interview time/), '2020-01-07T10:00');
  await user.click(invite);
  expect(await screen.findByText('Choose a time in the future')).toBeInTheDocument();
  expect(patch).not.toHaveBeenCalled();

  await user.clear(screen.getByLabelText(/Interview time/));
  await user.type(screen.getByLabelText(/Interview time/), '2030-01-07T10:00');
  await user.click(invite);

  await waitFor(() =>
    expect(patch).toHaveBeenCalledWith('/applications/a1/status', {
      status: 'interviewed',
      interview_date: new Date('2030-01-07T10:00').toISOString(),
      interview_place: 'Bole, Edna Mall',
    })
  );
});
