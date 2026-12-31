'use client';

import Link from 'next/link';
import { SelectedApplicants } from '@/components/applicants/SelectedApplicants';
import { StatusBadge } from '@/components/applicants/StatusBadge';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useSelectedApplicants } from '@/hooks/useApplications';
import { t, translate } from '@/i18n';
import { formatDate } from '@/lib/dates';
import type { Application } from '@/types';

export function ApplicantTable({ applications }: { applications: Application[] }) {
  const [ids, setIds] = useSelectedApplicants();
  // Someone who was rejected or withdrew has no next step.
  const selectable = applications.filter(({ next_statuses }) => next_statuses.length > 0);
  // Only what is on the screen, so that nobody is changed out of sight.
  const selected = selectable.filter(({ id }) => ids.includes(id));

  function select(changed: Application[], checked: boolean) {
    const others = ids.filter((id) => !changed.some((application) => application.id === id));
    setIds(checked ? [...others, ...changed.map(({ id }) => id)] : others);
  }

  return (
    <>
      <Card className="py-0">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    aria-label={t('Select everyone on this page')}
                    disabled={!selectable.length}
                    checked={
                      selected.length > 0 &&
                      (selected.length === selectable.length || 'indeterminate')
                    }
                    onCheckedChange={(checked) => select(selectable, checked === true)}
                  />
                </TableHead>
                <TableHead>{t('Applicant')}</TableHead>
                <TableHead>{t('Job')}</TableHead>
                <TableHead>{t('Applied')}</TableHead>
                <TableHead>{t('Status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {applications.map((application) => {
                const { id, applicant, job, applied_at, status, unread_messages, matching_skills } =
                  application;
                return (
                  <TableRow
                    key={id}
                    data-state={selected.includes(application) ? 'selected' : undefined}
                  >
                    <TableCell>
                      <Checkbox
                        aria-label={t('Select {name}', { name: applicant.full_name })}
                        disabled={!application.next_statuses.length}
                        checked={selected.includes(application)}
                        onCheckedChange={(checked) => select([application], checked === true)}
                      />
                    </TableCell>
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
                            t('Years of experience: {count}', {
                              count: applicant.experience_years,
                            }),
                        ]
                          .filter(Boolean)
                          .join(' · ') || applicant.email}
                      </p>
                      {matching_skills.length > 0 && (
                        <p className="truncate text-xs" title={matching_skills.join(', ')}>
                          {t('Skills for the job: {skills}', {
                            skills: matching_skills.join(', '),
                          })}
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
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <SelectedApplicants
        selected={selected}
        onDeselect={(people) => select(people, false)}
        onClear={() => setIds([])}
      />
    </>
  );
}
