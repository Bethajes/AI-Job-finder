'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { actionLabel } from '@/components/applicants/StatusActions';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { useMoveApplications } from '@/hooks/useApplications';
import { t } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import { APPLICATION_STATUS_LABELS, type Application, type ApplicationStatus } from '@/types';

// An interview needs its own time, and an offer its own decision.
const STEPS: ApplicationStatus[] = ['viewed', 'shortlisted', 'rejected'];

interface SelectedApplicantsProps {
  selected: Application[];
  onDeselect: (people: Application[]) => void;
  onClear: () => void;
}

/** The steps for the applicants that are selected in the list. */
export function SelectedApplicants({ selected, onDeselect, onClear }: SelectedApplicantsProps) {
  // Kept as it was when the question was asked, also when the list changes behind it.
  const [question, setQuestion] = useState<{
    status: ApplicationStatus;
    people: Application[];
    others: number;
  } | null>(null);
  const move = useMoveApplications();

  async function confirm() {
    if (!question) return;
    try {
      const { changed, skipped } = await move.mutateAsync({
        application_ids: question.people.map(({ id }) => id),
        status: question.status,
      });
      // After a review the next step follows. After any other, the next choice is about
      // other people, and must not take these along.
      if (question.status !== 'viewed') onDeselect(question.people);
      if (changed.length) {
        toast.success(
          t('Moved to {value}: {count}', {
            value: APPLICATION_STATUS_LABELS[question.status].toLowerCase(),
            count: changed.length,
          })
        );
      }
      if (skipped.length) {
        toast(t('Changed by someone else in the meantime: {count}', { count: skipped.length }));
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not change the status')));
      throw error;
    }
  }

  return (
    <>
      {selected.length > 0 && (
        <div className="sticky bottom-0 z-10 mt-4 flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3 shadow-lg">
          <p className="mr-auto text-sm font-medium" role="status">
            {t('Selected: {count}', { count: selected.length })}
          </p>
          {STEPS.map((status) => {
            const people = selected.filter(({ next_statuses }) => next_statuses.includes(status));
            return (
              people.length > 0 && (
                <Button
                  key={status}
                  size="sm"
                  variant={status === 'rejected' ? 'outline' : 'default'}
                  onClick={() =>
                    setQuestion({ status, people, others: selected.length - people.length })
                  }
                >
                  {actionLabel(status)} ({people.length})
                </Button>
              )
            );
          })}
          <Button size="sm" variant="ghost" onClick={onClear}>
            {t('Clear selection')}
          </Button>
        </div>
      )}
      {question && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setQuestion(null)}
          title={`${actionLabel(question.status)}?`}
          description={t('Each of them is told about this right away, and it cannot be undone.')}
          confirmLabel={`${actionLabel(question.status)} (${question.people.length})`}
          destructive={question.status === 'rejected'}
          onConfirm={confirm}
        >
          <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
            {question.people.map(({ id, applicant, job }) => (
              <li key={id} className="truncate">
                {applicant.full_name} <span className="text-muted-foreground">· {job.title}</span>
              </li>
            ))}
          </ul>
          {question.others > 0 && (
            <p className="text-sm text-muted-foreground">
              {t('Selected, but not ready for this step: {count}', { count: question.others })}
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}
