'use client';

import { useState } from 'react';
import { CalendarClock, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { InterviewFields, useInterviewForm } from '@/components/applicants/InterviewFields';
import { ConfirmedBadge } from '@/components/applicants/ConfirmedBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useSetInterview } from '@/hooks/useApplications';
import { t } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import { googleCalendarLink } from '@/lib/calendar';
import { formatInterview } from '@/lib/dates';
import type { ApplicationDetail } from '@/types';

/** When and where, while the application is at the interview stage. */
export function InterviewCard({ application }: { application: ApplicationDetail }) {
  const [isOpen, setIsOpen] = useState(false);
  const { interview_date: date, interview_place: place, applicant, job } = application;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Interview plan')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {date ? (
          <>
            <div className="flex items-start gap-2">
              <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-medium">{formatInterview(date)}</span>
                <ConfirmedBadge application={application} />
              </div>
            </div>
            {place && (
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span className="min-w-0 break-words">
                  {/^https?:\/\//i.test(place) ? (
                    <a
                      href={place}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {place}
                    </a>
                  ) : (
                    place
                  )}
                </span>
              </p>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">
            {t('{full_name} does not know yet when the interview is.', {
              full_name: applicant.full_name,
            })}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant={date ? 'outline' : 'default'} onClick={() => setIsOpen(true)}>
            {date ? t('Change time or place') : t('Set time and place')}
          </Button>
          {date && (
            <Button variant="outline" asChild>
              <a
                href={googleCalendarLink({
                  title: t('Interview with {full_name}: {job}', {
                    full_name: applicant.full_name,
                    job: job.title,
                  }),
                  start: date,
                  place,
                })}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('Add to Google Calendar')}
              </a>
            </Button>
          )}
        </div>
        {isOpen && <InterviewDialog application={application} onClose={() => setIsOpen(false)} />}
      </CardContent>
    </Card>
  );
}

function InterviewDialog({
  application,
  onClose,
}: {
  application: ApplicationDetail;
  onClose: () => void;
}) {
  const { interview_date: date, interview_place: place, applicant } = application;
  const form = useInterviewForm({ date, place });
  const update = useSetInterview(application.id);

  async function save() {
    const plan = form.read(true);
    try {
      await update.mutateAsync(plan);
      toast.success(t('The interview is planned'));
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not save the interview')));
      throw error;
    }
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={date ? t('Change time or place') : t('Set time and place')}
      description={t('{full_name} is told right away, and is asked to confirm.', {
        full_name: applicant.full_name,
      })}
      confirmLabel={t('Save and tell the applicant')}
      onConfirm={save}
    >
      <InterviewFields form={form} />
    </ConfirmDialog>
  );
}
