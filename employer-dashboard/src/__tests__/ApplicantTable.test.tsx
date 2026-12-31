import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { ApplicantTable } from '@/components/applicants/ApplicantTable';
import api from '@/lib/api';
import type { Application, ApplicationStatus } from '@/types';

function application(name: string, status: ApplicationStatus, next_statuses: ApplicationStatus[]) {
  return {
    id: name,
    status,
    next_statuses,
    applicant: { full_name: name, email: `${name}@example.com` },
    job: { title: 'Accountant' },
    applied_at: '2026-12-02T08:00:00Z',
    unread_messages: 0,
    matching_skills: [],
  } as unknown as Application;
}

const SARA = application('Sara', 'viewed', ['shortlisted', 'rejected']);
const ABEL = application('Abel', 'applied', ['viewed', 'rejected']);
const HANA = application('Hana', 'rejected', []);

function show(applications: Application[], client = new QueryClient()) {
  return render(
    <QueryClientProvider client={client}>
      <ApplicantTable applications={applications} />
    </QueryClientProvider>
  );
}

afterEach(() => vi.restoreAllMocks());

it('moves the selected applicants who are ready for the step, after a question', async () => {
  const patch = vi
    .spyOn(api, 'patch')
    .mockResolvedValue({ data: { changed: ['Sara'], skipped: [] } });
  const user = userEvent.setup();
  show([SARA, ABEL, HANA]);
  expect(screen.getByRole('checkbox', { name: 'Select Hana' })).toBeDisabled();

  await user.click(screen.getByRole('checkbox', { name: 'Select everyone on this page' }));
  expect(screen.getByRole('status')).toHaveTextContent('Selected: 2');
  expect(screen.getByRole('button', { name: 'Start review (1)' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reject (2)' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Shortlist (1)' }));

  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByRole('listitem')).toHaveTextContent('Sara · Accountant');
  expect(dialog).toHaveTextContent('Selected, but not ready for this step: 1');
  expect(patch).not.toHaveBeenCalled();
  await user.click(within(dialog).getByRole('button', { name: 'Shortlist (1)' }));

  await waitFor(() =>
    expect(patch).toHaveBeenCalledWith('/applications/status', {
      application_ids: ['Sara'],
      status: 'shortlisted',
    })
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  // The next step can't take Sara along by accident.
  expect(screen.getByRole('checkbox', { name: 'Select Sara' })).not.toBeChecked();
  expect(screen.getByRole('status')).toHaveTextContent('Selected: 1');
  await user.click(screen.getByRole('button', { name: 'Clear selection' }));
  expect(screen.queryByRole('status')).toBeNull();
});

it('remembers the selection, but never changes someone who is not on the screen', async () => {
  const user = userEvent.setup();
  const client = new QueryClient();
  const { unmount } = show([SARA, ABEL], client);
  await user.click(screen.getByRole('checkbox', { name: 'Select Sara' }));
  await user.click(screen.getByRole('checkbox', { name: 'Select Abel' }));
  unmount();

  show([ABEL, HANA], client);
  expect(screen.getByRole('checkbox', { name: 'Select Abel' })).toBeChecked();
  expect(screen.getByRole('button', { name: 'Reject (1)' })).toBeInTheDocument();
});
