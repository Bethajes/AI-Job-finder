'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { InterviewFields, useInterviewForm } from '@/components/applicants/InterviewFields';
import { Button } from '@/components/ui/button';
import { useUpdateApplicationStatus } from '@/hooks/useApplications';
import { t, type Text } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import { APPLICATION_STATUS_LABELS, type ApplicationDetail, type ApplicationStatus } from '@/types';

const ACTIONS: Partial<Record<ApplicationStatus, Text>> = {
  viewed: 'Start review',
  shortlisted: 'Shortlist',
  interviewed: 'Invite to interview',
  offered: 'Make an offer',
  hired: 'Mark as accepted',
  rejected: 'Reject',
};

export function actionLabel(status: ApplicationStatus): string {
  const action = ACTIONS[status];
  return action ? t(action) : APPLICATION_STATUS_LABELS[status];
}

/** One button for each status that the application can move to. */
export function StatusActions({ application }: { application: ApplicationDetail }) {
  const [next, setNext] = useState<ApplicationStatus | null>(null);
  const interview = useInterviewForm();
  const update = useUpdateApplicationStatus(application.id);

  if (!application.next_statuses.length) return null;

  async function confirm() {
    if (!next) return;
    const plan = next === 'interviewed' ? interview.read(false) : {};
    try {
      await update.mutateAsync({ status: next, ...plan });
      toast.success(t('Moved to {value}', { value: APPLICATION_STATUS_LABELS[next].toLowerCase() }));
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not change the status')));
      throw error;
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {application.next_statuses.map((status) => (
        <Button
          key={status}
          variant={status === 'rejected' ? 'outline' : 'default'}
          onClick={() => setNext(status)}
        >
          {actionLabel(status)}
        </Button>
      ))}
      {next && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setNext(null)}
          title={`${actionLabel(next)}?`}
          description={t('{full_name} is told about this right away, and it cannot be undone.', { full_name: application.applicant.full_name })}
          confirmLabel={actionLabel(next)}
          destructive={next === 'rejected'}
          onConfirm={confirm}
        >
          {next === 'interviewed' && <InterviewFields form={interview} optional />}
        </ConfirmDialog>
      )}
    </div>
  );
}
