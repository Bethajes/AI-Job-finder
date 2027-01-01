import { expect, it } from 'vitest';
import { notificationHref } from '@/hooks/useNotifications';
import type { AppNotification } from '@/types';

const about = (type: string, data: Record<string, string>) =>
  notificationHref({ type, data } as AppNotification);

it('leads from a reminder to where the employer can act', () => {
  expect(about('applicants_waiting', { company_id: '1' })).toBe('/applicants?status=applied');
  expect(about('own_job_closing', { job_id: '2' })).toBe('/jobs/2/edit');
});
