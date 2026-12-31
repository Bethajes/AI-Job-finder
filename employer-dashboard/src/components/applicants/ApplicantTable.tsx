import Link from 'next/link';
import { StatusBadge } from '@/components/applicants/StatusBadge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { t, translate } from '@/i18n';
import { formatDate } from '@/lib/dates';
import type { Application } from '@/types';

export function ApplicantTable({ applications }: { applications: Application[] }) {
  return (
    <Card className="py-0">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('Applicant')}</TableHead>
              <TableHead>{t('Job')}</TableHead>
              <TableHead>{t('Applied')}</TableHead>
              <TableHead>{t('Status')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {applications.map(({ id, applicant, job, applied_at, status, unread_messages, matching_skills }) => (
              <TableRow key={id}>
                <TableCell className="max-w-64 sm:max-w-80">
                  <Link
                    href={`/applicants/${id}`}
                    className="block truncate font-medium hover:underline"
                  >
                    {applicant.full_name}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {[
                      applicant.headline,
                      applicant.location && translate(applicant.location),
                      applicant.experience_years &&
                        t('Years of experience: {count}', { count: applicant.experience_years }),
                    ]
                      .filter(Boolean)
                      .join(' · ') || applicant.email}
                  </p>
                  {matching_skills.length > 0 && (
                    <p className="truncate text-xs" title={matching_skills.join(', ')}>
                      {t('Skills for the job: {skills}', { skills: matching_skills.join(', ') })}
                    </p>
                  )}
                  {unread_messages > 0 && (
                    <p className="text-xs font-medium text-primary">
                      {t('New messages: {count}', { count: unread_messages })}
                    </p>
                  )}
                </TableCell>
                <TableCell className="max-w-56 truncate">{job.title}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {formatDate(applied_at)}
                </TableCell>
                <TableCell>
                  <StatusBadge status={status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
