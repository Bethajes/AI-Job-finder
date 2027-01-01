'use client';

import Link from 'next/link';
import { ConfirmedBadge } from '@/components/applicants/ConfirmedBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useApplications } from '@/hooks/useApplications';
import { t } from '@/i18n';
import { formatInterview } from '@/lib/dates';

/** The next interviews. Nothing is shown when there are none. */
export function InterviewsCard() {
  const { data } = useApplications({
    upcoming_interviews: true,
    sort_by: 'interview_date',
    sort_order: 'asc',
    limit: 5,
  });
  if (!data?.items.length) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Next interviews')}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {data.items.map((application) => (
            <li
              key={application.id}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3"
            >
              <div className="min-w-0">
                <Link
                  href={`/applicants/${application.id}`}
                  className="block truncate text-sm font-medium hover:underline"
                >
                  {application.applicant.full_name}
                </Link>
                <p className="truncate text-xs text-muted-foreground">{application.job.title}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {application.interview_date && formatInterview(application.interview_date)}
                <ConfirmedBadge application={application} />
              </div>
            </li>
          ))}
        </ul>
        {data.total > data.items.length && (
          <Link
            href="/applicants?status=interviewed"
            className="mt-2 inline-block text-sm text-primary hover:underline"
          >
            {t('All applicants at the interview stage')}
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
