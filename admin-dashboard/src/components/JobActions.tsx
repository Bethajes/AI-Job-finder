'use client';

import { useState } from 'react';
import { ActionDialog, type PendingAction } from '@/components/ActionDialog';
import { RowMenu } from '@/components/RowMenu';
import { useAdminAction } from '@/hooks/useAdmin';
import type { JobRow, ModerationAction } from '@/types';

/** Everything a moderator can do with a job. */
export function JobActions({ job, onDetails }: { job: JobRow; onDetails: () => void }) {
  const [pending, setPending] = useState<PendingAction | null>(null);
  const { mutate, mutateAsync } = useAdminAction();

  const request = (action: ModerationAction, done: string, note?: string) => ({
    method: 'patch' as const,
    path: `jobs/${job.id}/moderate`,
    data: { action, admin_notes: note },
    done,
  });
  const moderate = (action: ModerationAction, done: string) => (note?: string) =>
    mutateAsync(request(action, done, note));

  return (
    <>
      <RowMenu
        label={job.title}
        actions={[
          { label: 'Details', onSelect: onDetails },
          job.is_hidden
            ? {
                label: 'Show again',
                onSelect: () =>
                  setPending({
                    title: `Show ${job.title} again?`,
                    description: 'If it is published, job seekers can find it and apply.',
                    confirmLabel: 'Show again',
                    run: moderate('unhide', 'Job is visible again'),
                  }),
              }
            : {
                label: 'Take down',
                destructive: true,
                onSelect: () =>
                  setPending({
                    title: `Take down ${job.title}?`,
                    description:
                      'Job seekers no longer see it, and the employer is told why. You can undo this.',
                    confirmLabel: 'Take down',
                    destructive: true,
                    note: { label: 'Reason, sent to the employer', required: true },
                    run: moderate('hide', 'Job taken down'),
                  }),
              },
          job.status !== 'closed' && {
            label: 'Reject and close',
            destructive: true,
            onSelect: () =>
              setPending({
                title: `Reject ${job.title}?`,
                description: 'The job is closed and taken down, and the employer is told why.',
                confirmLabel: 'Reject and close',
                destructive: true,
                note: { label: 'Reason, sent to the employer', required: true },
                run: moderate('reject', 'Job rejected'),
              }),
          },
          job.status !== 'published' && {
            label: 'Approve and publish',
            onSelect: () =>
              setPending({
                title: `Publish ${job.title}?`,
                description: 'Job seekers can see it and apply right away.',
                confirmLabel: 'Approve and publish',
                run: moderate('approve', 'Job published'),
              }),
          },
          {
            label: job.is_flagged ? 'Remove from review' : 'Put in review',
            onSelect: () =>
              mutate(
                job.is_flagged
                  ? request('unflag', 'Removed from review')
                  : request('flag', 'Put in review')
              ),
          },
          {
            label: job.is_featured ? 'Stop featuring' : 'Feature',
            onSelect: () =>
              mutate(
                job.is_featured
                  ? request('unfeature', 'No longer featured')
                  : request('feature', 'Job is featured')
              ),
          },
          {
            label: 'Delete for good',
            destructive: true,
            onSelect: () =>
              setPending({
                title: `Delete ${job.title} for good?`,
                description:
                  'This also removes all applications to it. It cannot be undone. Take it down instead if you may need it later.',
                confirmLabel: 'Delete for good',
                destructive: true,
                run: () =>
                  mutateAsync({ method: 'delete', path: `jobs/${job.id}`, done: 'Job deleted' }),
              }),
          },
        ]}
      />
      <ActionDialog action={pending} onClose={() => setPending(null)} />
    </>
  );
}
