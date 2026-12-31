import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { InterviewCard } from '@/components/applicants/InterviewCard';
import api from '@/lib/api';
import type { ApplicationDetail } from '@/types';

const date = new Date('2030-01-07T10:00').toISOString();

function show(interview: Partial<ApplicationDetail>) {
  const application = {
    id: 'a1',
    status: 'interviewed',
    applicant: { full_name: 'Sara Tesfaye' },
    job: { title: 'Accountant' },
    ...interview,
  } as ApplicationDetail;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <InterviewCard application={application} />
    </QueryClientProvider>
  );
}

it('changes the time, and starts from what was planned', async () => {
  const put = vi.spyOn(api, 'put').mockResolvedValue({ data: {} });
  const user = userEvent.setup();
  show({ interview_date: date, interview_place: 'Bole', interview_confirmed_at: date });
  expect(screen.getByText('Confirmed')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Change time or place' }));
  expect(screen.getByLabelText(/Place/)).toHaveValue('Bole');
  const time = screen.getByLabelText(/Interview time/);
  expect(time).toHaveValue('2030-01-07T10:00');
  await user.clear(time);
  await user.type(time, '2030-01-08T14:30');
  await user.click(screen.getByRole('button', { name: 'Save and tell the applicant' }));
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith('/applications/a1/interview', {
      interview_date: new Date('2030-01-08T14:30').toISOString(),
      interview_place: 'Bole',
    })
  );
});

it('opens links to a call, and nothing else', () => {
  show({ interview_date: date, interview_place: 'https://meet.example/abc' });
  expect(screen.getByRole('link', { name: 'https://meet.example/abc' })).toHaveAttribute(
    'href',
    'https://meet.example/abc'
  );
  expect(screen.getByText('Not confirmed yet')).toBeInTheDocument();
  const calendar = new URL(
    screen.getByRole('link', { name: 'Add to Google Calendar' }).getAttribute('href')!
  );
  expect(calendar.searchParams.get('text')).toBe('Interview with Sara Tesfaye: Accountant');
  expect(calendar.searchParams.get('dates')).toMatch(/^20300107T\d{6}Z\/20300107T\d{6}Z$/);
  expect(calendar.searchParams.get('location')).toBe('https://meet.example/abc');
});

it('shows other text as it is', () => {
  show({ interview_date: date, interview_place: 'javascript:alert(1)' });
  expect(screen.queryByRole('link', { name: /javascript/ })).toBeNull();
});
