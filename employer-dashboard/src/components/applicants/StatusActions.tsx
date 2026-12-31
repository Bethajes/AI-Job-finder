'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useUpdateApplicationStatus } from '@/hooks/useApplications';
import { getApiErrorMessage } from '@/lib/api';
import { APPLICATION_STATUS_LABELS, type ApplicationDetail, type ApplicationStatus } from '@/types';

const ACTIONS: Partial<Record<ApplicationStatus, string>> = {
  viewed: 'Start review',
  shortlisted: 'Shortlist',
  interviewed: 'Invite to interview',
  offered: 'Make an offer',
  hired: 'Mark as accepted',
  rejected: 'Reject',
};

/** One button for each status that the application can move to. */
export function StatusActions({ application }: { application: ApplicationDetail }) {
  const [next, setNext] = useState<ApplicationStatus | null>(null);
  const [interviewTime, setInterviewTime] = useState('');
  const update = useUpdateApplicationStatus(application.id);

  if (!application.next_statuses.length) return null;

  async function confirm() {
    if (!next) return;
    try {
      await update.mutateAsync({
        status: next,
        ...(next === 'interviewed' && interviewTime
          ? { interview_date: new Date(interviewTime).toISOString() }
          : {}),
      });
      toast.success(`Moved to ${APPLICATION_STATUS_LABELS[next].toLowerCase()}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not change the status'));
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
          {ACTIONS[status] ?? APPLICATION_STATUS_LABELS[status]}
        </Button>
      ))}
      {next && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setNext(null)}
          title={`${ACTIONS[next] ?? APPLICATION_STATUS_LABELS[next]}?`}
          description={`${application.applicant.full_name} is told about this right away, and it cannot be undone.`}
          confirmLabel={ACTIONS[next] ?? 'Confirm'}
          destructive={next === 'rejected'}
          onConfirm={confirm}
        >
          {next === 'interviewed' && (
            <FormField
              id="interview_date"
              label="Interview time"
              optional
              hint="The applicant sees this time."
            >
              <Input
                type="datetime-local"
                value={interviewTime}
                onChange={(event) => setInterviewTime(event.target.value)}
              />
            </FormField>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
