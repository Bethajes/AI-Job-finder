'use client';

import { useState } from 'react';
import { ActionDialog, type PendingAction } from '@/components/ActionDialog';
import { RowMenu } from '@/components/RowMenu';
import { useAdminAction } from '@/hooks/useAdmin';
import { t } from '@/i18n';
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
          { label: t('Details'), onSelect: onDetails },
          job.is_hidden
            ? {
                label: t('Show again'),
                onSelect: () =>
                  setPending({
                    title: t('Show {title} again?', { title: job.title }),
                    description: t('If it is published, job seekers can find it and apply.'),
                    confirmLabel: t('Show again'),
                    run: moderate('unhide', t('Job is visible again')),
                  }),
              }
            : {
                label: t('Take down'),
                destructive: true,
                onSelect: () =>
                  setPending({
                    title: t('Take down {title}?', { title: job.title }),
                    description:
                      t('Job seekers no longer see it, and the employer is told why. You can undo this.'),
                    confirmLabel: t('Take down'),
                    destructive: true,
                    note: { label: t('Reason, sent to the employer'), required: true },
                    run: moderate('hide', t('Job taken down')),
                  }),
              },
          job.status !== 'closed' && {
            label: t('Reject and close'),
            destructive: true,
            onSelect: () =>
              setPending({
                title: t('Reject {title}?', { title: job.title }),
                description: t('The job is closed and taken down, and the employer is told why.'),
                confirmLabel: t('Reject and close'),
                destructive: true,
                note: { label: t('Reason, sent to the employer'), required: true },
                run: moderate('reject', t('Job rejected')),
              }),
          },
          job.status !== 'published' && {
            label: t('Approve and publish'),
            onSelect: () =>
              setPending({
                title: t('Publish {title}?', { title: job.title }),
                description: t('Job seekers can see it and apply right away.'),
                confirmLabel: t('Approve and publish'),
                run: moderate('approve', t('Job published')),
              }),
          },
          {
            label: job.is_flagged ? t('Remove from review') : t('Put in review'),
            onSelect: () =>
              mutate(
                job.is_flagged
                  ? request('unflag', t('Removed from review'))
                  : request('flag', t('Put in review'))
              ),
          },
          {
            label: job.is_featured ? t('Stop featuring') : t('Feature'),
            onSelect: () =>
              mutate(
                job.is_featured
                  ? request('unfeature', t('No longer featured'))
                  : request('feature', t('Job is featured'))
              ),
          },
          {
            label: t('Delete for good'),
            destructive: true,
            onSelect: () =>
              setPending({
                title: t('Delete {title} for good?', { title: job.title }),
                description:
                  t('This also removes all applications to it. It cannot be undone. Take it down instead if you may need it later.'),
                confirmLabel: t('Delete for good'),
                destructive: true,
                run: () =>
                  mutateAsync({ method: 'delete', path: `jobs/${job.id}`, done: t('Job deleted') }),
              }),
          },
        ]}
      />
      <ActionDialog action={pending} onClose={() => setPending(null)} />
    </>
  );
}
